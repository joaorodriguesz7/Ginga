# Registro de Decisões Arquiteturais (ADRs) — GINGA

## ADR-01 — Reformulação do GINGA Vision para Análise Assistida por Momentos
- **Contexto**: na Fase 0, a calibração dinâmica por fluxo óptico alcançou 0,66 m em janelas de 2 s, mas acumulou 5,97 m–15,53 m em pans longos sem reancoragem em um MacBook Air Apple M1 (8 GiB RAM).
- **Decisão**: adotar três modos integrados — **Modo 01 (Vídeo)** com ferramentas manuais resilientes + detecção assistida opcional, **Modo 02 (Campo 3D)** com calibração assistida e validada por momento selecionado, e **Modo 03 (Simulação)** com estado independente e imutável.
- **Consequência**: elimina dependência frágil de calibração contínua automática de 90 minutos, aumenta a precisão métrica real e garante utilidade mesmo sem motor de IA ativo.

## ADR-02 — Preservação Integral da Fase 0 e Workspaces npm Enxutos
- **Contexto**: a Fase 0 já possui código Python validado (`poc/vision/`), visualizador PoC (`poc/viewer/`) e 10 testes aprovados em `pytest`.
- **Decisão**: manter `poc/` e `docs/fase-0/` intactos e estruturar a aplicação principal com **npm workspaces nativo** (`apps/web`, `packages/contracts`, `packages/domain`) sem adicionar Turborepo/Nx/Lerna.
- **Consequência**: zero regressão na Fase 0, baixo custo cognitivo e fronteira limpa entre domínio puro e interface Next.js.

## ADR-03 — Tipografia Oficial e Conformidade com a Licença ITF FFL da Fonte Satoshi
- **Contexto**: a fonte **Satoshi** (Indian Type Foundry / Fontshare) usa a **ITF Free Font License**, gratuita para uso pessoal e comercial, porém proíbe a redistribuição dos arquivos `.woff2` em repositórios públicos.
- **Decisão**: servir **Satoshi** via CDN oficial da Fontshare (`api.fontshare.com`) com `preconnect` e `display=swap` (fallback geométrico para `Inter`), enquanto **Inter** e **JetBrains Mono** (SIL OFL 1.1) são otimizadas via `next/font/google`.
- **Consequência**: 100% de conformidade jurídica em repositório público no GitHub sem comprometer a direção tipográfica oficial.

## ADR-04 — Isolamento Estrito de WebGL/Three.js e do Motor Python na Fase 1
- **Contexto**: carregar Three.js no bundle inicial penalizaria LCP e memória nas páginas convencionais e no mobile (especialmente Competições à beira do campo).
- **Decisão**: não instalar nem importar Three.js/R3F em `apps/web` na Fase 1; reservar o carregamento sob demanda (`dynamic import`, `ssr: false`) apenas para o Modo 02 do Vision nas Fases 6–7, e manter o motor Python isolado em `services/vision-engine/` comunicando via contratos versionados.
- **Consequência**: bundle inicial enxuto, inicialização instantânea local e zero quebra caso WebGL não esteja disponível.

## ADR-05 — Persistência PostgreSQL/Neon com Drizzle ORM Desacoplada e Opcional
- **Contexto**: o GINGA opera com orçamento recorrente R$ 0 e deve iniciar localmente sem credenciais externas.
- **Decisão**: declarar o esquema inicial em Drizzle ORM (`apps/web/src/lib/db/schema.ts`) e verificar `DATABASE_URL` de forma opcional (`getPersistenceAvailability()`), sem exigir conexão ativa durante desenvolvimento local nem armazenar vídeos em banco.
- **Consequência**: pronto para persistência Neon gratuita nas fases seguintes mantendo execução local zero-config.

## ADR-06 — Rota `/dev/design-system` Bloqueada em Produção
- **Contexto**: o GINGA Design Lab é uma ferramenta interna de validação visual do Design System durante o desenvolvimento.
- **Decisão**: bloquear explicitamente a rota com `middleware.ts` na borda (retornando `HTTP 404` real para `/dev/*` em `NODE_ENV === "production"`) em conjunto com `notFound()` na página e mantê-la fora da navegação pública.
- **Consequência**: validável em `next dev` e garantidamente inacessível (`HTTP 404` real, sem streaming 200) em builds de produção.

## ADR-07 — `TacticalHero` em SVG Leve + Perspectiva CSS (Sem WebGL no Boot) e Continuidade Local Opt-In
- **Contexto**: a página inicial precisava entregar presença esportiva imediata e animações táticas coordenadas sem penalizar o bundle inicial nem os 8 GiB de RAM do Apple M1.
- **Decisão**: construir `TacticalHero` em SVG leve com projeção 2.5D CSS, suspensão automática via `IntersectionObserver` + `visibilitychange`, pausa acessível e quadro estático em `prefers-reduced-motion`. Para continuidade entre sessões, usar `localStorage` validado via Zod (`src/lib/continuity.ts`), ocultando a seção quando vazia e bloqueando URLs `blob:`/`data:`.
- **Consequência**: `/` compila como rota estática enxuta (`11,3 kB`, zero Three.js), 0 erros de hidratação e nenhum dado fictício apresentado como histórico real.
