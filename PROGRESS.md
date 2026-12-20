# PROGRESS.md — GINGA (Fase 0: Validação Técnica)

Registro incremental de progresso por deltas verificados.

---

## 2026-12-19 — Início da Fase 0 e Etapa 0.1 (Auditoria do Ambiente)

### Concluído
- **Etapa 0.1 — Auditoria do ambiente**:
  - Máquina: MacBook Air **Apple M1** (`arm64`), 8 núcleos de CPU, **8 GiB de RAM unificada**, ~112 GiB livres em disco.
  - SO: macOS 27.2.1 (Darwin 27.2.0).
  - Runtimes instalados: Python `3.11.18` (Homebrew) + ambiente isolado `poc/vision/.venv`, FFmpeg `9.1`, Node.js `v26.13.0`, npm `11.20.0`.
  - Backends validados: PyTorch `2.16.0` (MPS disponível em execução nativa; CPU fallback no sandbox), ONNX Runtime `1.32.0` (`CoreMLExecutionProvider`, `CPUExecutionProvider`), OpenCV `5.1.0`, Supervision `0.34.1`, RF-DETR `1.13.2`, Pydantic `2.14.4`.
- **Inspeção e normalização do vídeo real fornecido pelo usuário**:
  - Origem: `Gravação de Tela 2026-12-19 às 16.52.40.mov` (17,54 s, 2864×1596 VFR, transmissão Premiere/ge — Cruzeiro x Palmeiras, Brasileirão 2026).
  - Segmentação verificada por inspeção quadro a quadro (removendo 24 px inferiores do Dock do macOS e normalizando para 1920×1080 30 fps CFR H.264):
    - `clip01_cru_pal_play1.mp4`: 10,27 s contínuos sem cortes (308 frames, `1º 23:41`–`23:51`, pan do círculo central à grande área esquerda).
    - `clip02_cru_pal_play2.mp4`: 5,17 s contínuos sem cortes (155 frames, `1º 26:14`–`26:19`, segunda jogada do meio-campo à área esquerda).
    - `clip03_cru_pal_with_cut.mp4`: 15,67 s (470 frames) contendo o corte real entre as jogadas (`23:51` → `26:14`) para validar invalidação de calibração.
  - Observação de escopo: o arquivo original possui 17,54 s totais (abaixo dos 30 s contínuos desejados), com saída de tela cheia aos ~15,8 s; os clipes reais extraídos serão usados integralmente sem loops artificiais e a limitação temporal será explicitada no relatório.
- **Pesquisa, auditoria de licenças e base da PoC**:
  - Criados `.gitignore`, `AGENTS.md`, `README.md`, `PROGRESS.md`, `docs/fase-0/PESQUISA.md`, `docs/fase-0/AUDITORIA-DE-DEPENDENCIAS.md`, `poc/vision/requirements.txt`, `poc/vision/pyproject.toml`, `poc/vision/README.md` e `poc/vision/src/ginga_vision/env_audit.py`.

### Próximo passo
- Etapa 0.2 — Implementar módulo de detecção (`detection.py`) e executar comparativo real RF-DETR vs YOLOX ONNX em `clip01_cru_pal_play1.mp4`.

---

## 2026-12-19 — Conclusão das Etapas 0.2 a 0.8 (Validação Técnica da Fase 0)

### Concluído
- **Etapa 0.2 — Detecção real (RF-DETR vs YOLOX ONNX)**:
  - Comparados em processos isolados sobre os 308 frames de `clip01_cru_pal_play1.mp4`:
    - `RF-DETR Small` (`torch:mps`, Apache-2.0): **6,13 fps** (123,0 ms médios), 16,01 jogadores/frame no campo, **891,3 MiB RSS**.
    - `RF-DETR Nano` (`torch:mps`, Apache-2.0): **8,54 fps** (68,8 ms médios), 15,43 jogadores/frame, **859,7 MiB RSS**.
    - `YOLOX-S` (`onnxruntime:CPU`, Apache-2.0): 3,48 fps (232,3 ms médios), 15,15 jogadores/frame, 436,1 MiB RSS.
    - `YOLOX-M` (`onnxruntime:CPU`, Apache-2.0): 1,51 fps (605,7 ms médios), 15,57 jogadores/frame, 531,1 MiB RSS.
  - Selecionado `RF-DETR Small (torch:mps)` como detector primário da PoC e gerados vídeos anotados H.264 locais em `data/outputs/detection/`.
