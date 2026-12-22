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

- **GINGA Competições**: prioridade absoluta para **velocidade operacional** (feedback de 100 ms, confirmação instantânea de gol sem deslocar alvo sob o polegar, rolagem vertical mascarada apenas no dígito alterado em `NumberDisplay`, deslocamento curto por ID estável no sorteio/empréstimo/rodízio e `BottomSheet` com foco contido e retorno ao acionador).
- **GINGA Playbook**: movimento **didático e determinístico** com o relógio 2D único (`0.5x / 1x / 1.5x`), indicador deslizante na lista, troca sincronizada de foto e título (`key={photo.src}`, zero flash de foto anterior) e hierarquia progressiva sem atraso (`espaço útil → jogador → opção de passe`).
- **GINGA Vision**: precisão analítica no Modo 01 (avanço quadro a quadro sem interpolação falsa), transição guiada **Vídeo → Campo 3D** (pontos de apoio + linhas reprojetadas no retângulo útil real, dissolução em `210 ms`, acomodação de câmera em `540 ms`, corte suave honesto quando a geometria não sustenta correspondência e interrupção imediata) e câmeras 3D pelo caminho curto canceladas no primeiro gesto do usuário.

---

## 4. Calibração Editorial, Preferência Local e Orçamento (Fase 7)

| Camada / Gesto | Curva / Duração Calibrada | Comportamento e Interrupção |
| :--- | :--- | :--- |
| **Acomodação editorial (`--ease-cover-settle`)** | `cubic-bezier(0.19, 0.93, 0.24, 1)` | Troca de pôsteres (`560 ms` desktop / `240 ms` mobile), retorno de arraste (`220 ms`), FLIP `Galeria ↔ Índice` (`380 ms`), câmeras 3D (`480–540 ms`). |
| **Deslocamento / dissolução (`--ease-cover-shift`)** | `cubic-bezier(0.33, 0, 0.12, 1)` | Troca vertical de título (`160–240 ms`), rolagem vertical mascarada por dígito no placar monumental (`160 ms`), dissolução do quadro congelado Vídeo → Campo 3D (`210 ms`). |
| **Abertura da capa (desktop)** | `≤ 860 ms` (`1×/sessão`) | Links e `<h1>` presentes desde o 1º quadro; interrompida imediatamente no primeiro gesto; desativada em mobile, touch e movimento reduzido. |
| **Arraste horizontal na capa** | Limiar `8 px`, `touch-action: pan-y pinch-zoom` | 3 nós DOM estáveis, camadas isoladas (`--drag-x` sem `setState` por pixel), captura tardia, supressão apenas do clique residual e limpeza em `pointercancel`/`blur`/`resize`. |
| **Seção `#arquibancada` (desktop)** | `130 svh`, `--story-p` via `IntersectionObserver` + RAF único | Escala `0,75 → 1,21` + afastamento lateral até `±50%`, bidirecional e interrompida fora da viewport; estática no mobile (`0 B` de recortes laterais). |
| **Preferência de tema e movimento** | `ginga.theme.v1` + `prefers-reduced-motion` / `ginga.reduced-motion.v1` | Alternância Claro/Escuro independente do movimento e sem remontagem de estado em partidas, vídeos ou aulas. Movimento reduzido sincronizado em CSS (`[data-reduced-motion="true"]`), `<MotionConfig>`, Home, Competições, Playbook (modo passo a passo) e Vision 3D (transições instantâneas). |
| **Degradação adaptativa com histerese** | [`perfDegradation.ts`](../apps/web/src/lib/perfDegradation.ts) | Ativa apenas durante animações/transições (zero RAF ocioso). Em queda sustentada (`> 33 ms`), reduz movimento periférico na capa e derruba DPR 3D (`1,5 → 1`) + sombras de contato no Vision. |
