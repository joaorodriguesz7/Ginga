# Benchmarks e Resultados Mensurados — GINGA Vision (Fase 0)

Todos os números registrados neste documento provêm de execuções reais sobre hardware local (**Apple M1, 8 GiB RAM unificada, macOS 27.2.1**) e material audiovisual real fornecido pelo usuário (**Cruzeiro x Palmeiras — Brasileirão 2026, transmissão Premiere/ge**).

Métricas sem *ground truth* completo ou sem cobertura suficiente estão explicitamente classificadas como **NÃO VERIFICADAS** (ou parcialmente verificadas por amostragem).

---

## 1. Ambiente de Teste e Material Audiovisual

| Item | Especificação Real Medida |
| :--- | :--- |
| **Hardware** | Apple M1 (8 núcleos CPU, GPU integrada Metal/MPS, **8 GiB RAM unificada**) |
| **Software** | Python 3.11.18, PyTorch 2.16.0 (MPS), ONNX Runtime 1.32.0, OpenCV 5.1.0, RF-DETR 1.13.2, Trackers 2.7.1, FFmpeg 9.1, Node.js 26.13.0, Chrome WebGL (ANGLE Metal) |
| **Vídeo original fornecido** | `Gravação de Tela 2026-12-19 às 16.52.40.mov` (17,54 s, 2864×1596 VFR, 111,3 MB) |
| **Clipes normalizados (1080p, 30 fps CFR, H.264)** | **Clipe 01**: 10,27 s contínuos sem corte (308 frames, `1º 23:40–23:51`)<br>**Clipe 02**: 5,17 s contínuos sem corte (155 frames, `1º 26:14–26:19`)<br>**Clipe 03**: 15,67 s (470 frames) contendo o corte real entre lances no frame `311` |
| **Limitação de escopo do material** | O vídeo fornecido possui 17,54 s totais (com corte de melhores momentos e saída de tela cheia aos ~15,8 s). A validação em **30 s / 60 s contínuos** e em **até 5 partidas distintas** permanece **NÃO VERIFICADA** nesta rodada. |

---

## 2. Etapa 0.2 — Comparativo de Detectores (RF-DETR vs YOLOX ONNX)

Executado sobre os **308 frames** de `clip01_cru_pal_play1.mp4` (`conf_threshold = 0.35`), em **processos isolados** para medição independente de memória RSS:

| Modelo (Licença) | Backend | Tempo total (308 f) | FPS efetivo | Inferência média / mediana / p95 | Jogadores/frame (no campo) | Confiança mediana | Cobertura bola bruta* | Pico RAM RSS |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **RF-DETR Small** (Apache-2.0) | `torch:mps` | **50,3 s** | **6,13 fps** | **123,0 / 120,2 / 147,8 ms** | **16,01** (13–19) | 0,8043 | 94,16%* | **891,3 MiB** |
| **RF-DETR Nano** (Apache-2.0) | `torch:mps` | **36,1 s** | **8,54 fps** | **68,8 / 67,9 / 77,6 ms** | 15,43 (12–19) | 0,7533 | 50,97%* | **859,7 MiB** |
| **YOLOX-S 640** (Apache-2.0) | `onnxruntime:CPU` | 88,5 s | 3,48 fps | 232,3 / 229,5 / 244,9 ms | 15,15 (11–19) | 0,7766 | 0,00% | 436,1 MiB |
| **YOLOX-M 640** (Apache-2.0) | `onnxruntime:CPU` | 204,0 s | 1,51 fps | 605,7 / 597,4 / 656,1 ms | 15,57 (11–19) | 0,8175 | 0,97% | 531,1 MiB |

*\*Observação crítica obtida por inspeção visual*: na contagem bruta da Etapa 0.2, parte relevante das detecções de bola do RF-DETR corresponde a **bolas reservas posicionadas fora das linhas laterais/fundo**. No pipeline integrado (Etapas 0.4–0.5), a filtragem espacial às quatro linhas reduziu a cobertura da bola em jogo para **63,3% (Clipe 01)** e **60,0% (Clipe 02)**, eliminando as bolas reservas paradas fora de campo.

