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
  - Moldura retangular de campo com cantos arredondados em **Telemetry Blue** (`#2F6BFF`).
  - Linha central vertical e círculo central vazado.
  - Dois nós circulares sólidos em diagonal (superior esquerdo e inferior direito) conectados por linha tracejada atravessando o centro — simbolizando leitura espacial, passe e decisão tática.
- **Assinatura tipográfica**: wordmark `GINGA` em **Satoshi Bold** (`letter-spacing: 0.10em`, caixa alta, `#F1F5F9`).
- **Variantes permitidas**: assinatura completa (`GingaLogo`), símbolo isolado (`GingaMark`), e versão monocromática clara para fundos escuros editoriais.

---

## 3. Paleta Oficial e Uso Controlado

| Papel | Cor Base | Token | Regra de Uso |
| :--- | :---: | :--- | :--- |
| **Background principal** | `#0B0E14` | `--color-bg-canvas` | Fundo global; base de contraste de toda a plataforma. |
| **Superfície primária** | `#131822` | `--color-bg-surface` | Cards, painéis e barras; nunca aplicar vidro sobre tudo. |
| **Superfície elevada** | `#19202D` | `--color-bg-surface-elevated` | Popovers, menus, modais e itens ativos. |
| **Primário — Telemetry Blue** | `#2F6BFF` | `--color-primary` | Ação principal, foco visível, símbolo e estados ativos. |
| **Acento — Cyan Telemetry** | `#00D1FF` | `--color-accent` | **Uso estritamente seletivo**: hipóteses simuladas (`SimulationBadge`), vetores táticos e corredores destacados. |
| **Linhas e eixos** | `#64748B` | `--color-axis-line` | Bordas sutis (`20%`–`32%` opacidade), divisores e grades técnicas. |
| **Sucesso / Observado** | `#10B981` | `--color-success` | Calibração `valid`, procedência `observed`, confirmações. |
| **Alerta / Estimado** | `#F59E0B` | `--color-warning` | Calibração `degraded`, procedência `estimated`, arbitragem. |
| **Erro / Indisponível** | `#EF4444` | `--color-error` | Falha *fail-closed* (`unavailable`), ações destrutivas, goleiro/contraste. |

---

## 4. Curadoria de Princípios de Design e Interação

Extraídos das referências oficiais (Apple, Linear, Mobbin, Cosmos, Awwwards, 60fps.design, Transitions.dev) sem copiar templates prontos:
1. **Hierarquia por peso, contraste e espaço** (Linear / Apple): bordas de 1 px em opacidade controlada substituem sombras exageradas; cada tela tem um ponto focal inequívoco.
2. **Alvos de toque generosos no mobile** (Mobbin): controles de ação primária com mínimo de `44–48 px` de altura e `BottomSheet` com *safe area* para uso com uma mão no GINGA Competições.
3. **Transições com propósito e assimetria** (Transitions.dev / 60fps.design): abertura suave (`cubic-bezier(0.16, 1, 0.3, 1)`), fechamento mais rápido, *sliding active pill* em controles segmentados/abas e `tabular-nums` para evitar saltos horizontais em cronômetros e placares.
4. **Honestidade de estado**: ausência de calibração, dados estimados e hipóteses simuladas nunca se disfarçam de dados observados.

---

## 5. Preparação para Creative Engineering Nível 3 (Fases 6–7)

A fundação da Fase 1 prepara o terreno sem penalizar o carregamento inicial:
- **Zero WebGL no boot global**: `apps/web` não carrega Three.js/R3F nesta fase.
- **Carregamento sob demanda futuro**: o Modo 02 do Vision carregará cena 3D com `dynamic(() => import(...), { ssr: false })`, descarte explícito de geometrias/texturas, suspensão fora de foco (`visibilitychange`) e controle adaptativo de `dpr` (`[1, 1.5]` em Apple M1 8 GiB / mobile).
- **Fallback garantido**: toda a interface de vídeo, anotações 2D (`Pitch2D`), Competições e Playbook permanece 100% utilizável mesmo se WebGL estiver indisponível.

---

## 6. Responsividade e Mobile-First (320 px – 1920 px)

- Larguras obrigatoriamente validadas: `320`, `360`, `390`, `430`, `768`, `1024`, `1280`, `1440` e `1920 px`.
- Proibição de overflow horizontal acidental (`overflow-x: clip` + `min-w-0` em todos os containers flex/grid).
- Nenhuma ação essencial depende exclusivamente de `hover` (tooltips e menus respondem a clique e foco de teclado).
- Composição adaptativa real: grids empilham de 1 coluna (mobile) para 2–3 colunas (tablet/desktop) e `Pitch2D` preserva proporção FIFA `105:68` em qualquer largura.