- **Etapa 0.3 — Rastreamento temporal e equipes**:
  - Integrado `roboflow/trackers 2.7.1` (`ByteTrackTracker`, Apache-2.0) com registro explícito de `missing_observations` e monitoramento de saltos.
  - Implementado `UniformTeamClassifier` em espaço CIELAB agregado por `track_id` com proteção k-NN anti-outlier (goleiro/árbitro), suporte a `unknown` e `manual_overrides` auditados (**98,21%** de acurácia na amostragem real).
- **Etapa 0.4 — Calibração espacial manual e dinâmica**:
  - Calibração manual de referência com pontos canônicos FIFA (105×68 m) atingindo **0,16–0,17 m** de erro mediano em 5 keyframes verificados visualmente.
  - Propagação dinâmica (`CLAHE + Lucas-Kanade bidirecional + USAC_MAGSAC`) alcançou **0,66 m mediano / 1,13 m p90** em janela curta de 2,0 s (60 frames out-of-sample), mas comprovou deriva crescente em pans longos sem reancoragem (**5,97 m** em 3,8 s; **15,53 m** em 7,0 s).
  - Detector de cortes de cena (grade 4×4 HSV + MAD) identificou o corte real em `clip03_cru_pal_with_cut.mp4` exatamente no **frame 311** (0 falsos positivos), invalidando a calibração em modo *fail-closed* (`unavailable`).
- **Etapa 0.5 — Contrato de dados versionado (`v1.0.0`)**:
  - Implementado `contracts.py` (Pydantic v2), exportado `docs/fase-0/schema-v1.0.0.json` e documentado em `docs/fase-0/CONTRATO-DE-DADOS.md`.
- **Etapa 0.6 — Visualizador tático 3D isolado (`poc/viewer`)**:
  - Construído com React + TypeScript + Three.js + React Three Fiber + Drei seguindo a paleta oficial Deep Carbon & Telemetry Blue.
  - Verificado em Chrome real com WebGL/Metal: **60,0 FPS constantes**, erro de sincronização médio de **9,9 ms** (máximo **13,2 ms**), zero erros de console e exibição fiel do estado `unavailable` após o corte no `clip03`.
- **Etapa 0.7 — Benchmarks e testes automatizados**:
  - 10 testes unitários e de regressão passando (`pytest`) + build TypeScript/Vite limpo.
  - Consolidado `docs/fase-0/BENCHMARKS.md` diferenciando métricas verificadas vs **não verificadas** (IDF1/HOTA denso em 30–60 s multi-partida).
- **Etapa 0.8 — Decisão técnica final**:
  - Emitido parecer fundamentado **`CONDITIONAL GO`** em `docs/fase-0/RELATORIO-DE-VIABILIDADE.md`, condicionando o avanço à reancoragem automática periódica da calibração espacial (a cada 1–2 s), validação em 30–60 s contínuos em 3–5 partidas distintas e verificação de IDF1/HOTA denso.

---

## 2026-12-20 — Fase 1: Fundação Arquitetural, Identidade Visual, Design System e Engenharia de Produto

### Concluído
- **Fundação modular (`npm workspaces`)**:
  - `apps/web/`: Next.js 15.5 (App Router), React 19, TypeScript strict (`noUncheckedIndexedAccess`), Tailwind CSS v4, Motion, Lucide React, Drizzle ORM opcional (sem credenciais externas em dev) e Vitest.
  - `packages/contracts/`: contratos Zod + TS preservando `v1.0.0` (Fase 0) e adicionando `v1.1.0` (calibração assistida por momento e simulação independente).
  - `packages/domain/`: domínio puro independente de framework com as 10 políticas obrigatórias de integridade do GINGA Vision + simulação imutável (12/12 testes Vitest aprovados).
  - `services/vision-engine/`: fronteira isolada do motor Python local; `poc/` e `docs/fase-0/` integralmente preservados (10/10 `pytest` aprovados).
