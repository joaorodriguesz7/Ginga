# Procedência e Licenciamento de Assets — GINGA

Este documento registra a origem, o licenciamento e as fronteiras de uso de cada asset distribuído em [`apps/web/public/`](../apps/web/public/).

---

## 1. Capa Fotográfica da Página Inicial (`apps/web/public/images/cover/`)

| Arquivo | Dimensões (px) | Destino Exclusivo | Origem e Natureza |
| :--- | :--- | :--- | :--- |
| `competicoes-{224,448,588}.webp` | `224×336`, `448×672`, `588×882` (2:3) | Capa `/` — Capítulo `01 · Competições` | Cena ilustrativa gerada por IA para a direção editorial da Home (camisa 10 amarela com bola debaixo do braço). |
| `vision-{224,448,588}.webp` | `224×336`, `448×672`, `588×882` (2:3) | Capa `/` — Capítulo `02 · Vision` | Cena ilustrativa gerada por IA para a direção editorial da Home (drible sobre campo de terra vermelha). |
| `playbook-{224,448,588}.webp` | `224×336`, `448×672`, `588×882` (2:3) | Capa `/` — Capítulo `03 · Playbook` | Cena ilustrativa gerada por IA para a direção editorial da Home (duelo visto do alto em quadra azul). |
| `abraco-{640,1024,1536}.webp` | `640×427`, `1024×683`, `1536×1024` (3:2) | Capa `/` — Seção `#arquibancada` | Cena ilustrativa gerada por IA para a transição editorial da Home (abraço coletivo ao fim da tarde). |

### Regra de Isolamento Obrigatório
- As quatro imagens da capa são **estritamente ilustrativas** e **não identificam nenhuma partida, clube ou atleta real**.
- **É proibido** reutilizá-las como documento histórico do **GINGA Playbook** (que mantém seu próprio acervo verificado em [`playbook-photos.json`](../packages/domain/src/playbook/data/playbook-photos.json)) ou como evidência/observação do **GINGA Vision**.
- Estudos estáticos de referência (`GINGA-Capa-v2.png`, `Capa-390.png`), prévia HTML autocontida (`GINGA-Inicio-v2.html`), prompts e arquivos ZIP do kit **não são publicados** em `apps/web/public/`.

---

## 2. Vetores Editoriais Exclusivos da Capa (`/`)

- **Letreiro editorial `GINGA`** (derivado de `capa/ginga.svg`): componente SVG nativo usado exclusivamente como assinatura tipográfica de abertura da rota `/`.
- **Selo circular `FUTEBOL BRASILEIRO ✦ GINGA ✦`** (derivado de `capa/selo.svg`): detalhe decorativo exibido apenas no perfil desktop da galeria da capa (`aria-hidden="true"`, IDs SVG únicos via `useId()`).
- **Símbolo oficial de navegação**: permanece [`GingaMark`](../apps/web/src/design-system/brand/GingaLogo.tsx) (`03 — Tactical Field`) em toda a plataforma.

---

## 3. Fontes Locais da Capa (`apps/web/public/fonts/cover/`)

| Família | Peso / Estilo | Arquivo | Licença | Escopo |
| :--- | :--- | :--- | :--- | :--- |
| **Barlow Condensed** | Bold (`700`) | `BarlowCondensed-Bold.woff` | SIL Open Font License 1.1 (`BarlowCondensed-OFL.txt`) | Títulos dos módulos na capa `/` (Galeria e Índice). |
| **Bodoni Moda** | Italic (`400–700`) | `BodoniModa-Italic.woff` | SIL Open Font License 1.1 (`BodoniModa-OFL.txt`) | Slogan *"Da várzea à prancheta."* e chamada editorial *"Inteligência para quem vive o jogo."* na capa `/`. |

- **Inter** e **JetBrains Mono** continuam auto-hospedadas via `next/font/google` em [`layout.tsx`](../apps/web/src/app/layout.tsx).
- **Satoshi** permanece nos ambientes de trabalho (`Competições`, `Playbook`, `Vision`) conforme [`docs/DESIGN_SYSTEM.md`](./DESIGN_SYSTEM.md).

---

## 4. Acervo Histórico do Playbook (`apps/web/public/images/playbook/`)

Mantido integralmente isolado da capa e governado pelo manifesto auditado [`packages/domain/src/playbook/data/playbook-photos.json`](../packages/domain/src/playbook/data/playbook-photos.json), com autoria, licença aberta verificada, URL de origem e crédito explícito em cada item aprovado. Slugs sem confirmação de licença permanecem no tratamento tipográfico de ano, sem hotlinks nem substituições indevidas.
