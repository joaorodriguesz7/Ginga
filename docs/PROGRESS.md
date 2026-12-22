# Progresso do Projeto — GINGA

Registro incremental por deltas verificados. O histórico completo da Fase 0 permanece preservado em [`docs/fase-0/`](fase-0/RELATORIO-DE-VIABILIDADE.md) e no [`PROGRESS.md`](../PROGRESS.md) da raiz.

---

## Fase 0 — Validação Técnica do GINGA Vision (Concluída — `CONDITIONAL GO`)

- Auditoria de hardware local (**Apple M1, 8 GiB RAM unificada, macOS**).
- Comparativo real de detectores Apache-2.0 (`RF-DETR Small MPS` 6,13 fps / 891 MiB RSS vs `YOLOX-S/M` ONNX CPU).
- Rastreamento temporal (`roboflow/trackers` ByteTrack), classificação de equipes CIELAB (98,21% acurácia amostrada) e detecção exata de cortes de câmera (`clip03` frame `311`, 0 falsos positivos).
- Contrato versionado `v1.0.0`, visualizador tático 3D PoC a **60 FPS** e **9,9 ms** de erro médio de sincronização, 10 testes Python (`pytest`) aprovados e preservados em [`poc/`](../poc/).

---

## Fase 1 — Fundação Arquitetural, Identidade Visual, Design System e Engenharia de Produto (Concluída)

### Entregas Verificadas
- **Arquitetura modular enxuta (`npm workspaces`)**:
  - `apps/web/`: Next.js 15.5 (App Router), React 19, TypeScript strict (`noUncheckedIndexedAccess`), Tailwind CSS v4, Motion, Lucide React, ESLint 9, Vitest + Testing Library e camada opcional Drizzle ORM (`apps/web/src/lib/db/`) operando sem credenciais externas.
  - `packages/contracts/`: contratos tipados e validados em runtime com Zod preservando `v1.0.0` (Fase 0) e adicionando extensão assistida/simulação `v1.1.0`.
  - `packages/domain/`: domínio puro independente de framework implementando todas as **10 políticas obrigatórias de integridade do GINGA Vision** e criação/edição imutável de cenários simulados.
  - `services/vision-engine/`: fronteira isolada do motor Python local; Three.js/WebGL ausente do boot global de `apps/web`.
- **Identidade visual oficial e Design System (*Deep Carbon & Telemetry Blue*)**:
  - Logotipo oficial aprovado **03 — Tactical Field** vetorizado fielmente em [`GingaLogo.tsx`](../apps/web/src/design-system/brand/GingaLogo.tsx) + wordmark em Satoshi.
  - Tokens semânticos centralizados (`tokens.css` / `tokens.ts`) e linguagem de movimento (`motion.ts`) com suporte completo a `prefers-reduced-motion`.
  - **24 componentes fundamentais** e **10 componentes esportivos iniciais** (incluindo `Pitch2D` proporcional FIFA 105×68 m).
- **GINGA Design Lab (`/dev/design-system`)**:
  - Acessível em desenvolvimento local e bloqueado em produção (`notFound()` → HTTP 404).
  - Três demonstrações interativas funcionais: **Competições** (placar mobile-first), **Vision** (momento calibrado vs hipótese simulada usando `@ginga/domain` com teste *fail-closed* de troca de câmera) e **Playbook** (prancheta exclusivamente 2D animada e controlável).
- **Documentação persistente consolidada**:
  - `AGENTS.md`, `README.md`, `docs/PROJECT_OVERVIEW.md`, `docs/ARCHITECTURE.md`, `docs/VISION_ARCHITECTURE.md`, `docs/DESIGN_BLUEPRINT.md`, `docs/DESIGN_SYSTEM.md`, `docs/MOTION_SYSTEM.md`, `docs/ROADMAP.md`, `docs/DECISIONS.md` e `docs/PROGRESS.md`.
- **Validação, Auditoria e Evidências**:
  - `npm run typecheck` (3 workspaces) e `npm run lint` (`apps/web`): aprovados sem erros/warnings.
  - `npm test` (Vitest): **20/20 aprovados** (12 testes de integridade/borda do domínio Vision + 8 testes de componentes, acessibilidade por teclado e proteção loopback SSRF).
  - `npm run test:phase0` (`pytest`): **10/10 aprovados**; `poc/` e `docs/fase-0/` integralmente preservados.
  - `npm run build` + verificação real em `next start`: `GET /` = `200`, `GET /dev/design-system` = `404` e `0` referências ao Design Lab no HTML de produção.
  - Auditoria visual e responsiva automatizada via Chrome DevTools Protocol nas 9 larguras obrigatórias (`320` a `1920 px`): `maxOverflowPx: 0`, `consoleErrors: []`, tipografia Satoshi ativa em `.font-display` e contraste WCAG 2.2 AA verificado matematicamente.
- **Execução dos agentes**:
  - `sentinel` executou auditoria completa e reverificação final, emitindo parecer **`READY` (`APROVADA`)** após correção dos bloqueios e alertas de borda/acessibilidade.
  - `aura` ficou indisponível por timeout de rede no executor; suas entregas de Design System, Motion e Design Lab foram assumidas diretamente pelo PRIME 2.0.

---

## Fase 2 — Interface Principal, Navegação, Experiência Global e Direção Artística (Concluída)

