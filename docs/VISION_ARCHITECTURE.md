# Arquitetura do GINGA Vision — Escopo Oficial Reformulado

## 1. Por que o Escopo Foi Reformulado após a Fase 0

A Fase 0 (preservada integralmente em [`docs/fase-0/`](fase-0/RELATORIO-DE-VIABILIDADE.md)) emitiu parecer **`CONDITIONAL GO`** sobre Apple M1 (8 GiB RAM unificada) com evidências objetivas:

- **O que funcionou com excelência**: detecção local com `RF-DETR Small` em MPS (98,25% recall, 100% precisão pós-filtro, ~891 MiB RAM), rastreamento `ByteTrack` (0 saltos absurdos), classificação de equipes CIELAB (98,21% acurácia), detecção exata de cortes de câmera e visualização 3D a 60 FPS com < 14 ms de erro de sincronização.
- **O gargalo comprovado**: a propagação contínua da calibração espacial baseada apenas em fluxo óptico atingiu **0,66 m mediano / 1,13 m p90** em janelas curtas de 2 s, mas acumulou deriva severa em pans longos (**5,97 m** em 3,8 s; **15,53 m** em 7,0 s) sem reancoragem.

**Decisão definitiva de produto e engenharia**: substituir a proposta inicial de reconstrução tridimensional automática e contínua durante toda a transmissão por uma **central interativa assistida em três modos integrados**, com calibração independente e validada por momento selecionado. Esta decisão prevalece sobre qualquer especificação anterior da Fase 0.

> **Escopo estrito**: o GINGA Vision destina-se exclusivamente à análise de transmissões de partidas profissionais. Gravações de futebol amador permanecem fora de escopo.

---

## 2. Os Três Modos Integrados

### Modo 01 — Vídeo (Análise e Edição Resiliente)
Operação direta sobre clipes locais (prioritariamente 30–60 s):
- **Núcleo manual (sempre operacional — Regra 9)**: importação local, reprodução, avanço/retrocesso por quadro, câmera lenta, congelamento de momento, destaque luminoso, círculos de identificação, setas, linhas de passe, polígonos de compactação, destaque de espaços, rastros, escurecimento seletivo e anotações manuais.
- **Camada assistida (quando o motor local estiver disponível)**: detecção de jogadores (`RF-DETR Small`), rastreamento (`ByteTrack`) e classificação de equipes (`CIELAB`), sempre permitindo seleção individual e correção manual com preservação do histórico original.

### Modo 02 — Campo 3D (Reconstrução Tática Assistida por Momento)
Fluxo determinístico e auditável em 8 passos:
1. Usuário pausa o vídeo no instante de interesse.
2. Seleciona o momento para análise espacial.
3. Solicita a reconstrução tática tridimensional.
4. O sistema sugere detecções visíveis, quando o motor estiver disponível (ou permite marcação manual).
5. O usuário confirma referências reais conhecidas do gramado (marcas FIFA 105×68 m).
6. O sistema calcula e valida a homografia/escala específica daquele momento (`MomentCalibration`).
7. O usuário revisa ou ajusta posições detectadas (`manually_corrected` com auditoria).
8. A cena tridimensional (projeção tática sobre o plano do campo, sem prometer reconstrução corporal volumétrica) é exibida com câmeras orbital, superior, lateral, aproximada e destaques táticos.

### Modo 03 — Simulação (Hipóteses Táticas Independentes)
Exploração controlada de decisões alternativas a partir de um momento analisado:
- Cria um `SimulationScenario` derivado e **estritamente imutável em relação ao momento original** (`is_simulation: true`, `mutates_original_data: false`).
- Permite mover jogadores, desenhar trajetórias, simular passes, reorganizações defensivas, infiltrações e inversões, reproduzir animações hipotéticas e comparar cenário original vs alternativo.
- **Proibição explícita**: não inventa probabilidades de gol (xG fictício), previsões comportamentais nem altera a procedência real (`observed`/`estimated`). Toda hipótese exibe identificação visual dedicada (`SimulationBadge`).

---

## 3. Contratos e Políticas de Integridade Implementadas na Fase 1

Implementados de forma pura em [`packages/contracts`](../packages/contracts/src/) e [`packages/domain`](../packages/domain/src/vision/), preservando 100% de compatibilidade com o contrato `v1.0.0` da Fase 0 e adicionando a extensão `v1.1.0`:

