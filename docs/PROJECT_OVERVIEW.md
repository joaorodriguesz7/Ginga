# Visão Geral do Produto — GINGA

> *"Da várzea à prancheta: inteligência para quem vive o jogo."*

## 1. Identidade e Propósito

O **GINGA** é uma plataforma brasileira de tecnologia esportiva dedicada ao futebol, construída como projeto pessoal de portfólio de alto nível técnico e visual com **orçamento recorrente de R$ 0**.

Seu objetivo é atender com a mesma excelência e simplicidade tanto quem organiza uma pelada à beira do campo com o celular em uma das mãos quanto quem estuda profundamente tática, análise audiovisual e movimentações do futebol profissional.

- **Idioma da interface e documentação**: Português brasileiro (`pt-BR`).
- **Direção estética**: *Deep Carbon & Telemetry Blue* — linguagem autoral esportiva, editorial, precisa e moderna (sem aparência de casa de apostas, fantasy game, portal de notícias ou dashboard burocrático).

---

## 2. Os Três Pilares Independentes e Complementares

Os três módulos compartilham o Design System, os tokens visuais e utilitários transversais, mas **não dependem das implementações internas uns dos outros**.

### 2.1 GINGA Competições (Futebol Amador — Mobile-First)
Organização ultrarrápida de partidas amadoras à beira do campo, operável com uma mão e poucos toques:
- Criação rápida de peladas e cadastro simplificado de jogadores (sem burocracia nem cadastros excessivos).
- Sorteio instantâneo de equipes nos formatos `5+1` e `6+1`.
- Tratamento nativo de grupos irregulares (`15`, `16` e `17` jogadores), fila de reservas, rodízio justo, empréstimo temporário de jogadores de linha e empréstimo temporário de goleiros.
- Controle de placar com botões de toque amplos (≥ 44–48 px), registro simplificado de resultados, redistribuição de equipes e continuidade da sessão.

### 2.2 GINGA Playbook (Biblioteca Tática Exclusivamente 2D)
Ambiente didático de estudo tático dedicado exclusivamente a animações bidimensionais:
- Biblioteca de **20 filosofias históricas do futebol** (incluindo Barcelona de Pep Guardiola, Barcelona de Johan Cruyff e Real Madrid de Carlo Ancelotti; demais filosofias definidas na Fase 4).
- Prancheta tática 2D com animações reproduzíveis, pausáveis e com controle de velocidade para organização ofensiva, defensiva, transições, linhas de pressão, ocupação de espaços e superioridade numérica.
- **Restrição permanente**: o Playbook é exclusivamente 2D e não contém visualizações tridimensionais.

### 2.3 GINGA Vision (Central Interativa de Análise Tática Profissional — Escopo Reformulado)
Evoluído a partir das evidências da Fase 0 (`CONDITIONAL GO`), o Vision substitui a reconstrução 3D automática contínua por uma **abordagem assistida em três modos integrados**, mais precisa, controlável e honesta:
- **Modo 01 — Vídeo**: análise local sobre clipes profissionais (30–60 s) com reprodução quadro a quadro, câmera lenta, congelamento, ferramentas manuais completas (destaque luminoso, círculos, setas, linhas de passe, polígonos de compactação, espaços, rastros, escurecimento seletivo e anotações) e detecção/classificação assistidas opcionais. As ferramentas manuais funcionam mesmo sem o motor de IA.
- **Modo 02 — Campo 3D**: reconstrução tática assistida de **momentos específicos** selecionados pelo usuário, com confirmação humana de referências do gramado, validação independente de calibração por momento e exploração orbital/cinematográfica sobre o plano do campo (sem prometer reconstrução volumétrica fotorrealista).
- **Modo 03 — Simulação**: criação de hipóteses táticas derivadas de momentos analisados (movimentação manual, trajetórias, passes, reorganização defensiva e comparações original vs alternativa), sempre identificadas como simulação e **sem jamais alterar os dados originais** ou inventar probabilidades de gol.
- **Restrição permanente**: gravações de futebol amador estão fora do escopo do GINGA Vision.

---

## 3. Restrições Permanentes do Projeto

1. **Orçamento recorrente R$ 0**: nenhuma dependência obrigatória de API paga ou GPU em nuvem paga.
2. **Privacidade e vídeos locais**: vídeos do usuário permanecem locais por padrão e nunca são enviados automaticamente a servidores externos ou armazenados em bancos de dados.
3. **Integridade observacional**: nenhuma posição fora do enquadramento é inventada; toda incerteza espacial adota comportamento *fail-closed*; simulações nunca alteram observações reais.
4. **Hardware de referência**: todas as decisões consideram a execução local em Apple M1 com **8 GiB de RAM unificada**.