**Falhas reais observadas na detecção**:
- `YOLOX-S` perdeu jogadores pequenos próximos à linha lateral superior sobre fundos claros de placas LED (ex.: placa `BRASILEIRÃO 2026` no frame `0`).
- `RF-DETR Small` detectou jogadores distantes com alta confiabilidade, porém ainda sofreu **1 falso negativo por oclusão severa** (jogador encoberto atrás de outro na área em `clip01 f=270`) e gerou falsos positivos ocasionais em **pessoas fora das quatro linhas** (bandeirinha na lateral, técnico/reserva e fotógrafo atrás da placa), resolvidos somente após a projeção espacial calibrada.

---

## 3. Etapas 0.3, 0.4 e 0.5 — Desempenho Ponta a Ponta do Pipeline

Configuração selecionada: `RF-DETR Small (torch:mps)` + `trackers.ByteTrackTracker v2.7.1` + `UniformTeamClassifier (CIELAB)` + `DynamicFieldCalibrator v1.1 (CLAHE + LK bidirecional + USAC_MAGSAC + detector de cortes grade 4×4)`.

| Execução | Frames | Tempo total* | FPS efetivo | Pico RAM RSS | Tracks únicos | Duração média track | Saltos suspeitos | Cal. `valid` | Cal. `degraded` | Cal. `unavailable` |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `clip01_dynamic` (1 âncora `f=0`) | 308 | 55,2 s | 5,58 fps | 837,1 MiB | 31 | 152,0 f | 0 | 24,7% (76) | 43,8% (135) | 31,5% (97) |
| `clip01_assisted` (âncoras `0, 210, 270`) | 308 | 71,7 s | 4,30 fps | 888,0 MiB | 31 | 152,0 f | 0 | 56,5% (174) | 43,5% (134) | **0,0% (0)** |
| `clip02_dynamic` (1 âncora `f=0`) | 155 | 33,0 s | 4,70 fps | 887,9 MiB | 28 | 92,1 f | 0 | 49,0% (76) | 51,0% (79) | **0,0% (0)** |
| `clip02_assisted` (âncoras `0, 115`) | 155 | 38,9 s | 3,99 fps | 888,0 MiB | 28 | 92,1 f | 0 | 74,8% (116) | 25,2% (39) | **0,0% (0)** |
| `clip03_with_cut` (corte real `f=311`) | 470 | 114,4 s | 4,11 fps | 794,6 MiB | 65 | 113,9 f | 0 | 37,7% (177) | 28,5% (134) | 33,8% (159) |

*\*Tempos das execuções `assisted` e `clip03` incluem renderização e transcodificação H.264 do vídeo anotado com minimapa 2D.*

### Validação de Detecção de Corte de Cena (`clip03_with_cut`)
- **Corte real de melhores momentos**: entre `f=310` (`1º 23:51`) e `f=311` (`1º 26:14`).
- **Frame detectado pelo algoritmo**: **exatamente `f=311`** (`grid_corr = 0.72`, `mad = 19.9`), com **0 falsos positivos** em 470 frames.
- **Comportamento pós-corte (`f=311..469`)**: calibração invalidada imediatamente para `status = "unavailable"`, homografia zerada (`null`) e todas as posições marcadas como `position_source = "unavailable"`.

---

## 4. Avaliação de Acurácia vs Metas Propostas (Etapa 0.7)

Avaliação baseada em:
- **Amostragem manual de *ground truth*** (`poc/vision/configs/sampled_ground_truth.json`): **57 jogadores/árbitros/goleiros** anotados manualmente sobre 4 keyframes reais (`clip01 f=1, 210, 270` e `clip02 f=115`).
- **Nota de anomalia no frame `0`**: `trackers.ByteTrackTracker` requer 1 frame inicial de inicialização (*warm-up*) para atribuir `tracker_id >= 0`, omitindo observações rastreadas no frame `0` (reduzindo a cobertura de `100%` para `99,68%` em `clip01`, embora o detector `RF-DETR Small` tenha detectado `14/14` no frame `0`). Na tabela abaixo reportamos ambos os recortes com transparência.
- **Pontos canônicos FIFA** (`36` correspondências em 5 keyframes) para erro espacial em metros.
- **Verificação E2E do Visualizador 3D** em Chrome headless com WebGL/Metal (`poc/viewer/scripts/verify_viewer.mjs`).