- **Identidade visual, Design System & Motion System**:
  - Logotipo oficial `03 — Tactical Field` vetorizado fielmente (`GingaLogo.tsx`), paleta *Deep Carbon & Telemetry Blue* (contraste WCAG 2.2 AA verificado), tipografia Satoshi (Fontshare CDN + `@theme inline`) + Inter + JetBrains Mono (`next/font`).
  - Tokens semânticos centralizados (`tokens.css`/`tokens.ts`), `motion.ts` com `prefers-reduced-motion`, 24 componentes fundamentais (com focus trap, ARIA e navegação por setas) e 10 componentes esportivos iniciais (`Pitch2D` proporcional FIFA 105×68 m).
- **GINGA Design Lab (`/dev/design-system`)**:
  - Rota restrita a desenvolvimento (`GET /dev/design-system` validado como `HTTP 404` em `next start` de produção) contendo identidade, tokens, 24 primitivos, 10 esportivos e as 3 demonstrações interativas (Competições, Vision com domínio *fail-closed* e Playbook exclusivamente 2D).
- **Validação e Auditoria**:
  - `typecheck`, `lint`, `Vitest` (20/20), `pytest` Fase 0 (10/10), `next build`, auditoria responsiva CDP nas 9 larguras (`320`–`1920 px`, `maxOverflowPx: 0`, `consoleErrors: []`) e auditoria/reverificação `sentinel` (`READY` / `APROVADA`). Nota: subagente `aura` indisponível por timeout no executor (entregas assumidas pelo PRIME 2.0).
- **Documentação consolidada**:
  - Criados/atualizados `AGENTS.md`, `README.md`, `docs/PROJECT_OVERVIEW.md`, `docs/ARCHITECTURE.md`, `docs/VISION_ARCHITECTURE.md`, `docs/DESIGN_BLUEPRINT.md`, `docs/DESIGN_SYSTEM.md`, `docs/MOTION_SYSTEM.md`, `docs/ROADMAP.md`, `docs/DECISIONS.md` e `docs/PROGRESS.md`.

---

## 2026-12-20 — Fase 2: Interface Principal, Navegação, Experiência Global e Direção Artística

### Concluído
- **Shell global e rotas**: `AppHeader` (desktop/tablet), `MobileBottomNav` (mobile com 4 destinos e *safe areas*), `RouteTransition`, `Skip link`, favicon `icon.svg`, metadados Open Graph, `not-found.tsx`, `error.tsx`, `loading.tsx` e `middleware.ts` (`HTTP 404` real para `/dev/*` em produção).
- **Página inicial (`/`)**: hero editorial assimétrico com `TacticalHero` (SVG 2.5D leve, sequência tática ilustrativa em 6 tempos, pausa acessível e suspensão fora da tela), `PillarsShowcase` assimétrico (`7 + 5` + panorâmico `12`) e continuidade local segura (`src/lib/continuity.ts`, oculta quando vazia).
- **Páginas de entrada**: `/competicoes` (mobile-first, seletor `5+1`/`6+1` + reservas 15/16/17), `/vision` (3 modos oficiais com `@ginga/domain` em demonstração sintética *fail-closed*) e `/playbook` (prancheta exclusivamente 2D animada e controlável).
- **Validação**: `typecheck`, `lint`, **27/27 Vitest**, **10/10 `pytest` Fase 0**, `next build` (176–195 kB First Load JS, zero Three.js/Python) e auditoria visual CDP nas 4 rotas × 9 larguras (`maxOverflowGlobalPx: 0`, `consoleErrors: []`, `devLabStatus: 404`).

---

## 2026-12-20 — Fase 3: GINGA Competições — Pelada Rápida e Gerenciamento Inteligente

### Concluído
- **Domínio & Contratos**: `packages/contracts/src/competicoes.ts` + `packages/domain/src/competicoes/` (`teamGenerator`, `loanEngine`, `goalkeeperManager`, `rotationEngine`, `matchManager`, `assertSessionInvariants`), documentados em `docs/COMPETICOES_DOMAIN.md`.
- **Persistência**: `apps/web/src/lib/competicoes/sessionRepository.ts` (IndexedDB + fallback `localStorage`, validação Zod, `BroadcastChannel` anti-conflito entre abas e integração com continuidade na Home).
- **Interface mobile-first (`/competicoes`)**: `CompeticoesWorkspace`, `PeladaSetupView`, `TeamsLineupView`, `LiveMatchView`, `BetweenMatchesView`, `SessionSummaryView` — fluxo completo utilizável com uma mão, troca por 2 toques, empréstimos editáveis, desempate rápido e recuperação após reload.
- **Validação**: `typecheck`, `lint`, **37/37 Vitest** (incl. 360 partidas simuladas em 3 cenários de 120 jogos), **10/10 `pytest` Fase 0**, `next build` (`210 kB` First Load JS em `/competicoes`) e E2E mobile Chrome (`390×844`, `overflowPx: 0`, `recoveredAfterReload: true`, `consoleErrors: []`).