### Entregas Verificadas
- **Shell global e navegação responsiva**:
  - `AppHeader` (desktop/tablet com *Liquid Glass* seletivo e indicador compartilhado `layoutId`), `MobileBottomNav` (barra inferior flutuante com 4 destinos e *safe areas*), `Skip link`, `RouteTransition` não-bloqueante e `middleware.ts` garantindo `HTTP 404` real em `/dev/*` em produção.
  - Metadados por rota + favicon SVG oficial (`03 — Tactical Field` em `icon.svg`) + páginas globais `not-found.tsx`, `error.tsx` e `loading.tsx`.
- **Página inicial (`/`)**:
  - Hero assimétrico editorial com `TacticalHero` (SVG leve, perspectiva 2.5D, sequência tática ilustrativa em 6 tempos, pausa acessível, suspensão por `IntersectionObserver` + `visibilitychange` e fallback estático em `prefers-reduced-motion`).
  - `PillarsShowcase` com composição assimétrica (`7 + 5` + faixa panorâmica `12` para Vision) e microinterações próprias por pilar.
  - `RecentActivitySection` + `src/lib/continuity.ts` (Zod + `localStorage` pós-hidratação, oculta quando vazia, bloqueio de URLs `blob:`).
- **Entradas dos três pilares**:
  - `/competicoes`: mobile-first com alternância funcional `5+1` / `6+1`, atualização de capacidades/reservas (15/16/17 atletas) e salvamento local de preferência.
  - `/vision`: 3 modos oficiais (`01 · Vídeo`, `02 · Campo 3D`, `03 · Simulação`) com demonstração sintética ligada às políticas reais de `@ginga/domain` (*fail-closed* e resiliência offline).
  - `/playbook`: prancheta exclusivamente 2D com reprodução, pausa, reinício, velocidade e eixos da futura biblioteca de 20 filosofias.
- **Validação e auditoria visual**:
  - `npm run typecheck`, `npm run lint`, **27/27 Vitest**, **10/10 `pytest` Fase 0**, `npm run build` (bundles entre `176 kB` e `195 kB` First Load JS, sem Three.js/Python).
  - Auditoria visual real em Chrome CDP nas 4 rotas × 9 larguras (`320`–`1920 px`) com 2 passagens de refinamento: `maxOverflowGlobalPx: 0`, `consoleErrors: []`, `devLabStatus: 404`, `notFoundStatus: 404`.

---

## Fase 3 — GINGA Competições: Pelada Rápida e Gerenciamento Inteligente de Partidas (Concluída)

### Entregas Verificadas
- **Contratos e motor de domínio puro**: [`packages/contracts/src/competicoes.ts`](../packages/contracts/src/competicoes.ts) e [`packages/domain/src/competicoes/`](../packages/domain/src/competicoes/) (sorteio Fisher-Yates, quantidades irregulares 12–26+, empréstimos temporários sem alterar origem, goleiros fixos/voluntários/rodízio, `winner_stays` e `balanced_rotation`, cronômetro por timestamp e `assertSessionInvariants`). Documentado em [`docs/COMPETICOES_DOMAIN.md`](COMPETICOES_DOMAIN.md).
- **Persistência local confiável**: [`sessionRepository.ts`](../apps/web/src/lib/competicoes/sessionRepository.ts) com IndexedDB primário, fallback `localStorage`, validação Zod por registro, proteção de conflito entre abas (`revision` + `BroadcastChannel`), reuso de jogadores anteriores e sincronização com a continuidade da página inicial (`/`).
- **Fluxo operacional mobile-first em `/competicoes`**: Hub (criar/retomar/histórico), Cadastro rápido (individual, lote por linhas/vírgulas, reuso em 1 toque), Equipes (troca por 2 toques, goleiros, entradas tardias/saídas), Partida ao vivo (placar alto contraste, `+ Gol` ≥ 60 px anti-duplo-toque, desfazer/corrigir, cronômetro resiliente, alertas sem encerrar silenciosamente), Entre jogos (empréstimos editáveis e início em 1 toque) e Resumo final expansível.
- **Testes, simulações e E2E mobile**: `typecheck`, `lint`, **37/37 Vitest** (incluindo 3 simulações de **120 partidas consecutivas** = 360 partidas para `17/5+1`, `15/6+1` e `16/6+1` equilibrado), **10/10 `pytest` Fase 0**, `next build` (`210 kB` First Load JS em `/competicoes`, zero Three.js/Python) e E2E real em Chrome `390×844` confirmando `overflowPx: 0`, `consoleErrors: []` e recuperação após reload durante partida ao vivo.

---

## Fase 4 — GINGA Playbook: 30 Modelos Históricos e Prancheta Exclusivamente 2D (Concluída)

