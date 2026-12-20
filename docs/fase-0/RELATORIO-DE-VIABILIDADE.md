# Relatório Final de Viabilidade Técnica — GINGA Vision (Fase 0)

**Data**: 19 de dezembro de 2026  
**Escopo avaliado**: Pilar **GINGA Vision** — reconstrução tática 3D sincronizada a partir de transmissões profissionais de futebol, executada 100% localmente, com bibliotecas open source permissivas e orçamento recorrente de **R$ 0**.  
**Hardware de referência**: MacBook Air Apple M1 (8 núcleos, GPU Metal/MPS, **8 GiB de RAM unificada**, macOS).

---

## 1. Parecer Técnico Final

> ## **DECISÃO: `CONDITIONAL GO`**
>
> A arquitetura open source local selecionada para o **GINGA Vision** é **tecnicamente viável dentro da restrição de orçamento R$ 0 e hardware de 8 GiB de RAM**, **desde que** sejam atendidas as condições técnicas e operacionais documentadas na Seção 4 antes de qualquer evolução para produção.

Este parecer **não** se baseia apenas na demonstração visual do campo 3D: ele decorre diretamente das medições quantitativas (incluindo falhas de deriva espacial out-of-sample e lacunas de *ground truth*) registradas em [`BENCHMARKS.md`](BENCHMARKS.md).

---

## 2. Evidências que Sustentam a Viabilidade

1. **Detecção robusta e acessível em Apple Silicon (Apache-2.0)**:
   - `RF-DETR Small` rodando localmente via PyTorch **MPS** atingiu **6,13 fps** (~123 ms/frame em 1080p), consumindo apenas **891 MiB de RAM** (11% do total da máquina), superando amplamente `YOLOX-S` (3,48 fps) e `YOLOX-M` (1,51 fps) em ONNX CPU.
   - Na amostragem manual real (57 jogadores/árbitros/goleiros em 4 keyframes de 2 lances distintos), alcançou **98,25% de recall** e **96,55% de precisão** (subindo para **100% de precisão** após o filtro espacial pelas quatro linhas do campo), acima das metas de 90%.
2. **Rastreamento temporal estável e separação de equipes sem Re-ID pesado**:
   - `trackers.ByteTrackTracker` (Apache-2.0) manteve identidades persistentes por mais de 5–9 segundos sem saltos espaciais impossíveis (`0` eventos de salto) e obteve **89,41% de IDF1 amostrado** (com 3 trocas de identidade ao longo de 9 s de pan amplo).
   - O classificador leve em espaço **CIELAB** agregado por `track_id` com proteção k-NN alcançou **98,21% de acurácia** (`55/56`), separando automaticamente as duas equipes de linha (Cruzeiro azul / Palmeiras branco), a arbitragem (preto) e o goleiro (vermelho), preservando suporte explícito a `unknown` e correções manuais auditáveis.
3. **Integridade de dados e política *fail-closed* comprovadas em vídeo real**:
   - O contrato versionado (`v1.0.0`, validado por Pydantic v2 e TypeScript) diferencia de forma inviolável `observed`, `estimated`, `manually_corrected`, `unavailable` e `missing_observations`.
   - No `clip03_cru_pal_with_cut.mp4`, o detector de cortes em grade 4×4 HSV identificou o corte real de melhores momentos no **frame exato (`f=311`)** sem falsos positivos, invalidando imediatamente a calibração e impedindo projeções falsas na cena 3D.
4. **Reconstrução 3D sincronizada de alta fluidez**:
   - O visualizador isolado em Three.js + React Three Fiber + Drei rodou no Chrome (WebGL/Metal) a **60,0 FPS constantes** (meta: 60 FPS), com erro de sincronização médio de **9,9 ms** e máximo de **13,2 ms** (meta: ≤ 200 ms) e zero erros de console.
5. **Governança limpa de licenças e custo zero**:
   - Toda a stack de código e pesos adotada está sob licenças permissivas (**Apache-2.0 / MIT / BSD-3-Clause**), eliminando `Ultralytics` (AGPL-3.0), `BroadTrack` (proprietário não-comercial), `RF-DETR Plus` (PML 1.0) e `Deep-EIoU` (sem licença explícita).

---

## 3. Gargalos e Falhas Comprovadas na Fase 0

