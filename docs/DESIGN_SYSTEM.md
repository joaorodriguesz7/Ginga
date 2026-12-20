# Design System — GINGA (Fase 1)

Implementação viva em [`apps/web/src/design-system/`](../apps/web/src/design-system/) e verificável em desenvolvimento na rota interna `/dev/design-system` (**GINGA Design Lab**, bloqueada em produção).

---

## 1. Arquitetura de Tokens

Todos os tokens semânticos são centralizados em [`tokens.css`](../apps/web/src/design-system/tokens.css) (CSS Custom Properties) e espelhados em [`tokens.ts`](../apps/web/src/design-system/tokens.ts):

- **Cores**: fundos (`--color-bg-*`), primário com escala hover/active/pressed/soft (`--color-primary*`), acento seletivo (`--color-accent*`), estados semânticos (`success`, `warning`, `error`), bordas/eixos (`#64748B` controlado), textos WCAG AA+ e tokens táticos do gramado/equipes.
- **Tipografia**:
  - Display/Títulos: **Satoshi** (servida via CDN oficial Fontshare conforme ITF Free Font License, com fallback geométrico para `Inter`).
  - Interface/Leitura: **Inter** (auto-hospedada via `next/font/google`).
  - Dados/Cronômetros/Métricas: **JetBrains Mono** (`next/font/google`) + `.tabular-nums`.
- **Espaçamento**: escala base 4 px (`--space-1` = 4 px até `--space-16` = 64 px).
- **Geometria e Profundidade**: raios (`xs` 4 px a `xl` 20 px), sombras (`sm`, `md`, `lg`, `focus`), blur (`8px`, `16px`), opacidades, `z-index` semânticos, containers (`640`–`1360 px`), breakpoints (`320`–`1920 px`) e *safe areas* (`env(safe-area-inset-*)`).

---

## 2. Catálogo de Componentes Fundamentais (24 Primitivos)

| Categoria | Componentes Implementados | Garantias de Engenharia |
| :--- | :--- | :--- |
| **Ações** | `Button`, `IconButton` | Variantes `primary/secondary/subtle/ghost/danger`, estado `loading` (`aria-busy`), foco visível, toque ≥ 44 px no mobile. |
| **Formulários** | `Input`, `SearchInput`, `Select` | Associação explícita `label`/`aria-describedby`/`aria-invalid`, botão limpar acessível, suporte a teclado virtual. |
| **Seleção e Navegação** | `Checkbox`, `Switch`, `SegmentedControl`, `Tabs` | Semântica ARIA (`role="switch"`, `radiogroup`, `tablist`/`tabpanel`), indicador deslizante (`layoutId`), navegação por teclado. |
| **Superfícies e Estrutura** | `Surface`, `Divider`, `Avatar`, `NumberDisplay` | Elevações `base/surface/elevated`, `tabular-nums` com transição suave de dígitos. |
| **Feedback e Estados** | `Badge`, `Tooltip`, `Progress`, `Skeleton`, `EmptyState`, `ErrorState`, `LoadingState` | `role="status"` / `role="alert"` / `role="progressbar"` / `role="tooltip"` com suporte a foco além de hover. |
| **Overlays** | `Dialog`, `BottomSheet`, `DropdownMenu`, `Toast` (`ToastProvider`/`useToast`) | Fechamento por `Escape` e clique externo, `aria-modal`, *safe area* inferior no `BottomSheet`. |

---

## 3. Catálogo de Componentes Esportivos Iniciais (10 Componentes)

| Componente | Responsabilidade |
| :--- | :--- |
| `Pitch2D` | Campo 2D SVG proporcional FIFA (`105 × 68 m`), sistema de coordenadas normalizado (`pitchMetersToPercent`), grade tática opcional, zonas e vetores de passe/infiltração. |
| `TacticalMarker` | Marcador posicional em metros sobre o `Pitch2D` com física de mola suave, suporte a estado `selected`, `isSimulation` e `isGhostOrigin`. |
| `PlayerAvatar` | Identidade compacta do atleta com camisa/iniciais, cor da equipe e função tática. |
| `TeamIndicator` | Identificador cromático e nominal da equipe com contagem opcional de atletas. |
| `ScoreDisplay` | Placar esportivo simétrico com atualização animada de gols em `tabular-nums`. |
| `MatchTimer` | Cronômetro tabular com indicador de período e pulso discreto quando ativo. |
| `FormationBadge` | Selo técnico de estrutura tática (ex.: `4-3-3`, `3-2-5`) e fase do jogo. |
| `ConfidenceIndicator` | Barra e percentual tabular para confiança de detecção ou escala. |
| `ObservationStatus` | Selo obrigatório de procedência do Vision (`observed`, `estimated`, `manually_corrected`, `unavailable`). |
| `SimulationBadge` | Identificação visual inequívoca (`SIMULAÇÃO · HIPÓTESE`) em Cyan Telemetry para cenários hipotéticos. |
