# Design Blueprint — GINGA (Fonte de Verdade Visual)

> *"Da várzea à prancheta: inteligência para quem vive o jogo."*

## 1. Direção de Arte: *Deep Carbon & Telemetry Blue*

O GINGA adota uma linguagem visual autoral, esportiva, editorial e tecnológica, situada no encontro entre:
- **Precisão de telemetria esportiva profissional** (alinhamento geométrico, numerais tabulares, marcadores claros sobre gramado escuro de alto contraste).
- **Simplicidade e disciplina de superfície da Apple e do Linear** (espaço negativo generoso, contraste nítido, ausência de ruído visual e de vidro indiscriminado).
- **Ritmo e movimento do futebol brasileiro** (linhas de campo proporcionais, trajetórias fluidas e resposta tátil imediata).

### O que o GINGA explicitamente rejeita
- Aparência de casa de apostas (*odds*, cartões gritantes, banners promocionais).
- Estética de *fantasy game* ou portal de notícias esportivas poluído.
- Dashboards administrativos genéricos de template SaaS ou excesso gamer neon.

---

## 2. Logotipo Oficial: `03 — Tactical Field`

- **Símbolo aprovado**: preservado fielmente a partir do conceito visual fornecido pelo autor (`03 — Tactical Field`) e vetorizado em SVG em [`GingaLogo.tsx`](../apps/web/src/design-system/brand/GingaLogo.tsx):
  - Moldura retangular de campo com cantos arredondados no azul de foco do tema.
  - Linha central vertical e círculo central vazado.
  - Dois nós circulares sólidos em diagonal (superior esquerdo e inferior direito) conectados por linha tracejada atravessando o centro — simbolizando leitura espacial, passe e decisão tática.
- **Assinatura tipográfica**: wordmark `GINGA` em **Satoshi Bold** (`letter-spacing: 0.10em`, caixa alta, `--color-text-primary`).
- **Variantes permitidas**: assinatura completa (`GingaLogo`), símbolo isolado (`GingaMark`), e versão monocromática clara para fundos escuros editoriais.

---

## 3. Paleta Oficial e Uso Controlado

A capa, a navegação, as ferramentas e os diálogos usam um único tema. A primeira visita abre no claro. O botão “Modo escuro” salva apenas a escolha em `ginga.theme.v1`. A preferência de movimento é independente. Sem armazenamento, a escolha dura até a recarga.

| Uso | Claro | Escuro |
| --- | --- | --- |
| Fundo | #F4F1E8 | #10110F |
| Superfície | #FCFAF3 | #191B18 |
| Tinta | #121412 | #F4F1E8 |
| Ação com texto branco | #124CF0 | #2155E8 |
| Texto de ação | #0C3DC3 | #A1BDFF |

O tema altera a interface. Mantenha vídeo, identificação das equipes, anotações, gramado, indicadores de integridade e iluminação fora de filtros globais. A prancha de estudo e as legendas sobre mídia escura mantêm contraste próprio com `data-ginga-media`. Cores de estado acompanham texto e símbolos.

---

## 4. Curadoria de Princípios de Design e Interação

Extraídos das referências oficiais (Apple, Linear, Mobbin, Cosmos, Awwwards, 60fps.design, Transitions.dev) sem copiar templates prontos:
1. **Hierarquia por peso, contraste e espaço** (Linear / Apple): bordas de 1 px em opacidade controlada substituem sombras exageradas; cada tela tem um ponto focal inequívoco.
2. **Alvos de toque generosos no mobile** (Mobbin): controles de ação primária com mínimo de `44–48 px` de altura e `BottomSheet` com *safe area* para uso com uma mão no GINGA Competições.
3. **Transições com propósito e assimetria** (Transitions.dev / 60fps.design): abertura suave (`cubic-bezier(0.16, 1, 0.3, 1)`), fechamento mais rápido, *sliding active pill* em controles segmentados/abas e `tabular-nums` para evitar saltos horizontais em cronômetros e placares.
4. **Honestidade de estado**: ausência de calibração, dados estimados e hipóteses simuladas nunca se disfarçam de dados observados.

---

## 5. Creative Engineering Nível 3 (Fases 6–7)