1. **Deriva acumulada na calibração dinâmica sem reancoragem (principal gargalo técnico)**:
   - Embora a propagação dinâmica `CLAHE + Lucas-Kanade + USAC_MAGSAC` tenha entregue **0,66 m mediano / 1,13 m p90** em uma janela curta de **2,0 segundos (60 frames)** — dentro da meta de 1,5 m / 3,0 m —, em pans contínuos longos sem reancoragem o erro *out-of-sample* cresceu para **5,97 m** em 3,8 s (`clip02 f115`) e **15,53 m** em 7,0 s (`clip01 f210`).
   - Conclusão técnica: fluxo óptico frame-a-frame **não basta sozinho** para clipes de 30–60 s com movimentação ampla de câmera; é indispensável reancoragem periódica a cada ~2 segundos em marcações reais do campo.
2. **Material audiovisual abaixo do alvo de 30–60 s e único jogo**:
   - O vídeo fornecido pelo usuário tinha 17,54 s totais (com corte de melhores momentos e saída de tela cheia), permitindo validar dois clipes contínuos curtos (10,27 s e 5,17 s) da mesma partida, mas não 30–60 s contínuos nem cinco partidas com condições variadas (dia/noite, sombra forte, uniformes próximos, ângulos diferentes).
3. **Métricas densas de rastreamento não verificadas**:
   - **IDF1 e HOTA densos frame-a-frame** permanecem **não verificados** pela ausência de anotações completas quadro a quadro.
4. **Atraso de 1 frame na ativação do ByteTrack (`frame 0`)**:
   - `trackers.ByteTrackTracker` inicia tracks como *tentative* no frame `0` e só emite IDs a partir do frame `1`, exigindo tratamento específico na inicialização do primeiro quadro.
5. **Detecção da bola e limitações físicas de câmera única**:
   - Mesmo após descartar bolas reservas fora das quatro linhas, a cobertura da bola em jogo ficou em **60%–63%** devido a *motion blur* e oclusões. Jogadores fora do enquadramento permanecem ausentes (o que é esperado e transparente, mas limita análises táticas globais de todo o time de 11 jogadores simultâneos).

---

## 4. Condições Obrigatórias para Avançar (Requisitos do `CONDITIONAL GO`)

O avanço do GINGA Vision para a fase seguinte está condicionado a:

1. **C1 — Implementar reancoragem automática periódica do campo (a cada 1–2 s)**:
   - Integrar detecção automática de keypoints/linhas do campo em keyframes espaçados (ex.: inferência periódica de pesos abertos **CC BY 4.0** tipo HRNet-W48/PnLCalib em inferência limpa sem código GPL, ou detector geométrico de linhas/círculos + restrição de câmera em tripé inspirada no modelo físico do BroadTrack), mantendo a validação *fail-closed* e o modo assistido como fallback.
   - Critério de saída: atingir erro espacial *out-of-sample* **≤ 1,5 m mediano e ≤ 3,0 m p90** ao longo de **30 s contínuos** sem marcação manual intermediária.
2. **C2 — Validar 30 s e 60 s contínuos em 3 a 5 partidas distintas**:
   - Executar o mesmo motor de benchmark em clipes MP4 1080p contínuos (sem cortes) com diferentes estádios, iluminações e combinações de uniformes.
3. **C3 — Verificar IDF1 / HOTA denso e corrigir warm-up do frame `0`**:
   - Avaliar o rastreador em pelo menos 1 trecho anotado densamente (ex.: amostra de validação padrão de pesquisa ou rotulagem local de 300–900 frames) garantindo **IDF1 ≥ 75%** e emitindo observações já a partir do `frame 0`.
4. **C4 — Assumir processamento assíncrono offline no produto**:
   - Com throughput local medido em ~4–5,6 fps (30 s de vídeo processados em ~2,7–3,5 min no Apple M1 8 GiB), o GINGA Vision deve ser projetado como pipeline de análise **offline por lote/clipe**, e não tempo real.
5. **C5 — Preservar integridade de dados e escopo tático 2,5D**:
   - Manter a proibição de interpolar posições fora do enquadramento ou em segmentos `unavailable` e comunicar sempre ao usuário que a reconstrução representa projeção tática sobre o plano do campo.

---

## 5. Conclusão

A prova de conceito da Fase 0 comprovou que **um MacBook Air Apple M1 com 8 GiB de RAM e orçamento de R$ 0 consegue executar localmente toda a cadeia do GINGA Vision** — da detecção por Transformer (`RF-DETR Small` em MPS) e rastreamento (`ByteTrack`) até um visualizador tático 3D sincronizado a 60 FPS e < 15 ms de latência de sincronização —, identificando com precisão matemática o único gargalo crítico a resolver antes da escala: **a reancoragem periódica automática da calibração espacial durante pans longos**.