---

## 2026-12-20 — Fase 4: GINGA Playbook — 30 Modelos Históricos e Prancheta 2D

### Concluído
- **Catálogo canônico e contratos**: `GINGA-Playbook-30.json` (30 slugs únicos: 20 mundiais + 10 Brasileirão, 1970–2026) validado com Zod em `packages/contracts/src/playbook.ts`. Contagens vigentes atualizadas de 20 para 30 em `AGENTS.md`, `README.md`, `docs/PROJECT_OVERVIEW.md` e `docs/ROADMAP.md`.
- **Motor 2D e 30 cenas autorais**: `packages/domain/src/playbook/` (`engine.ts`, `sceneBuilder.ts`, `scenes-*.ts`) no plano `105×68 m` com 30 cenas únicas (incluindo 11×11 para `barcelona-guardiola`, `milan-sacchi`, `flamengo-2019` e recortes explícitos como `corinthians-2015`).
- **Rotas `/playbook` e `/playbook/[slug]`**: busca sem acentos, filtros por coleção/fase, preservação da busca ao voltar, prancheta exclusivamente 2D com relógio único `requestAnimationFrame` sem autoplay, pausa *"O que você faria agora?"* antes da 4ª etapa, risco/contramedida, fontes HTTPS recolhíveis e continuidade `ginga.playbook.progress.v1`.
- **Validação**: `typecheck`, `lint`, **44/44 Vitest**, `next build` (`38/38` estáticas; `/playbook` `229 kB`, `/playbook/[slug]` `232 kB`, zero 3D/Python) e auditoria Chrome CDP em `390`/`768`/`1440 px` (`invalidSlugStatus: 404`, `maxOverflowPx: 0`, `reducedMotionDetected: true`, `keyboardScrubOk: true`, `consoleErrors: []`).

---

## 2026-12-20 — Fase 4.1: GINGA Playbook Histórico (Índice+Detalhe, 12 Passos / 90 Cenas e Fotos Locais)

### Concluído
- **Dados e 90 cenas (360 passos)**: `GINGA-Playbook-Plus.json` acoplado por slug + 60 novas cenas autorais (`30 Preparação` + `30 Resposta`) preservando as 30 cenas originais (`Mecanismo`), com contato visual revisado das 60 novas cenas e contratos estritos em `packages/contracts/src/playbook.ts`.
- **UI e prancheta 2D**: composição persistente de índice (`01–30`) + painel de estudo em `/playbook` (prancheta + `Reproduzir` acima da dobra em `1440×900`, seletor mobile `Filosofias · 30` com foco/`Escape`/retorno), aula em 3 capítulos / 12 passos (`/playbook/[slug]`), migração `ginga.playbook.progress.v1 → v2` preservando `v1` e prancheta 2D azul-marinho com camadas `Linhas`/`Zonas`.
- **Fotografia histórica local**: **18 fotos** livres verificadas salvas localmente em WebP P&B (`840w`/`480w`, `playbook-photos.json`) e **12 pendentes** com fallback tipográfico do ano (zero hotlink, zero imagem pendente publicada).
- **Validação**: `typecheck`, `lint`, **44/44 Vitest**, `next build` (`38/38` estáticas) e Chrome CDP (`390`/`768`/`1440×900 px`: `aboveFoldOk: true`, `playBottom: 881`, `invalidSlugStatus: 404`, `layerToggleOk: true`, `photoFallbackOk: true`, `mobileDrawerFocusOk: true`, `reducedMotionDetected: true`, `maxOverflowPx: 0`, `consoleErrors: []`).

---

## 2026-12-20 — Fase 5: GINGA Vision — Modo 01 · Vídeo (Bloco A Offline + Bloco B Motor Local Opcional)