| Métrica | Meta Proposta | Resultado Medido | Status de Verificação | Atende Meta? |
| :--- | :---: | :--- | :---: | :---: |
| **Precisão de detecção** | ≥ 90% | **96,55%** (pré-filtro 4 linhas, 56 TP / 2 FP)<br>**100,0%** (pós-filtro 4 linhas, 56 TP / 0 FP) | Verificada (amostragem 4 keyframes, 57 instâncias) | **SIM** |
| **Recall dos jogadores visíveis** | ≥ 90% | **98,25%** em regime permanente (`56/57`, 1 FN por oclusão em `f270`)<br>*(65,1% em `clip01` se incluir o frame `0` sem saída do warm-up de 1 frame do tracker)* | Verificada (amostragem 4 keyframes, 57 instâncias) | **SIM** *(corrigir init f=0)* |
| **Precisão de classificação de equipes** | — | **98,21%** (`55/56` corretos; 1 erro em sobreposição de torso no `f=1`; árbitro e goleiro separados automaticamente) | Verificada (amostragem 4 keyframes) | **ALTA** |
| **IDF1 (amostragem temporal)** | ≥ 75% | **89,41%** em `clip01` (`f=1, 210, 270`, 9 s contínuos); **3 trocas de identidade** observadas | **Parcialmente verificada** (3 keyframes espaçados) | **INDÍCIO POSITIVO** |
| **IDF1 e HOTA densos (30 s / 5 clipes)** | IDF1 ≥ 75% | — | **NÃO VERIFICADA** (sem GT denso frame-a-frame) | **PENDENTE** |
| **Erro espacial mediano — âncoras manuais** | ≤ 1,5 m | **0,16 m** (`clip01`, 22 pts) / **0,17 m** (`clip02`, 14 pts) | Verificada (pontos canônicos FIFA) | **SIM** |
| **Erro espacial — propagação dinâmica curta (2,0 s / 60 f, out-of-sample)** | Med ≤ 1,5 m<br>p90 ≤ 3,0 m | **Mediana: 0,66 m** / **p90: 1,13 m** (`clip01 f270→f210`) | Verificada (out-of-sample real) | **SIM** |
| **Erro espacial — propagação dinâmica longa sem reancoragem (1 âncora só)** | Med ≤ 1,5 m<br>p90 ≤ 3,0 m | **3,8 s (`clip02 f115`)**: Med **5,97 m** / p90 **6,27 m**<br>**7,0 s (`clip01 f210`)**: Med **15,53 m** / p90 **30,19 m** | Verificada (out-of-sample real) | **NÃO** *(deriva acumulada)* |
| **Cobertura temporal de projeção (assistida)** | — | **99,68%** (`clip01`) e **99,35%** (`clip02`); **65,96%** (`clip03`, cortando corretamente após `f=311`) | Verificada | **SIM** |
| **Erro de sincronização vídeo ↔ 3D** | ≤ 200 ms | **Média: 9,9 ms** / **Máximo: 13,2 ms** (6 amostras em reprodução 1× no Chrome) | Verificada (Chrome E2E real) | **SIM** |
| **FPS do visualizador 3D** | 60 FPS | **60,0 FPS** constantes (6/6 amostras em 1440×900, Apple M1 ANGLE Metal, 0 erros de console) | Verificada (Chrome E2E real) | **SIM** |
| **Tempo de processamento (Apple M1 8 GiB)** | — | **~55 s** (sem vídeo anotado) a **~72 s** (com vídeo anotado) para 10,3 s 1080p 30 fps (**~2,7–3,5 min projetados para 30 s**; **~5,5–7,0 min para 60 s**) | Verificada (execução local real) | **OFFLINE VIÁVEL** |
| **Consumo máximo de memória RAM** | < 8 GiB | **837–891 MiB RSS** (~11% dos 8 GiB unificados) | Verificada (`psutil` RSS) | **SIM** |

---

## 5. Reprodutibilidade

Todos os artefatos de benchmark podem ser reproduzidos localmente a partir da raiz do repositório:

```bash
# 1. Testes unitários e de regressão (10 testes)
PYTHONPATH=poc/vision/src poc/vision/.venv/bin/pytest -v poc/vision/tests

# 2. Comparativo RF-DETR vs YOLOX ONNX
PYTHONPATH=poc/vision/src poc/vision/.venv/bin/python poc/vision/scripts/run_compare_detectors.py \
  --video data/processed/clip01_cru_pal_play1.mp4 --models yolox_s yolox_m rfdetr_nano rfdetr_small

# 3. Benchmark consolidado
PYTHONPATH=poc/vision/src poc/vision/.venv/bin/python poc/vision/scripts/run_benchmark.py

# 4. Build e verificação E2E do visualizador 3D
cd poc/viewer && npm run build
```