| # | Regra Obrigatória | Implementação no Domínio (`@ginga/domain`) |
| :-: | :--- | :--- |
| 1 | Jogadores fora do enquadramento não recebem posições `observed` inventadas | `resolvePlayerSpatialObservation` (`inFrame=false` → `unavailable`, `position_pitch_m=null`) |
| 2 | Ausência de informação nunca é convertida em posição válida | `representMissingPlayerFailClosed` + validação Zod em `PlayerObservationSchema` |
| 3 | Troca de câmera invalida calibração incompatível | `invalidateCalibrationOnCameraChange` (zera homografia e flags, marca `unavailable`) |
| 4 | Calibração pertence ao clipe, plano e momento correspondentes | `assertCalibrationMatchesScope` (`clip_id`, `camera_shot_id`, `moment_id`) |
| 5 | Medições em metros exigem geometria e escala validadas | `measureDistanceMeters` + `isMetricMeasurementAllowed` |
| 6 | Posições estimadas permanecem identificadas | `resolvePlayerSpatialObservation` (`degraded` → `estimated`) + `preserveEstimatedProvenance` |
| 7 | Cenários simulados possuem estado independente | `createSimulationFromMoment`, `moveSimulatedActor`, `addSimulatedPass` (imutáveis) |
| 8 | Correções manuais preservam procedência e histórico original | `applyManualPlayerCorrection` (anexa `ManualCorrectionAudit` sem mutar o original) |
| 9 | Falhas do motor computacional não inutilizam o editor manual | `resolveVisionEditorCapabilities` (todas as ferramentas manuais permanecem `true`) |
| 10 | Comportamento *fail-closed* para incertezas espaciais | `isWithinPitchBounds` + rejeição de `NaN`/infinito/fora de limites retornando `unavailable` |

Todas as 10 regras possuem testes automatizados em [`packages/domain/tests/vision-integrity.test.ts`](../packages/domain/tests/vision-integrity.test.ts).

---

## 4. Arquitetura Implementada na Fase 5 (Modo 01 · Vídeo e Motor Python Local)