### Concluído
- **Contratos e Domínio (`v1.2.0`)**: `packages/contracts/src/vision-mode1.ts` (preservando `v1.0.0`/`v1.1.0`) e `packages/domain/src/vision/mode1.ts` + extensão de `resolveVisionEditorCapabilities`, garantindo separação estrita 2D vs. campo métrico (`position_pitch_m: null`, `position_source: "unavailable"`).
- **Bloco A (Editor manual offline em `/vision`)**: entrada direta local (`Abrir vídeo` + dropzone), validação de vídeo + impressão digital SHA-256, reprodução `0,25×`/`0,5×`/`1×`, passo `-1`/`+1`, congelamento, `requestVideoFrameCallback` + parser leve MP4 `stts`, overlay SVG isotrópico alinhado ao retângulo útil (10 ferramentas manuais + `select` + `Undo/Redo`), momentos salvos em IndexedDB sem bytes de vídeo e proteção contra reabertura de arquivo diferente.
- **Bloco B (Motor local opcional em `services/vision-engine/` + Revisão 2D)**: serviço loopback restrito (`127.0.0.1`, validação `Host`, allowlist exata de `Origin`, token efêmero `X-Ginga-Session-Token`, limites de mídia, limpeza em `finally`, 1 job ativo, cancelamento cooperativo), RF-DETR Small (MPS/CPU lazy), ByteTrack com `track_id=None` no quadro zero, CIELAB (`"Desconhecida"` quando ambíguo) e corte de câmera reiniciando rastros; painel `VisionAssistancePanel.tsx` opt-in com revisão humana e auditoria 2D preservando saída bruta.
- **Validação**: `typecheck`, `lint`, **53/53 Vitest**, **6/6 `pytest` `services/vision-engine`** (incluindo inferência real no M1 MPS com `rf-detr-small.pth` + `clip01` + corte real em `clip03`), **10/10 `pytest` Fase 0**, `next build` (`/vision` `298 kB` First Load JS, zero Three.js/Python) e Chrome CDP (`390`/`768`/`1440 px`: `overflowPx: 0`, `svgRatio: 1.778`, `rejectedWrongFile: true`, `restoredSameFile: true`, `detectedPlayers: 14` em `1313 ms` MPS, `externalRequests: []`, `consoleErrors: []`).

---

## 2026-12-20 — Fase 6: GINGA Vision — Modo 02 (Campo 3D) e Modo 03 (Simulação Independente)

### Concluído
- **Contratos `v1.3.0` e Domínio**: `packages/contracts/src/vision-phase6.ts`, `packages/domain/src/vision/homography.ts` (DLT normalizado + SVD Jacobi 9×9, separação `fit` vs controle independente `control`, critérios `valid`/`degraded`/`unavailable`, reprojeção de linhas 105×68 m) e `packages/domain/src/vision/phase6.ts` (escopo complementar com `frame_index: null` vs `0`, limites estritos, área sustentada, adaptadores v1.1.0 e relógio determinístico de simulação).
- **Persistência v2**: `visionRepository.ts` migrado de IndexedDB `v1 → v2` sem perda (`sessions` preservado + stores separados `spatial_revisions` e `simulations`, sem vídeo/frames/URLs/segredos).
- **Modo 02 (Campo 3D) e Modo 03 (Simulação)**: `VisionCalibrationStep.tsx`, `VisionField3DWorkspace.tsx`, `VisionFieldStage.tsx`, `VisionField3DScene.tsx` (Three.js + R3F v9 sob demanda com `next/dynamic`, `frameloop="demand"`, DPR `1–1,5`, descarte ao sair), `VisionField2DFallback.tsx` e `VisionSimulationWorkspace.tsx` integrados na fonte única de estado de `VisionWorkspace.tsx` com retorno intacto ao Modo Vídeo.
- **Validação**: `typecheck`, `lint` (0 warnings), **58/58 Vitest**, **10/10 `pytest` Fase 0**, **5/5 `pytest` `services/vision-engine`**, `next build` e Chrome CDP (`390`/`768`/`1440 px` sobre `clip01_cru_pal_play1.mp4`): `threeBytes: 0` no Modo Vídeo, `webgl-3d` real + `fallback2dNoWebGLOk: true`, `maxCanvasCountAcrossSwitches: 1`, `returnedToVideoIntact: true`, `overflowPx: 0`, `externalRequests: []`, `consoleErrors: []`.
