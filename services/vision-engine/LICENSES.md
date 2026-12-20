# Licenças e Procedência — GINGA Vision Engine (`services/vision-engine`)

Auditoria de licenças do código, bibliotecas, pesos e mídias utilizados pelo motor local opcional do GINGA Vision (orçamento R$ 0, uso pessoal/educacional).

## 1. Código e Bibliotecas Python

| Componente | Uso no Motor | Licença do Código | Observação |
| --- | --- | --- | --- |
| `ginga-vision-engine` | Serviço HTTP local (`127.0.0.1`), contratos e pipeline 2D | MIT (projeto GINGA) | Independente de `poc/` e de `apps/web/` |
| `rfdetr` (Roboflow) | Detecção de jogadores (variante Small) | Apache-2.0 | Apenas variantes Apache-2.0 (`small` / `nano`) são permitidas |
| `trackers` (Roboflow) | Rastreamento temporal ByteTrack | Apache-2.0 | Execução 100% local |
| `supervision` (Roboflow) | Estrutura auxiliar de caixas para o ByteTrack | MIT | Execução 100% local |
| `opencv-python` | Leitura incremental de vídeo, máscara do gramado, CIELAB e cortes de cena | Apache-2.0 | Execução 100% local |
| `torch` (PyTorch) | Backend de inferência Apple Silicon MPS com fallback CPU | BSD-3-Clause | Sem dependência de GPU em nuvem |
| `numpy` | Operações numéricas, K-Means CIELAB determinístico | BSD-3-Clause | — |
| `pydantic` | Validação estrita de contratos `v1.2.0` | MIT | Espelha `packages/contracts/src/vision-mode1.ts` |
| `pytest` | Suíte automatizada do motor local | MIT | Apenas desenvolvimento/testes |

## 2. Pesos de Modelos

| Modelo | Arquivo Local Esperado | Licença dos Pesos | Versionado no Git? |
| --- | --- | --- | --- |
| RF-DETR Small | `data/models/rf-detr-small.pth` (ou `GINGA_VISION_WEIGHTS_PATH`) | Apache-2.0 (pesos oficiais Roboflow RF-DETR Small) | **Não** (`.gitignore`) |

- Variantes não-Apache-2.0 não são aceitas pelo motor.
- Caso o arquivo de pesos não esteja presente localmente, o motor entra em estado `degraded` com `weights_present=false` e `capabilities.detect_moment=false`, sem baixar arquivos automaticamente em segundo plano nem quebrar o editor manual.

## 3. Vídeos e Datasets

- Os vídeos analisados são fornecidos localmente pelo usuário (em memória/arquivo temporário local removido ao término ou cancelamento do job) e **nunca** são enviados a terceiros ou versionados no Git.
- Nenhum dataset proprietário ou conjunto de treino pago é empacotado neste serviço.