### 4.1 Bloco A — Editor Manual Offline (`apps/web/src/features/vision/` e `apps/web/src/lib/vision/`)
- **Sem dependência do motor Python**: o usuário abre diretamente um vídeo local (`File` + Object URL revogada na troca/desmontagem), sem upload externo e sem Three.js/WebGL no bundle.
- **Precisão temporal honesta**: combina `requestVideoFrameCallback` com inspeção leve de `moov/mdhd/stts` (`mp4Timing.ts`) sem bufferizar quadros; quando o vídeo é VFR ou não indexado, sinaliza precisão aproximada e nunca inventa `frame_index`.
- **Geometria e overlay**: `VideoAnnotationCanvas.tsx` alinha um SVG isotrópico estritamente ao retângulo útil do vídeo (`computeUsefulVideoRect`, excluindo barras pretas *letterbox*/*pillarbox*), salvando coordenadas normalizadas `[0..1]` + dimensões originais.
- **Persistência local com verificação de identidade**: IndexedDB (`ginga-vision-mode1` v1 + fallback em memória) salva apenas metadados, anotações, revisões 2D e impressão digital SHA-256 (`clipFingerprint.ts`). Na reabertura, recusa arquivos diferentes.

### 4.2 Bloco B — Motor Local Opcional (`services/vision-engine/`) e Contrato `v1.2.0`
- **Isolamento total**: serviço independente de `poc/` em runtime e nunca importado em `apps/web/` ou executado em serverless.
- **Segurança loopback (`127.0.0.1`)**:
  - Bind exclusivo em `127.0.0.1:8765`, validação de `Host` (anti-DNS-rebinding), allowlist exata de `Origin` (sem wildcard `*`) e token efêmero de sessão obrigatório em `X-Ginga-Session-Token` (verificado por `hmac.compare_digest` e mantido apenas em memória no navegador).
  - Nenhuma leitura de caminho arbitrário informado pelo cliente; validação de magic bytes, tamanho (`16 MiB` momento / `256 MiB` trecho), dimensões e duração máxima de trecho (`15 s`); remoção garantida de arquivos temporários em `finally`; zero log de mídia ou segredos.
- **Contratos `v1.2.0` (`packages/contracts/src/vision-mode1.ts` ↔ `services/vision-engine/src/ginga_vision_engine/contracts.py`)**:
  - Separação rígida 2D vs. campo (m): toda detecção assistida no Modo 01 carrega `position_pitch_m: null` e `position_source: "unavailable"`.
  - Carregamento preguiçoso do RF-DETR Small (Apache-2.0, MPS com fallback CPU) sob demanda; ausência de pesos coloca o motor em `degraded` (`capabilities.detect_moment: false`), sem downloads ocultos e sem inutilizar o editor manual.
  - Concorrência limitada a 1 job ativo (`HTTP 409`), leitura incremental quadro a quadro, cancelamento cooperativo, `track_id: null` aceito em momento pontual/quadro zero, `missing_observations` explícito em oclusões e reinício completo do ByteTrack com novo `camera_shot_id` em cortes de câmera.
  - Revisão humana 2D (`VisionAssistancePanel.tsx` + `applyDetection2DReview`) preserva a saída bruta (`assisted_raw`) e grava histórico de auditoria (`correction_history_2d`) pronto para a evolução do Modo 02 na Fase 6.

### 4.3 Arquitetura Implementada na Fase 6 (Modos 02 · Campo 3D e 03 · Simulação)

#### Contratos Aditivos `v1.3.0` e Persistência Separada (`IndexedDB v2`)
- Criado [`packages/contracts/src/vision-phase6.ts`](../packages/contracts/src/vision-phase6.ts) preservando integralmente `v1.0.0`, `v1.1.0` e `v1.2.0`.
- **Escopo complementar (`MomentSpatialScope`)**: preserva `frame_index: number | null`, `presented_time_ms`, `timing_precision` e `frame_identity_hash` leve em memória sem jamais converter `null` em `0` nem inventar índice por FPS presumido. Ao reabrir um momento sem índice confirmado, exige reconfirmação explícita antes de reutilizar a geometria.
- **Migração `IndexedDB v1 → v2`** em [`visionRepository.ts`](../apps/web/src/lib/vision/visionRepository.ts): preserva o store `sessions` (Fase 5) sem perda e adiciona os stores isolados `spatial_revisions` (por `revision_id`) e `simulations` (por `simulation_id`, vinculado à `base_revision_id` exata). Nenhum vídeo, frame, `blob:` URL ou segredo é gravado.

#### Modo 02 — Campo 3D por Momento (`homography.ts`, `phase6.ts`, `VisionCalibrationStep.tsx`, `VisionField3DWorkspace.tsx`, `VisionField3DScene.tsx`)
- **Calibração 100% local no navegador (sem Python)**: DLT normalizado (Hartley) + SVD via Jacobi simétrico sobre `A^T A` no retângulo útil (`computeUsefulVideoRect` / `pointToNormalizedVideo` → pixels intrínsecos). Rejeita pontos repetidos, quase colineares, condicionamento instável (`cond > 250`), denominador próximo de zero, espelhamento/inversão e erro de ida-e-volta (`> 3 px`). Nunca esconde falhas ajustando pontos aos limites.
- **Critérios explícitos do produto (`CALIBRATION_POLICY_CRITERIA`)** — sem prometer precisão global:
  - Separa **pares de ajuste (`fit`, ≥ 4)** de **controles independentes (`control`, excluídos do cálculo)**.
  - **`unavailable`**: < 4 pares de ajuste ou geometria degenerada/instável → nenhuma projeção.
  - **`degraded`**: geometria estável com confirmação visual, porém sem ≥ 2 controles independentes bem distribuídos (`dispersão ≥ 8 m`, erro individual `≤ 1,5 m`) ou sem confirmação explícita da escala `105 × 68 m` → permite prévia estimada com identificação permanente e **bloqueio de medições em metros**.
  - **`valid`**: geometria + sobreposição visual confirmada + escala `105 × 68 m` confirmada + ≥ 2 controles independentes bem distribuídos com erro individual `≤ 1,5 m` → libera medições métricas somente dentro da área sustentada (`support_bounds_m` + margem `2,5 m`).
- **Convenção de eixos e cena 3D sob demanda**:
  - Modelo explícito FIFA `105 × 68 m` (`origin: "top_left"`): `X: 0 → 105 m` (gol esquerdo → gol direito), `Y: 0 → 68 m` (lateral superior → inferior); no espaço 3D centrado, `X3D = x_m − 52,5`, `Z3D = y_m − 34,0`, `Y3D` = elevação (projeção tática 2,5D).
  - [`VisionField3DScene.tsx`](../apps/web/src/features/vision/VisionField3DScene.tsx) (Three.js + `@react-three/fiber` v9) é carregado exclusivamente via `next/dynamic(..., { ssr: false })` ao abrir o Campo 3D/Simulação (**0 bytes de Three.js no Modo Vídeo**): `frameloop="demand"`, DPR `1–1,5`, 1 canvas por vez, pausa fora de foco, descarte explícito ao desmontar e fallback tático 2D completo ([`VisionField2DFallback.tsx`](../apps/web/src/features/vision/VisionField2DFallback.tsx)) quando WebGL estiver indisponível.

#### Modo 03 — Simulação Independente (`VisionSimulationWorkspace.tsx`)
- Deriva cópia imutável da revisão espacial via `createSimulationFromMoment`, `moveSimulatedActor` e `addSimulatedPass` (`is_simulation: true`, `mutates_original_data: false`, `SimulationBadge` sempre visível, inclusive em **Comparar**).
- Separa interação de câmera (`Girar câmera / Selecionar`) de movimentação de atleta (`Mover atleta`, `Trajetória (+ ponto)`, `Desenhar passe` rasteiro/lançamento/profundidade e setas do teclado).
- Sequência temporal editável com início/duração por ação (suporta movimentações simultâneas) e relógio determinístico puro (`evaluateSimulationAtTimeMs`) que interpola exclusivamente ações criadas pelo usuário (sem inventar reação adversária ou probabilidades).
- Modo **Comparar** alterna `Simulação`, `Original` e `Comparar (sobreposto)` sob a mesma câmera. Ao recalibrar o original em nova revisão, cenários antigos permanecem preservados na `base_revision_id` anterior sem remapeamento silencioso.

### 4.4 Próxima Evolução (Fase 7)
- Shaders de gramado, iluminação/sombras cinematográficas, transições vídeo↔campo e refinamento visual transversal permanecem reservados à Fase 7.