### Entregas Verificadas
- **Fonte canônica única e contratos Zod**: [`GINGA-Playbook-30.json`](../packages/domain/src/playbook/data/GINGA-Playbook-30.json) (30 modelos únicos: 20 mundiais em ordem histórica e 10 campanhas do Brasileirão com ranks 1–10, 1970–2026, 4 etapas e fontes HTTPS) validado em [`packages/contracts/src/playbook.ts`](../packages/contracts/src/playbook.ts). Contagens vigentes atualizadas de 20 para 30 em `AGENTS.md`, `README.md`, `docs/PROJECT_OVERVIEW.md` e `docs/ROADMAP.md` (histórico das fases anteriores preservado).
- **Motor 2D determinístico e 30 cenas autorais**: [`packages/domain/src/playbook/`](../packages/domain/src/playbook/) em sistema unificado FIFA `105 × 68 m` (`catalog.ts`, `engine.ts`, `sceneBuilder.ts`, `scenes-world-a.ts`, `scenes-world-b.ts`, `scenes-brasileirao.ts`) — 30 cenas distintas (30/30 assinaturas únicas), incluindo 11×11 completo quando necessário (`barcelona-guardiola`, `milan-sacchi`, `flamengo-2019` e demais coletivas) e `"Recorte da jogada"` explícito nos recortes setoriais (`corinthians-2015` etc.).
- **Biblioteca `/playbook`, Aula `/playbook/[slug]` e Continuidade**:
  - `/playbook`: busca sem caixa/acentos (técnico, equipe, conceito, pergunta), filtros `Todos`/`Mundiais`/`Brasileirão` + 5 fases em PT-BR, contagem, limpar filtros, preservação de busca ao voltar da aula e miniaturas SVG estáticas leves.
  - `/playbook/[slug]`: 30 rotas SSG (`dynamicParams = false`, slug inválido -> `HTTP 404` real), sequência didática completa (pergunta central + contexto, prancheta 2D com relógio único `requestAnimationFrame` sem autoplay, pausa opcional *"O que você faria agora?"* antes da 4ª etapa, risco/contramedida e fontes recolhíveis com aviso *"Ilustração tática inspirada no modelo histórico"*).
  - Continuidade versionada `ginga.playbook.progress.v1` em [`progressStorage.ts`](../apps/web/src/lib/playbook/progressStorage.ts) + `saveRecentActivity` (`playbook:${slug}`), preservando `playbook-didactic-demo` e os demais módulos.
- **Validação e auditoria visual**:
  - `npm run typecheck`, `npm run lint`, **44/44 Vitest** (incluindo validação automática das 30 aulas e 30 cenas únicas, determinismo temporal, pausa no meio do passe, velocidade, continuidade e catálogo/UI) e `npm run build` (**38/38** páginas estáticas, `/playbook` `229 kB`, `/playbook/[slug]` `232 kB` First Load JS, zero Three.js/Python).
  - Auditoria visual real em Chrome CDP (`apps/web/scripts/verify_phase4_playbook.mjs`) sobre `next start` para `barcelona-guardiola`, `milan-sacchi` e `corinthians-2015` em `390`, `768` e `1440 px`: `invalidSlugStatus: 404`, `catalogCountOk: true`, `maxOverflowPx: 0`, `allBoardsRendered: true`, `reducedMotionDetected: true`, `keyboardScrubOk: true`, `consoleErrors: []`.

---

## Fase 4.1 — GINGA Playbook Histórico: Índice+Detalhe, 12 Passos (90 Cenas) e Fotografia Verificada (Concluída)

### Entregas Verificadas
- **Complemento canônico e contratos estritos**: [`GINGA-Playbook-Plus.json`](../packages/domain/src/playbook/data/GINGA-Playbook-Plus.json) acoplado por slug (30/30 correspondência exata; 20 mundiais + 10 Brasileirão; Grêmio 2017 com Renato Gaúcho preservado) com contratos Zod em [`packages/contracts/src/playbook.ts`](../packages/contracts/src/playbook.ts), fontes de análise deduplicadas, leitura histórica (`context`) separada e créditos rigorosos de citação (`tradução livre`, `Oswaldo Brandão, segundo Alfredo Mostarda`, `reprodução da Folha`).
- **90 cenas táticas 2D (360 passos)**: preservadas integralmente as 30 cenas do Capítulo 2 (`Mecanismo`, passos 5–8) e criadas **60 novas cenas específicas** (`30 Preparação` passos 1–4 + `30 Resposta` passos 9–12) em [`packages/domain/src/playbook/`](../packages/domain/src/playbook/), todas únicas (`90/90` assinaturas distintas), cobrindo os critérios de revisão de Holanda 1974, Grêmio 2017 e Barcelona de Guardiola, com contato visual gerado e revisado para as 60 novas cenas.
- **Prancheta 2D e progresso `v1 → v2`**: [`PlaybookBoard2D.tsx`](../apps/web/src/features/playbook/PlaybookBoard2D.tsx) em azul-marinho escuro com linhas cinza-azuladas, corrida azul contínua, passe tracejado claro, pressão âmbar com sinal próprio, setor decisivo hachurado, alternância independente de `Linhas`/`Zonas`, barra única na base sem cobrir jogadores e aviso discreto *"Recorte tático ilustrativo"*. [`progressStorage.ts`](../apps/web/src/lib/playbook/progressStorage.ts) migra `ginga.playbook.progress.v1` para `v2` no Capítulo 2 sem apagar `v1`, retomando pausado inclusive em `timeMs = 0`.
- **Índice+Detalhe em `/playbook` e Aula 12 Passos em `/playbook/[slug]`**: índice persistente (`308 px` em desktop `≥ 1100 px`, `01–30`, seleção azul + barra lateral, sem miniaturas), painel editorial com foto histórica P&B (`30–36%`) ou composição tipográfica do ano, prévia pausada do Capítulo 2 sem gravar progresso, seletor mobile `Filosofias · 30` pesquisável com foco/`Escape`/retorno de foco e transições contínuas `4→5`, `8→9`, `5→4`, `9→8` na aula completa.
- **Acervo fotográfico local verificado**: **18 fotos históricas** aprovadas com licenças abertas verificadas no Wikimedia Commons (`CC0`, `PD-user`, `CC BY`, `CC BY-SA`), salvas localmente em WebP P&B responsivo (`840×525` e `480×300` em `apps/web/public/images/playbook/`) com manifesto completo [`playbook-photos.json`](../packages/domain/src/playbook/data/playbook-photos.json); **12 slugs pendentes** documentados com fallback editorial tipográfico do ano (zero imagem pendente publicada, zero hotlink).
- **Validação e auditoria Chrome CDP**: `npm run typecheck`, `npm run lint`, **44/44 Vitest**, `npm run build` (**38/38** páginas estáticas) e auditoria Chrome CDP em `390`, `768` e `1440×900 px`: `invalidSlugStatus: 404`, `aboveFoldOk: true` (`boardTop: 416`, `boardBottom: 774`, `playBottom: 881 <= 900`), `layerToggleOk: true`, `photoFallbackOk: true`, `mobileDrawerFocusOk: true`, `backLinkOk: true`, `reducedMotionDetected: true`, `maxOverflowPx: 0`, `consoleErrors: []`.

