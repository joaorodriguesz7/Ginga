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

## 4. Integração Futura com o Motor Python Local

- **Fases 5 e 6**: o motor Python em `services/vision-engine/` (evoluído de `poc/vision/`) executará de forma assíncrona local em loopback (`127.0.0.1`), reutilizando `RF-DETR Small (MPS)`, `ByteTrack`, `CIELAB`, `OpenCV` e `Pydantic`.
- **Memória e segurança**: limite explícito de processamento por clipe/momento para proteger os 8 GiB unificados do Apple M1; nenhum vídeo enviado à nuvem; nenhum serviço aberto indiscriminadamente à rede local.
