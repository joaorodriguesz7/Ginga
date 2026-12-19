# AGENTS.md — GINGA

> *"Da várzea à prancheta: inteligência para quem vive o jogo."*

## 1. Visão Geral do Projeto

**GINGA** é uma plataforma brasileira de inteligência futebolística, pessoal, não comercial e com orçamento recorrente de **R$ 0**.

Seus três pilares de produto são:
- **GINGA Competições**: organização de futebol amador.
- **GINGA Vision**: análise computacional de partidas profissionais.
- **GINGA Playbook**: estudo de 20 filosofias históricas com animações exclusivamente 2D.

### Escopo Atual — Fase 0 (Validação Técnica)
Nesta fase, o trabalho é restrito **exclusivamente** à validação técnica do **GINGA Vision**, provando (ou refutando) de forma reproduzível a capacidade de transformar um trecho real de transmissão profissional de futebol em uma reconstrução tática 3D interativa sincronizada com o vídeo original, usando apenas bibliotecas open source, modelos gratuitos e processamento local.

## 2. Regras Invioláveis

1. **Orçamento zero**: não usar APIs pagas nem depender de GPU em nuvem paga.
2. **Sem treinamento massivo**: não treinar grandes modelos do zero; reutilizar modelos abertos pré-treinados e algoritmos geométricos/estatísticos verificáveis.
3. **Integridade absoluta de dados**:
   - Nunca inventar dados de rastreamento.
   - Nunca inventar posições de jogadores fora do enquadramento.
   - Nunca apresentar dados simulados ou interpolados artificialmente como observações reais.
   - Diferenciar explicitamente estados: `observed`, `estimated`, `manually_corrected` e `unavailable`.
   - Classificar métricas sem ground truth confiável como **não verificadas**.
4. **Escopo restrito na Fase 0**:
   - Não construir dashboard definitivo de produção.
   - Não implementar autenticação ou banco de dados de produção.
   - Não desenvolver GINGA Competições nem GINGA Playbook.
   - Não prometer reconstrução fotorrealista ou pose corporal 3D exata (trata-se de projeção tática sobre o plano do campo).
   - Gravações de futebol amador estão fora do escopo do GINGA Vision.
5. **Isolamento de PoC**: todo código experimental da Fase 0 permanece isolado em `poc/vision/` e `poc/viewer/`.
6. **Higiene de repositório**: nunca versionar vídeos pesados, pesos de modelos, credenciais ou arquivos pessoais.
7. **Idioma**:
   - Português brasileiro para documentação, relatórios, logs de progresso e mensagens de commit.
   - Inglês técnico para identificadores de código, contratos de schema e chaves de API quando apropriado.
8. **Licenciamento**: auditar separadamente licenças de código, pesos de modelos e datasets; evitar copyleft viral (ex.: AGPL-3.0) na stack principal.

## 3. Identidade Visual Preliminar (Spatial Hybrid)

Paleta **Deep Carbon & Telemetry Blue**:
- Background: `#0B0E14`
- Superfícies: `#131822`
- Acento: `#3B82F6`
- Bordas: `#64748B`
- Texto principal: `#E2E8F0`
- Texto secundário: `#94A3B8`

Tipografia: `Plus Jakarta Sans`, `DM Sans` e `IBM Plex Mono`.

Na Fase 0, aplicar os tokens oficiais com clareza técnica e foco em usabilidade/verificação, sem investir prematuramente em polimento cinematográfico (reservado à fase dedicada de experiência 3D Ultra Premium).

## 4. Estrutura do Repositório

- `docs/fase-0/`: pesquisa técnica, auditoria de dependências/licenças, arquitetura, contrato de dados, benchmarks e relatório final de viabilidade.
- `poc/vision/`: pipeline Python isolado de visão computacional (detecção, rastreamento, equipes, calibração espacial, exportação do contrato e benchmarks).
- `poc/viewer/`: visualizador tático 3D isolado em React + TypeScript + Three.js + React Three Fiber + Drei.
- `data/`: diretório local **ignorado pelo Git** para vídeos de entrada, pesos de modelos e artefatos gerados.
- `PROGRESS.md`: registro incremental por deltas de progresso verificado.

## 5. Convenção de Commits

Utilizar **Conventional Commits** com descrições em português brasileiro, realizando checkpoints ao final de cada etapa funcional e verificada:
- `chore: ...`
- `feat(vision): ...`
- `feat(viewer): ...`
- `test(vision): ...`
- `docs: ...`
