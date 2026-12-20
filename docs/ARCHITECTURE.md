# Arquitetura da Plataforma — GINGA (Fase 1+)

## 1. Visão Arquitetural

O GINGA adota uma arquitetura **modular orientada a domínios**, simples de manter e preparada para escalar da Fase 1 à Fase 8 sem complexidade prematura de microsserviços ou ferramentas pesadas de monorepo.

A estrutura usa **npm workspaces** nativo com separação estrita entre interface web, contratos tipados, regras de domínio puras, motor computacional Python local e experimentos históricos da Fase 0.

```mermaid
flowchart TB
    subgraph Web["apps/web (Next.js App Router + React 19 + TS Strict)"]
        AppRoutes["App Router (/, /competicoes, /vision, /playbook, /dev/design-system)"]
        Shell["src/components/shell (AppHeader, MobileBottomNav, RouteTransition, Continuity)"]
        DS["src/design-system (Tokens, Motion, Primitivos, Esportivos)"]
        Features["src/features (fronteiras isoladas por pilar)"]
        DB["src/lib/db (Drizzle ORM / Postgres opcional)"]
    end

    subgraph Packages["packages/ (TypeScript puro, zero framework UI)"]
        Contracts["@ginga/contracts (Zod + Schema v1.0.0 & v1.1.0)"]
        Domain["@ginga/domain (10 Políticas de Integridade & Simulação Imutável)"]
    end

    subgraph LocalEngine["Processamento Local Isolado"]
        VisionSvc["services/vision-engine (Fronteira Python futura — Fases 5–6)"]
        Phase0["poc/vision + poc/viewer (PoC Fase 0 preservada)"]
    end

    AppRoutes --> DS
    AppRoutes --> Features
    Features --> DS
    Features --> Domain
    Domain --> Contracts
    VisionSvc -. "Contratos JSON versionados (127.0.0.1)" .-> Contracts
```

---

## 2. Estrutura de Diretórios

```text
Ginga/
├── package.json                    # Workspaces npm e scripts unificados
├── .env.example                    # Variáveis mínimas (todas opcionais em dev)
├── apps/
│   └── web/                        # Aplicação web principal (Next.js App Router)
│       ├── src/app/                # Rotas públicas (/, /competicoes, /vision, /playbook), 404/error/loading, icon.svg, middleware.ts e /dev/design-system (dev)
│       ├── src/components/shell/   # Navegação global desktop/tablet/mobile, transição de rota e continuidade local
│       ├── src/design-system/      # Tokens, Motion System, Marca SVG, 24 primitivos + 10 esportivos
│       ├── src/features/           # Módulos por contexto (sem acoplamento cruzado entre pilares)
│       ├── src/lib/                # Utilitários transversais, validação de env e camada Drizzle opcional
│       └── tests/                  # Testes de componentes e integração UI
├── packages/
│   ├── contracts/                  # @ginga/contracts — Schemas Zod v1.0.0 (Fase 0) e v1.1.0 (Assistido/Simulação)
│   └── domain/                     # @ginga/domain — Regras puras do Vision e testes unitários
├── services/
│   └── vision-engine/              # Fronteira reservada do motor computacional Python local
├── poc/                            # Fase 0 integralmente preservada (poc/vision + poc/viewer)
└── docs/
    ├── fase-0/                     # Relatórios, benchmarks e schema histórico da Fase 0
    ├── PROJECT_OVERVIEW.md
    ├── ARCHITECTURE.md
    ├── VISION_ARCHITECTURE.md
    ├── DESIGN_BLUEPRINT.md
    ├── DESIGN_SYSTEM.md
    ├── MOTION_SYSTEM.md
    ├── ROADMAP.md
    ├── PROGRESS.md
    └── DECISIONS.md
```

---

## 3. Fronteiras e Regras de Acoplamento

1. **Domínio independente de frameworks**: `packages/contracts` e `packages/domain` não importam React, Next.js, Tailwind ou drivers de banco. Podem ser testados isoladamente em milissegundos e reutilizados em qualquer camada.
2. **Independência entre pilares**: futuras implementações em `features/competicoes`, `features/playbook` e `features/vision` não podem importar módulos internos umas das outras — apenas `@ginga/contracts`, `@ginga/domain` e `@/design-system`.
3. **Isolamento do motor Python**: nenhuma biblioteca de visão computacional Python entra em `apps/web`. A execução pesada permanece local (Apple Silicon MPS / ONNX), respeitando o teto de 8 GiB de RAM unificada, e nunca roda em funções serverless da Vercel.
4. **Isolamento de WebGL / Three.js**: na Fase 1, `apps/web` não instala nem carrega Three.js/R3F. Nas Fases 6–7, módulos tridimensionais serão carregados sob demanda (`next/dynamic` com `ssr: false`) apenas dentro do Modo 02 do Vision, mantendo fallback utilizável sem WebGL.
5. **Persistência desacoplada e opcional**: a camada Drizzle ORM (`apps/web/src/lib/db/`) define o esquema inicial compatível com PostgreSQL/Neon sem exigir `DATABASE_URL` para rodar localmente. Vídeos do usuário nunca são persistidos em banco.

---

## 4. Segurança, Privacidade e Performance desde a Fundação

- **Rota `/dev/design-system` bloqueada em produção**: verificação server-side explícita (`if (!isDesignLabEnabled()) notFound()`) e fora da navegação pública.
- **Cabeçalho `X-Powered-By` desabilitado** em `next.config.ts` (`poweredByHeader: false`).
- **Validação em runtime**: entradas de contrato e variáveis de ambiente são validadas com `zod`.
- **Política de mídia local**: vídeos profissionais analisados no Vision permanecem exclusivamente no dispositivo do usuário (File API / processamento local em loopback `127.0.0.1` em fases futuras).
- **Orçamento de performance**: fontes Inter e JetBrains Mono auto-hospedadas via `next/font/google`, Satoshi via Fontshare CDN com `display=swap`, zero runtime WebGL na inicialização global e componentes interativos isolados em Client Components enxutos.
