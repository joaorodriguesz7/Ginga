# Motion System — GINGA (Linguagem de Movimento)

Centralizado em [`apps/web/src/design-system/motion.ts`](../apps/web/src/design-system/motion.ts) e nos tokens `--duration-*` / `--ease-*` de [`tokens.css`](../apps/web/src/design-system/tokens.css).

---

## 1. Escala de Durações e Curvas

| Camada | Faixa Alvo | Token / Preset | Curva | Aplicações |
| :--- | :---: | :--- | :--- | :--- |
| **Feedback imediato** | 80–120 ms | `--duration-instant` (`100 ms`) | `cubic-bezier(0.16, 1, 0.3, 1)` | Hover, press (`scale(0.98)`), foco, tooltip, botão de gol. |
| **Microinterações** | 120–220 ms | `--duration-micro` (`180 ms`) | `cubic-bezier(0.16, 1, 0.3, 1)` | `Switch`, `Checkbox`, sliding pill de `SegmentedControl`/`Tabs`, troca de dígito em `NumberDisplay`. |
| **Transições de componentes** | 200–350 ms | `--duration-component` (`260 ms`) | `cubic-bezier(0.22, 1, 0.36, 1)` | `Dialog`, `BottomSheet`, `DropdownMenu`, `Toast`, `Progress`. |
| **Transições de contexto** | 300–500 ms | `--duration-context` (`400 ms`) | `cubic-bezier(0.22, 1, 0.36, 1)` | Troca de modos do Vision (Vídeo ↔ Campo 3D ↔ Simulação) e transições de cena nas Fases 6–7. |
| **Movimentação tática** | Física amortecida | `tacticalSpring` (`stiffness: 320, damping: 30`) | Mola sem rebote excessivo | Deslocamento de `TacticalMarker` no `Pitch2D` (Playbook e Vision). |

---

## 2. Regras Invioláveis de Engenharia de Movimento

1. **GPU-first**: animar preferencialmente `transform` e `opacity` (evitar `transition: all` ou animações de layout pesadas em 60 FPS).
2. **Interrupção segura e zero bloqueio**: qualquer clique durante uma animação redireciona imediatamente o alvo sem travar controles (crítico em placares de pelada e timeline de vídeo).
3. **Sem atrasos artificiais**: nenhuma tela segura conteúdo pronto com *delays* decorativos.
4. **Acessibilidade (`prefers-reduced-motion`)**:
   - No CSS: `@media (prefers-reduced-motion: reduce)` colapsa durações para `1 ms` e desabilita `scroll-behavior: smooth`.
   - No React/Motion: `<MotionConfig reducedMotion="user">` envolve toda a árvore em [`providers.tsx`](../apps/web/src/app/providers.tsx).
5. **Consistência entre mouse, teclado e toque**: nenhum feedback de estado existe apenas no `:hover`.

---

## 3. Personalidade de Movimento por Pilar

- **GINGA Competições**: prioridade absoluta para **velocidade operacional** (feedback de 100 ms, confirmação instantânea de gol, `BottomSheet` ágil com uma mão).
- **GINGA Playbook**: movimento **didático e contínuo** (`tacticalSpring` com controle de velocidade `0.5x / 1x / 1.5x` para facilitar leitura espacial em 2D).
- **GINGA Vision**: precisão analítica no Modo 01 (avanço quadro a quadro sem interpolação falsa) e transições cinematográficas coordenadas nos Modos 02–03 (planejadas para Fases 6–7).