- **Zero WebGL no boot global**: `apps/web` não carrega Three.js/R3F na Home, Competições, Playbook ou Modo 01 Vídeo do Vision (`0 bytes` confirmados nos manifestos e em Chrome CDP).
- **Carregamento sob demanda no Vision**: `VisionFieldStage.tsx` carrega `VisionField3DScene.tsx` via `next/dynamic(..., { ssr: false })`, com shader procedural original de gramado em coordenadas FIFA (`105×68 m`), faixas de corte, fibra controlada via `fwidth`, linhas oficiais anti-aliased, luz principal + preenchimento frio, sombra de contato por marcador, `frameloop="demand"`, descarte explícito de recursos, suspensão fora de foco e adaptação de `dpr` (`1,5 → 1`) com histerese em Apple M1 8 GiB.
- **Fallback garantido**: toda a interface de vídeo, anotações 2D (`Pitch2D`), fallback tático 2D do Vision, Competições e Playbook permanece 100% utilizável mesmo com WebGL desligado.

---

## 6. Responsividade e Mobile-First (320 px – 1920 px)

- Larguras obrigatoriamente validadas: `320`, `360`, `390`, `430`, `768`, `1024`, `1280`, `1440` e `1920 px` (incluindo telas baixas `1366×768`, `1280×720`, `320×568` e zoom `200%`).
- Proibição de overflow horizontal acidental (`overflow-x: clip` + `min-w-0` em todos os containers flex/grid).
- Nenhuma ação essencial depende exclusivamente de `hover` (tooltips, menus e pôsteres respondem a toque, clique e foco de teclado).
- Composição adaptativa real: grids empilham de 1 coluna (mobile) para 2–3 colunas (tablet/desktop) e `Pitch2D` preserva proporção FIFA `105:68` em qualquer largura.

---

## 7. Identidade Editorial Unificada nas Quatro Rotas (Fase 7)

A linguagem editorial da capa fotográfica — papel quente (`#F4F1E8`) no modo claro padrão, carvão editorial (`#10110F`) no modo escuro opcional, tipografia **Barlow Condensed Bold** em títulos e numerais monumentais, **Bodoni Moda Italic** em destaques curtos e citações, **Inter** para leitura operacional e filetes de `1 px` no lugar de excesso de cartões — estende-se de ponta a ponta às telas de entrada e às telas internas dos três pilares. A área do abraço abaixo da dobra na Home preserva fundo escuro nos dois temas.

- **Competições (`/competicoes`)**: entrada com seleção de formato (`5+1` / `6+1`) sincronizada ao diagrama tático (oculto quando há sessão em andamento) e telas internas redesenhadas — criação/elenco, equipes sorteadas com empréstimos e rodízio, **Placar ao vivo** monumental (confronto 2/3 + fila/goleiros/empréstimos 1/3 no desktop; relógio, placar, botões `+ Gol`, `- Corrigir um gol`, `Pausar`/`Desfazer`/`Encerrar` e painel expansível acima da barra inferior no celular sem rolagem), entre jogos e resumo final.
- **Vision (`/vision`)**: entrada com o recorte do drible exclusivo de desktop e editor interno unificado nos três modos (`01 Vídeo`, `02 Campo 3D`, `03 Simulação`), com abas sublinhadas, barra de ferramentas enxuta em linha única (`Mais +` para ferramentas secundárias), vídeo dominante `object-contain`, linha do tempo acoplada com status explícito de quadro confirmado vs. tempo aproximado, coluna lateral de `Momentos` / `Assistência IA` separada por filete e controles mobile compactos com `BottomSheet` para edição de nota. Trocar de tema preserva vídeo, instante, anotações e revisão espacial.
- **Playbook (`/playbook` e `/playbook/[slug]`)**: acervo organizado em índice editorial `1970 — 2026` à esquerda (gaveta pesquisável no celular) e área de leitura à direita com foto histórica (18 verificadas + 12 pendentes em placa tipográfica editorial), prancheta 2D dominante fora de caixas escuras auxiliares (apenas o gramado `105×68 m` permanece em `data-ginga-media`) e aula em 12 passos com faixa de 3 capítulos sublinhada e lista de passos em filete.
- **Identidade e barra inferior preservadas**: navegação única na capa com [`GingaMark`](../apps/web/src/design-system/brand/GingaLogo.tsx) (`03 — Tactical Field`), barra inferior mobile plana com indicador superior azul de `2,5 px`, e perfil leve no celular (`0 bytes` de arte exclusiva do desktop em `320–430 px` e `pointer: coarse`). Procedência e isolamento de assets em [`docs/ASSETS.md`](./ASSETS.md).
