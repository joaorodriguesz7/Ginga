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