---

## Fase 5 — GINGA Vision: Modo 01 · Vídeo (Editor Manual Offline + Motor Local Opcional) (Concluída)

### Entregas Verificadas
- **Contratos `v1.2.0` e domínio puro do Modo 01**:
  - Criado [`packages/contracts/src/vision-mode1.ts`](../packages/contracts/src/vision-mode1.ts) (preservando integralmente `v1.0.0` e `v1.1.0`), separando estritamente observações e correções em pixels 2D (`position_pitch_m: null`, `position_source: "unavailable"`) de coordenadas métricas no campo.
  - Criado [`packages/domain/src/vision/mode1.ts`](../packages/domain/src/vision/mode1.ts) (`computeUsefulVideoRect`, `pointToNormalizedVideo`, validação local de vídeo, correspondência por impressão digital, visibilidade por plano/intervalo, revisão 2D com preservação da saída bruta e histórico, pilha `Undo/Redo`) e estendida `resolveVisionEditorCapabilities` em [`policies.ts`](../packages/domain/src/vision/policies.ts) para respeitar capacidades efetivas em modo degradado.
- **Bloco A — Editor manual 100% offline (`/vision`)**:
  - Entrada direta (`Abrir vídeo` + arrastar/soltar), validação de metadados/dimensões/decodificação, gerenciamento seguro de Object URLs, proteção contra troca com rascunho não salvo e zero upload externo.
  - Reprodução local (`0,25×`/`0,5×`/`1×`), passo `-1`/`+1` quadro, `Congelar momento`, timeline clicável com marcadores de momentos salvos, `requestVideoFrameCallback` + inspeção leve de `moov/mdhd/stts` MP4 (sinalizando precisão aproximada em VFR sem inventar `frame_index`).
  - Overlay SVG isotrópico (`VideoAnnotationCanvas.tsx`) estritamente alinhado ao retângulo útil da imagem de vídeo (excluindo barras pretas *letterbox*/*pillarbox*), com 10 ferramentas manuais (`player_marker`, `spotlight`, `circle`, `arrow`, `pass_line`, `compactness_polygon`, `free_zone`, `manual_trail`, `selective_dimming`, `text`), `select`/mover/cor/espessura/ocultar, `Undo/Redo` e atalhos ignorados durante digitação.
  - Persistência local IndexedDB (`ginga-vision-mode1` v1 + fallback em memória com aviso) armazenando apenas metadados, anotações e impressão digital SHA-256 (nunca bytes do vídeo ou `blob:` URLs); reabertura exige vídeo correspondente e recusa arquivos diferentes. Modos `02 · Campo 3D` e `03 · Simulação` permanecem claramente identificados para a Fase 6 (sem Three.js).
- **Bloco B — Motor local opcional Python (`services/vision-engine/`) e revisão 2D**:
  - Serviço Python isolado (`src/ginga_vision_engine/{contracts,security,detector,tracker,jobs,server}.py`, `LICENSES.md`, `README.md`, zero dependência de `poc/` ou `apps/web/`, zero pesos no Git), com RF-DETR Small (carregamento preguiçoso MPS/CPU), ByteTrack, CIELAB e detector de cortes 4×4 HSV+MAD.
  - Segurança local estrita: bind exclusivo em `127.0.0.1`, validação de `Host` (anti-DNS-rebinding), allowlist exata de `Origin` (sem `*`), token efêmero por sessão (`X-Ginga-Session-Token`), validação de magic bytes/tamanho/dimensões/duração, concorrência de 1 job ativo, cancelamento cooperativo, limpeza garantida de temporários em `finally` e zero log de mídia ou segredos.
  - Cliente local opt-in (`localEngineClient.ts`) e painel `VisionAssistancePanel.tsx`: conexão explícita, `"Analisar momento"`, `"Analisar trecho"` delimitado (progresso, cancelar, retry, descarte de respostas atrasadas), revisão humana (confirmar, reclassificar incluindo `"Desconhecida"`, ajustar caixa, rejeitar, `+ Jogador` manual), preservação da saída bruta + auditoria 2D, aceitação de `track_id: null` no momento/quadro zero e reinício de rastros em cortes de câmera.
- **Validação, M1 real e auditoria Chrome CDP**:
  - `npm run typecheck`, `npm run lint`, **53/53 Vitest** (10/10 suítes, incluindo Bloco A offline, Bloco B e domínio Modo 1), **10/10 `pytest` Fase 0** preservados e `npm run build` (**38/38** páginas, `/vision` `28.7 kB` / `298 kB` First Load JS, zero Three.js/Python).
  - `pytest services/vision-engine/tests`: **6/6 aprovados** (segurança loopback/Host/Origin/token, pesos ausentes degradado, contrato 2D, quadro zero `track_id=None`, `missing_observations`, corte de câmera, 409 concorrência/cancelamento e integração real no Apple M1 MPS com `rf-detr-small.pth`, `clip01_cru_pal_play1.mp4` e corte real em `clip03_cru_pal_with_cut.mp4` em `9.11 s`).
  - Auditoria E2E real no Chrome CDP (`apps/web/scripts/verify_phase5_vision.mjs`) em `1440`, `768` e `390 px` sobre `next start` + motor local real: `videoWidth: 1920×1080` (`hasCfr30: true`), `svgRatio: 1.778` nas 3 larguras, `overflowPx: 0`, `drawUndoRedoOk: true`, `rejectedWrongFile: true`, `restoredSameFile: true`, `externalRequests: []`, `consoleErrors: []`, e Bloco B ao vivo detectando **14 jogadores visíveis em `1313 ms` (`torch:mps`)**.

---

## Fase 6 — GINGA Vision: Modo 02 (Campo 3D por Momento) e Modo 03 (Simulação Independente) (Concluída)

### Entregas Verificadas
- **Contratos `v1.3.0`, homografia pura no navegador e domínio espacial**:
  - [`packages/contracts/src/vision-phase6.ts`](../packages/contracts/src/vision-phase6.ts) (aditivo, preservando `v1.0.0`, `v1.1.0` e `v1.2.0`), [`packages/domain/src/vision/homography.ts`](../packages/domain/src/vision/homography.ts) (DLT normalizado de Hartley + SVD por Jacobi simétrico 9×9, verificação de colinearidade/repetição/condicionamento/inversão/ida-e-volta, reprojeção das linhas do campo 105×68 m e critérios explícitos `CALIBRATION_POLICY_CRITERIA` separando ajuste `fit` de controle independente `control`) e [`packages/domain/src/vision/phase6.ts`](../packages/domain/src/vision/phase6.ts) (escopo complementar com `frame_index: null` vs `0`, projeção com limites estritos `toleranceM = 0`, área sustentada, adaptadores para `MomentCalibration`/`createSimulationFromMoment`/`moveSimulatedActor`/`addSimulatedPass` e relógio determinístico de simulação).
  - Migração sem perda `IndexedDB v1 → v2` em [`visionRepository.ts`](../apps/web/src/lib/vision/visionRepository.ts) com stores separados `spatial_revisions` e `simulations` vinculados a clipe, plano, momento e revisão, sem gravar vídeo, frames, `blob:` URLs ou segredos.
- **Bloco A — Modo 02 · Campo 3D por momento (`/vision`)**:
  - [`VisionCalibrationStep.tsx`](../apps/web/src/features/vision/VisionCalibrationStep.tsx) (100% local sem Python: quadro congelado com zoom/ajuste fino `±1 px`/desfazer/remover + linhas reprojetadas ao vivo + miniatura 105×68 m com 27 referências e identificação dos gols + abas dedicadas no celular) e [`VisionField3DWorkspace.tsx`](../apps/web/src/features/vision/VisionField3DWorkspace.tsx) (sequência `1. Referências → 2. Jogadores → 3. Campo`, reconfirmação em tempo aproximado, revisão dos pés/equipe/função sem completar 22 jogadores nem projetar bola aérea, medição entre 2 atletas estritamente condicionada às políticas).
  - [`VisionField3DScene.tsx`](../apps/web/src/features/vision/VisionField3DScene.tsx) (Three.js + `@react-three/fiber` v9) carregado exclusivamente via `next/dynamic(..., { ssr: false })` em [`VisionFieldStage.tsx`](../apps/web/src/features/vision/VisionFieldStage.tsx): `frameloop="demand"`, DPR `1–1,5`, 1 canvas por vez, câmeras `Orbital`/`Superior`/`Lateral`/`Aproximada`/`Restaurar`, pausa fora de foco, descarte explícito ao desmontar e fallback tático 2D completo ([`VisionField2DFallback.tsx`](../apps/web/src/features/vision/VisionField2DFallback.tsx)) quando WebGL estiver indisponível.
- **Bloco B — Modo 03 · Simulação independente (`/vision`)**:
  - [`VisionSimulationWorkspace.tsx`](../apps/web/src/features/vision/VisionSimulationWorkspace.tsx) integrado na única fonte de estado de [`VisionWorkspace.tsx`](../apps/web/src/features/vision/VisionWorkspace.tsx): cópia imutável (`is_simulation=true`, `mutates_original_data=false`, `SimulationBadge` sempre visível), separação entre girar câmera e arrastar atleta, movimentação por mouse/toque/teclado, trajetórias com waypoints, passes rasteiros/lançamentos/profundidade, sequência editável com ações simultâneas, relógio determinístico, `Comparar` ↔ `Original` sob a mesma câmera, preservação da `base_revision_id` em recalibrações e retorno intacto ao Modo Vídeo (mesmo instante pausado, desenhos e revisões 2D).
- **Validação, testes e auditoria Chrome CDP**:
  - `npm run typecheck`, `npm run lint` (0 erros, 0 warnings), **58/58 Vitest** (12/12 suítes, incluindo [`vision-phase6.test.ts`](../packages/domain/tests/vision-phase6.test.ts) com geometria sintética conhecida e [`phase6-vision-3d-sim.test.tsx`](../apps/web/tests/phase6-vision-3d-sim.test.tsx) cobrindo o caso de aceite ponta a ponta e migração v1→v2), **10/10 `pytest` Fase 0**, **5/5 `pytest` `services/vision-engine`** e `npm run build` (**38/38** páginas, `/vision` `48,6 kB` / `330 kB` First Load JS).
  - Auditoria Chrome CDP real ([`verify_phase6_vision.mjs`](../apps/web/scripts/verify_phase6_vision.mjs)) sobre `next start` com clipe real `clip01_cru_pal_play1.mp4` em `1440`, `768` e `390 px`: **0 bytes de Three.js no Modo Vídeo** (`threeChunks: []`, `threeBytes: 0`), carregamento sob demanda no Campo 3D (`3` chunks / `530,9 KiB` minificados), recusa com 2 referências, calibração real no círculo central (`degraded` honesto sem metros), `field3dViewMode: "webgl-3d"` (WebGL/Metal real no M1) + `fallback2dNoWebGLOk: true`, `maxCanvasCountAcrossSwitches: 1` após 12 trocas, `returnedToVideoIntact: true`, `reducedMotionChecked: true`, `overflowPx: 0` nas 3 larguras, `externalRequests: []` e `consoleErrors: []`.

---

## Fase 7 — Identidade Editorial Unificada (Claro/Escuro), Movimento, Creative Engineering Nível 3 e Telas Internas dos Três Pilares (Concluída · Aprovada)

### Entregas Verificadas
- **Assets locais da capa, fontes e fundação de tema/movimento**:
  - Copiados apenas recursos de runtime para `apps/web/public/images/cover/` (12 WebP responsivos `2:3` e `3:2`) e `apps/web/public/fonts/cover/` (`BarlowCondensed-Bold.woff`, `BodoniModa-Italic.woff` e licenças SIL OFL 1.1), mantendo estudos PNG, HTML e ZIP fora de `public/`. Procedência e isolamento registrados em [`docs/ASSETS.md`](./ASSETS.md).
  - Unificado o sistema de temas **Claro (padrão `#F4F1E8`) / Escuro (opcional `#10110F`)** nas quatro rotas em [`tokens.css`](../apps/web/src/design-system/tokens.css), [`tokens.ts`](../apps/web/src/design-system/tokens.ts), [`editorial.css`](../apps/web/src/design-system/editorial.css), [`theme.ts`](../apps/web/src/lib/theme.ts) (restauração pré-pintura em `ginga.theme.v1`) e [`ThemeToggle.tsx`](../apps/web/src/components/shell/ThemeToggle.tsx), mantendo mídia tática, vídeo e gramado isolados em `data-ginga-media`.
  - Criados o controle global + toggle local de movimento reduzido em [`motionPreference.tsx`](../apps/web/src/lib/motionPreference.tsx) (integrado em [`providers.tsx`](../apps/web/src/app/providers.tsx)), o monitor de degradação com histerese em [`perfDegradation.ts`](../apps/web/src/lib/perfDegradation.ts) e a priorização pública de retomada (pelada ativa prioritária + defesa `blob:`/`data:`) em [`continuity.ts`](../apps/web/src/lib/continuity.ts).
  - Refinada a navegação global em [`AppHeader.tsx`](../apps/web/src/components/shell/AppHeader.tsx), [`AppShell.tsx`](../apps/web/src/components/shell/AppShell.tsx) e [`MobileBottomNav.tsx`](../apps/web/src/components/shell/MobileBottomNav.tsx) (barra inferior mobile plana com indicador superior azul de `2,5 px` e respeito à *safe area*).
- **Home (`/`) — Capa Fotográfica Editorial e Navegação Única**:
  - Substituída a composição anterior em [`HomeView.tsx`](../apps/web/src/features/home/HomeView.tsx) ([`coverChapters.ts`](../apps/web/src/features/home/coverChapters.ts), [`CoverArtwork.tsx`](../apps/web/src/features/home/CoverArtwork.tsx), [`HomeCover.css`](../apps/web/src/features/home/HomeCover.css)) com integração de barra única em [`AppShell.tsx`](../apps/web/src/components/shell/AppShell.tsx) e [`RecentActivitySection.tsx`](../apps/web/src/components/shell/RecentActivitySection.tsx) (`surfaceVariant="cover-dark"`).
  - Mapa tipado `01 Competições /competicoes` (centro), `03 Playbook /playbook` (esq.) e `02 Vision /vision` (dir.), links reais em todos os pôsteres/legendas/linhas do índice, 3 nós DOM estáveis, arraste horizontal com separação `8 px` e `pan-y pinch-zoom`, rotação do selo `±105°`, alternância `Galeria ↔ Índice` com FLIP real (`380 ms`) e `Escape` restaurando foco, fallback editorial 2:3 em erro de imagem, restauração de sessão e cena `#arquibancada` (`130 svh`, bidirecional no desktop e estática com **0 B de arte exclusiva do desktop** no mobile).
- **Competições (`/competicoes`) — Redesenho Editorial das Telas de Entrada e Internas**:
  - Entrada com seletor `5+1` / `6+1` sincronizado ao diagrama [`MatchFormatPreview.tsx`](../apps/web/src/features/competicoes/MatchFormatPreview.tsx) (oculto durante sessão em andamento) e telas internas redesenhadas em [`PeladaSetupView.tsx`](../apps/web/src/features/competicoes/PeladaSetupView.tsx), [`TeamsLineupView.tsx`](../apps/web/src/features/competicoes/TeamsLineupView.tsx) (deslocamento curto por ID estável + selo de empréstimo), [`LiveMatchView.tsx`](../apps/web/src/features/competicoes/LiveMatchView.tsx) ([`TeamJerseyIcon.tsx`](../apps/web/src/features/competicoes/TeamJerseyIcon.tsx), composição 2/3 confronto + 1/3 fila/goleiros/empréstimos em filetes no desktop; placar monumental com `NumberDisplay` em Barlow Condensed, `+ Gol`, `- Corrigir um gol`, `Pausar`/`Desfazer`/`Encerrar` e painel expansível acima da barra inferior no celular sem rolagem), [`BetweenMatchesView.tsx`](../apps/web/src/features/competicoes/BetweenMatchesView.tsx) e [`SessionSummaryView.tsx`](../apps/web/src/features/competicoes/SessionSummaryView.tsx).
  - Correções reais de estabilidade: eliminação de CLS de entrada em [`CompeticoesWorkspace.tsx`](../apps/web/src/features/competicoes/CompeticoesWorkspace.tsx) (`0,1201 → 0,0006–0,0027`), proteção contra auto-eco do `BroadcastChannel` na mesma aba em [`sessionRepository.ts`](../apps/web/src/lib/competicoes/sessionRepository.ts) (10 cliques rápidos em `21 ms` → `10` → `-1` → `9` sem perda de gols e `0 px` de deslocamento sob o polegar), e foco estabilizado em [`Overlays.tsx`](../apps/web/src/design-system/components/primitives/Overlays.tsx).
- **Playbook (`/playbook`, `/playbook/[slug]`) — Acervo Editorial e Aula 2D em 12 Passos**:
  - Preservadas as contagens (`30` filosofias = `20` mundiais + `10` Brasileirão incluindo Grêmio 2017, `90` cenas, `360` passos, 100% 2D); redesenho completo em [`PlaybookCatalogView.tsx`](../apps/web/src/features/playbook/PlaybookCatalogView.tsx), [`PlaybookLessonView.tsx`](../apps/web/src/features/playbook/PlaybookLessonView.tsx), [`PlaybookBoard2D.tsx`](../apps/web/src/features/playbook/PlaybookBoard2D.tsx) (controles de transporte fora da caixa escura do gramado, mantendo apenas o campo em `data-ginga-media` e contraste AAA na pausa "O que você faria agora?") e [`PlaybookHistoricalMedia.tsx`](../apps/web/src/features/playbook/PlaybookHistoricalMedia.tsx) (placa tipográfica editorial para os 12 slugs pendentes).
  - Índice persistente `1970 — 2026` à esquerda no desktop e gaveta pesquisável com foco contido no celular (prancheta 2D exibida antes da foto/contexto colapsável no mobile e integralmente acima da dobra em `1440×900` e `390×844`). Corrigido snap-back de seleção após `?modelo=` na URL. Mantidas **18 fotos verificadas** e **12 slugs pendentes** documentados (`brasil-1970`, `brasil-1982`, `argentina-1986`, `milan-sacchi`, `ajax-1995`, `leverkusen-2024`, `flamengo-1982`, `cruzeiro-2003`, `palmeiras-1973`, `sao-paulo-2007`, `santos-2002`, `botafogo-2024`).
- **Vision (`/vision`) — Editor Unificado nos Três Modos e Creative Engineering Nível 3**:
  - Redesenho editorial completo de [`VisionWorkspace.tsx`](../apps/web/src/features/vision/VisionWorkspace.tsx), [`VideoAnnotationCanvas.tsx`](../apps/web/src/features/vision/VideoAnnotationCanvas.tsx), [`VisionAssistancePanel.tsx`](../apps/web/src/features/vision/VisionAssistancePanel.tsx), [`VisionCalibrationStep.tsx`](../apps/web/src/features/vision/VisionCalibrationStep.tsx), [`VisionField3DWorkspace.tsx`](../apps/web/src/features/vision/VisionField3DWorkspace.tsx), [`VisionSimulationWorkspace.tsx`](../apps/web/src/features/vision/VisionSimulationWorkspace.tsx), [`VisionField2DFallback.tsx`](../apps/web/src/features/vision/VisionField2DFallback.tsx) e [`VisionFieldTransitionOverlay.tsx`](../apps/web/src/features/vision/VisionFieldTransitionOverlay.tsx).
  - Modo 01 Vídeo com abas sublinhadas (`01 Vídeo | 02 Campo 3D | 03 Simulação`), barra de ferramentas enxuta em linha única com menu `Mais +` (`role="menuitemradio"`), vídeo dominante `object-contain`, linha do tempo acoplada, sidebar em filete (`Momentos | Assistência IA`) e no celular `order` responsivo sem duplicação de DOM + `BottomSheet` para edição de nota.
  - Modo 02 Campo 3D e Modo 03 Simulação preservando shader procedural original de gramado FIFA (`105×68 m`), transição guiada Vídeo → Campo 3D (`210 ms` / `540 ms`, `soft-cut` honesto), câmeras pelo caminho curto, DPR adaptativo (`1,5 → 1`), `frameloop="demand"`, fallback 2D sem WebGL e integridade total (10 regras invioláveis).
- **Validação, benchmarks reais (Apple M1 8 GiB, Chrome 159 CDP sobre `next start`) e comparativo visual**:
  - `npm run typecheck` (0 erros), `npm run lint` (0 erros/warnings), **15/15 suítes Vitest (73/73 testes)** incluindo [`phase7-cover-and-integration.test.tsx`](../apps/web/tests/phase7-cover-and-integration.test.tsx), [`phase71-theme.test.tsx`](../apps/web/tests/phase71-theme.test.tsx) e [`phase7-unified-flows.test.tsx`](../apps/web/tests/phase7-unified-flows.test.tsx), **10/10 `pytest` Fase 0** e `npm run build` (**38/38** páginas; First Load JS: `/` `196 kB`, `/competicoes` `300 kB`, `/playbook` `298 kB`, `/playbook/[slug]` `296 kB`, `/vision` `332 kB`).
  - Comparativo visual gerado e inspecionado em `data/outputs/ginga7/comparativo.html` (**30/30 capturas** Antes × Claro × Escuro em `1440×900` e `390×844`) + sequências de 5 quadros ida/volta em `data/outputs/ginga7/sequencias/`.
  - [`verify_phase71.mjs`](../apps/web/scripts/verify_phase71.mjs): **24/24 capturas** Claro/Escuro em `1440×900`, `390×844` e `320×568` (`widthDelta: 0`, `reachable: true`, `collision: false`, `errors: []`).
  - [`verify_phase7.mjs`](../apps/web/scripts/verify_phase7.mjs) (`data/outputs/phase7_verify/report.json`): `0 B` de Three.js nas 4 rotas, `0 px` de overflow nas 9 larguras (`320–1920 px`) + zoom `200%`, `0 B` de arte desktop na Home mobile (`home_1440`: `1052,6 KB` sem cache / `12,6 KB` com cache, `LCP 488 ms`, `CLS 0,001`; `home_390`: `984,8 KB` / `12,6 KB`, `LCP 60 ms`, `CLS 0`), janela contínua `10 s` a 60 Hz com **mediana `16,7 ms`**, **`p95 = 16,7 ms`** e **`0%` acima de `33 ms`**, Competições `yShiftPx: 0` (`3:0 → 2:0`) + retomada direta pela Home, Playbook troca rápida + `4→5` e `8→9`, `consoleErrors: []`, `externalRequests: []`.
  - [`verify_phase6_vision.mjs`](../apps/web/scripts/verify_phase6_vision.mjs) (`data/outputs/phase6_vision_verify/report.json`): `threeBytes: 0` no Modo Vídeo, `field3dViewMode: "webgl-3d"`, `fallback2dNoWebGLOk: true`, `maxCanvasCountAcrossSwitches: 1` em 12 trocas, `returnedToVideoIntact: true`, `consoleErrors: []`, `externalRequests: []`.
  - Ensaio reproduzível completo (`data/outputs/ginga7/auditoria-runtime.json`): `10` cliques rápidos em `21 ms` → `9` em Competições (`buttonShiftedOn9To10: false`), calibração completa `4` ajuste + `3` controle no clipe `teste-local.mp4` (`statusAt2Refs: true`, `statusFullCalib: true`), Playbook integralmente acima da dobra em `1440×900` (`boardBottom: 781`, `ctaBottom: 724`, `playBottom: 860`) e `reducedMotionCheck.playbookStepMode: true`.
  - **Auditoria independente SENTINEL 2.0**: **APROVADO (`READY`)** após correção do bloqueio `[B-01]` e dos 6 avisos `[A-01..A-06]` (preservados e revalidados na entrega unificada).

---

## Fase 8 — Auditoria Geral, Documentação de Entrega e Prontidão para Deploy (Concluída · Aguardando Autorização de Deploy)

### Entregas Verificadas
- **Segurança, privacidade e higiene de repositório**:
  - `git ls-files` sem `.env`, credenciais, pesos de modelos ou vídeos rastreados; `poweredByHeader: false` ativo em [`next.config.ts`](../apps/web/next.config.ts); arquitetura 100% local-first (sem envio automático de vídeo ou dados a terceiros).
- **Testes finais e build de produção**:
  - `npm run typecheck`: `0` erros (`@ginga/contracts`, `@ginga/domain`, `@ginga/web`).
  - `npm run lint`: `0` erros, `0` warnings.
  - `npm test`: **15/15 arquivos, 73/73 testes Vitest aprovados**.
  - `npm run test:phase0`: **10/10 `pytest` aprovados**.
  - `npm run build`: **38/38 páginas estáticas** geradas com sucesso.
- **Auditoria Lighthouse (`next start`, `data/outputs/phase8_lighthouse/summary.json`)**:
  - `/` (`home`): Performance **94** · Acessibilidade **100** · Boas Práticas **100** · SEO **100** · CLS `0,0018` · TBT `69 ms`.
  - `/competicoes`: Performance **83** · Acessibilidade **100** · Boas Práticas **100** · SEO **100** · CLS `0,0032` · TBT `84 ms`.
  - `/vision`: Performance **82** · Acessibilidade **100** · Boas Práticas **100** · SEO **100** · CLS `0,0049` · TBT `61 ms`.
  - `/playbook`: Performance **86** · Acessibilidade **100** · Boas Práticas **100** · SEO **100** · CLS `0` · TBT `36 ms`.
  - `/playbook/holanda-1974`: Performance **81** · Acessibilidade **100** · Boas Práticas **100** · SEO **100** · CLS `0,0004` · TBT `15 ms`.
- **Deploy controlado**: mantido em espera, sujeito à autorização explícita do autor.
