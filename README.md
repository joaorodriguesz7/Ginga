# GINGA

> *"Da várzea à prancheta: inteligência para quem vive o jogo."*

Plataforma brasileira de tecnologia esportiva dedicada ao futebol — pessoal, não comercial e desenvolvida com **orçamento recorrente de R$ 0**.

## Os Três Pilares

1. **GINGA Competições** — Organização rápida e mobile-first de peladas amadoras à beira do campo (`5+1`, `6+1`, grupos de 15/16/17 jogadores, reservas, empréstimos temporários, rodízio e placar).
2. **GINGA Playbook** — Biblioteca interativa de 20 filosofias históricas do futebol com prancheta e animações **exclusivamente 2D**.
3. **GINGA Vision** — Central interativa assistida de análise tática de partidas profissionais, em três modos integrados (**Vídeo**, **Campo 3D por momento** e **Simulação independente**).

## Estado Atual

- **Fase 0 — Concluída (`CONDITIONAL GO`)**: validação técnica de visão computacional local em Apple M1 8 GiB preservada em [`poc/`](poc/) e [`docs/fase-0/`](docs/fase-0/RELATORIO-DE-VIABILIDADE.md).
- **Fase 1 — Fundação Arquitetural, Identidade Visual e Design System**: estrutura modular Next.js App Router + `@ginga/contracts` + `@ginga/domain` (10 regras de integridade do Vision testadas), Design System *Deep Carbon & Telemetry Blue*, Motion System e **GINGA Design Lab**.

## Estrutura Principal

```text
Ginga/
├── apps/web/                 # Aplicação Next.js (App Router, TS Strict, Tailwind v4, Design System)
├── packages/contracts/       # Contratos versionados em runtime (Zod v1.0.0 e v1.1.0)
├── packages/domain/          # Domínio puro do Vision (políticas de integridade e simulação imutável)
├── services/vision-engine/   # Fronteira isolada para o motor Python local (Fases 5–6)
├── poc/                      # Prova de conceito da Fase 0 preservada (poc/vision + poc/viewer)
└── docs/                     # Documentação oficial de produto, arquitetura, design e decisões
```

## Execução Local (Zero Credenciais Externas)

Pré-requisitos: Node.js 20+ (validado em Node.js 26) e npm 10+. Nenhuma variável de ambiente externa é obrigatória para rodar localmente (consulte `.env.example`).

```bash
npm install
npm run dev
```

- Aplicação web: `http://localhost:3000`
- **GINGA Design Lab** (apenas em desenvolvimento; retorna 404 em produção): `http://localhost:3000/dev/design-system`

## Comandos de Validação

```bash
npm run typecheck    # TypeScript strict (contracts + domain + web)
npm run lint         # ESLint em apps/web
npm test             # Testes unitários (regras de integridade do Vision + UI)
npm run build        # Build de produção Next.js
npm run test:phase0  # Testes Python preservados da Fase 0 (pytest)
```

## Documentação

- [Visão Geral do Produto](docs/PROJECT_OVERVIEW.md) · [Roadmap](docs/ROADMAP.md) · [Decisões (ADRs)](docs/DECISIONS.md)
- [Arquitetura](docs/ARCHITECTURE.md) · [Arquitetura do Vision](docs/VISION_ARCHITECTURE.md)
- [Design Blueprint](docs/DESIGN_BLUEPRINT.md) · [Design System](docs/DESIGN_SYSTEM.md) · [Motion System](docs/MOTION_SYSTEM.md)
- [Progresso](docs/PROGRESS.md) · [Relatório da Fase 0](docs/fase-0/RELATORIO-DE-VIABILIDADE.md)
