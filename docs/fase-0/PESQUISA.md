# Pesquisa Técnica — GINGA Vision (Fase 0)

## 1. Contexto de Hardware e Restrições de Projeto

A auditoria local da máquina de validação revelou o seguinte perfil operacional:

- **Sistema operacional**: macOS 27.2.1 (Darwin 27.2.0, `arm64`)
- **Processador**: Apple M1 (8 núcleos físicos/lógicos)
- **GPU**: Apple Silicon integrada com suporte a Metal / PyTorch MPS (sem CUDA)
- **Memória RAM**: **8 GiB unificados** (compartilhados entre SO, CPU e GPU)
- **Armazenamento disponível**: ~114 GiB livres
- **Runtimes**: Python 3.11.18 (instalado via Homebrew para ambiente isolado), Node.js v26.13.0, FFmpeg 9.1

### Implicações Arquiteturais do Limite de 8 GiB de RAM Unificada
1. **Sem GPU dedicada CUDA**: qualquer biblioteca que exija CUDA hardcoded (ou compilação de extensões CUDA como `DCNv2`, `TensorRT` ou `mmcv-full` com CUDA) é inviável neste ambiente.
2. **Processamento em streaming obrigatório**: vídeos de transmissão em alta resolução (1080p ou Retina 2864×1596) não podem ser mantidos integralmente em memória. Todo o pipeline deve operar quadro a quadro.
3. **Orçamento rigoroso de memória por modelo**: executar simultaneamente múltiplos modelos pesados (por exemplo, detector Transformer XL + HRNet-W48 + Re-ID pesado) provocaria swap intenso no macOS. A stack mínima precisa priorizar modelos enxutos ou execução em estágios desacoplados (detectar/rastrear → calibrar → exportar).
4. **Orçamento financeiro R$ 0 e governança de licença**: rejeitar APIs pagas, nuvem paga e bibliotecas sob licenças virais incompatíveis com eventual evolução do produto (ex.: AGPL-3.0) ou licenças proprietárias restritivas para código de produção.

---

## 2. Análise das Referências Técnicas

### 2.1 Visão Computacional Aplicada ao Futebol

| Projeto | Foco Técnico | Viabilidade na Fase 0 | Decisão |
| :--- | :--- | :--- | :--- |
| **SoccerNet / `sn-gamestate`** | Pipeline completo de Game State Reconstruction (detecção, rastreamento, Re-ID, OCR de números, calibração de câmera, avaliação GS-HOTA). | Excelente referência arquitetural e metodológica, mas acoplado a Hydra/TrackLab, pesado para 8 GiB RAM, código sob **GPL-3.0** e dataset sob termos acadêmicos não-comerciais. | **Referência metodológica** (não instalar como dependência) |
| **SoccerNet / `sn-calibration`** | Benchmark e métricas de calibração de câmera de futebol (AC@5px, completude, Jaccard). | Sem arquivo `LICENSE` explícito na raiz; orientado a avaliação acadêmica com dataset SoccerNet. | **Referência de métricas** (não instalar) |
| **Roboflow / `sports`** | Utilitários em Python para visualização de radar 2D, classificação de equipes (SigLIP + UMAP + KMeans) e transformação de vista (`ViewTransformer`). | Código **MIT** limpo. Porém, sua abordagem de classificação de equipes com SigLIP adiciona peso computacional significativo para 8 GiB RAM frente à separação cromática bem condicionada em HSV/Lab para uniformes distinguíveis. | **Referência inspiracional** (implementar núcleo leve próprio) |
| **`danrublop/futtraffic`** | Repositório listado para investigação. | Em verificação pública na web/GitHub em 19/12/2026, não há registro público indexado nem arquivo `LICENSE` verificável para este repositório. | **Descartado** (fonte indisponível/não verificável) |

---

### 2.2 Detecção de Jogadores

| Candidato | Arquitetura / Runtime | Prós | Contras | Decisão na Fase 0 |
| :--- | :--- | :--- | :--- | :--- |
| **RF-DETR** (`roboflow/rf-detr`) | Transformer end-to-end (sem NMS) sobre DINOv2; PyTorch (suporte a MPS/CPU) e exportação ONNX. | Alta precisão em oclusões parciais; variantes Nano/Small/Medium/Large sob **Apache-2.0**; excelente generalização em objetos pequenos/médios em transmissão ampla. | Mais pesado que CNNs leves em CPU/MPS; variantes Atto/Femto/Pico/XL/2XL usam licença proprietária Roboflow PML 1.0 (devem ser evitadas). | **Selecionado para teste comparativo (Etapa 0.2)** — variantes Apache-2.0 (`RFDETRNano` / `RFDETRSmall`) |
| **YOLOX** (`Megvii-BaseDetection/YOLOX`) | Detector anchor-free CNN; pesos oficiais `.onnx` (COCO) distribuídos pela Megvii. | **Apache-2.0** integral (código + pesos); inferência muito rápida via **ONNX Runtime** sem instalar o repositório legado (que sofre atrito de build com `pycocotools` em Python 3.11/macOS). | Resolução de entrada fixa padrão (640×640 nos ONNX oficiais), podendo perder recall em jogadores distantes na linha lateral oposta sem pré-processamento cuidadoso. | **Selecionado para teste comparativo (Etapa 0.2)** — `yolox_s.onnx` e/ou `yolox_m.onnx` via ONNX Runtime |
| **Ultralytics** (`ultralytics/ultralytics`) | Família YOLOv8/YOLO11 em PyTorch. | Ecossistema maduro e rápido. | **AGPL-3.0** sobre código e pesos derivados; exige licença comercial paga fora do regime AGPL. | **Descartado** (substituído por RF-DETR e YOLOX em Apache-2.0) |

---

### 2.3 Rastreamento Temporal (Multi-Object Tracking)

| Candidato | Algoritmo | Prós | Contras | Decisão na Fase 0 |
| :--- | :--- | :--- | :--- | :--- |
| **ByteTrack** (via `roboflow/supervision` ou `roboflow/trackers`) | Filtro de Kalman + associação em dois estágios (detecções de alta e baixa confiança). | **MIT** (`supervision`) / **Apache-2.0** (`trackers`); leve (< 1 ms/frame em CPU); robusto a quedas momentâneas de confiança sem custo de modelo Re-ID. | Em cruzamentos prolongados com oclusão total ou movimentos rápidos de câmera sem compensação de movimento (CMC), pode sofrer trocas de identidade (ID switches). | **Selecionado como baseline (Etapa 0.3)** via `supervision.ByteTrack` |
| **`FoundationVision/ByteTrack`** | Implementação acadêmica original. | Referência canônica (MIT). | Repositório antigo com dependências quebradas (`cython_bbox`, `lap`, NumPy legado) em Python 3.11 arm64. | **Substituído pela implementação mantida em `supervision`** |
| **Deep-EIoU** (`hsiangwei0903/Deep-EIoU`) | ExpansionIoU iterativo + aparência profunda (Re-ID). | Forte em esportes com movimento não-linear. | **Sem arquivo `LICENSE` explícito** na raiz do repositório (risco jurídico de copyright padrão) + custo extra de inferência Re-ID por recorte de jogador. | **Avaliar apenas se ByteTrack falhar severamente**, preferindo alternativas permissivas (ex.: `roboflow/trackers` OC-SORT/BoT-SORT ou associação leve por cor+IoU) |

---

### 2.4 Calibração Espacial e Dinâmica de Câmera

| Candidato | Abordagem | Prós | Contras | Decisão na Fase 0 |
| :--- | :--- | :--- | :--- | :--- |
| **OpenCV (`cv2.findHomography`, LK/Features + RANSAC)** | Homografia planar 2D→2D a partir de pontos de referência do campo (105 m × 68 m) + propagação temporal por movimento de câmera mascarado ao gramado. | **Apache-2.0**; levíssimo em CPU; matematicamente transparente e auditável; permite validação geométrica explícita (inliers, erro de reprojeção, condicionamento, cobertura, cortes de cena). | Exige ancoragem inicial (manual ou automática) e sofre acúmulo de deriva (*drift*) em panorâmicas longas sem reancoragem em marcações do campo. | **Selecionado como base da Etapa 0.4** (calibração manual de referência + rastreamento dinâmico com detecção de falhas e reancoragem por keyframes) |
| **PnLCalib** (`mguti97/PnLCalib`) | HRNet-W48 predizendo heatmaps de keypoints e linhas do campo + otimização PnP/PnL (pontos e linhas). | Estado da arte em calibração single-frame sem intervenção manual; pesos pré-treinados sob **CC BY 4.0**. | Código-fonte sob **GPL-2.0-or-later**; backbone HRNet-W48 é pesado em CPU/MPS para inferência frame-a-frame contínua em 8 GiB RAM e scripts oficiais assumem CUDA por padrão. | **Candidato a investigação complementar** (documentado como rota de automação futura ou keyframe periódico; não acoplado ao núcleo permissivo) |
| **TVCalib** (`MM4SPA/tvcalib`) | Otimização diferenciável iterativa de parâmetros de câmera sobre segmentação de linhas do campo (WACV 2023). | Código sob **MIT**. | Depende de rede separada de segmentação semântica de linhas + otimização iterativa cara por frame. | **Referência técnica** (custo alto para processamento local em M1 8 GiB) |
| **BroadTrack** (`evs-broadcast/BroadTrack`, WACV 2025) | Rastreamento contínuo de câmera de transmissão modelando fisicamente o **tripé fixo** ($T$ estático, rotação pan $\phi$ / tilt $\theta$ / roll $\gamma$ + modelo pinhole com distorção radial Brown-Conrady). | Reduz drasticamente *jitter* e deriva temporal (~5,02 px de erro médio de reprojeção no SoccerNet-GSR). | **Licença proprietária estritamente não-comercial de pesquisa** (EVS Broadcast Equipment SA), proibindo sublicenciamento e evolução livre. | **Proibido adotar código**; adotar apenas os **princípios físicos/geométricos abertos** (restrições de continuidade de pan/tilt/zoom e rejeição de saltos fisicamente impossíveis) |

---

### 2.5 Inferência, Processamento de Vídeo e Engenharia Gráfica 3D

- **PyTorch (BSD-3-Clause)**: necessário para execução de RF-DETR com aceleração local **Apple Silicon MPS** (com fallback controlado para CPU caso algum operador não seja suportado em MPS).
- **ONNX Runtime (MIT)**: runtime leve para execução dos pesos oficiais **YOLOX ONNX**, permitindo comparação justa entre PyTorch/MPS e ONNX/CPU/CoreML.
- **OpenCV (`opencv-python-headless`, Apache-2.0)**: leitura/escrita de vídeo, conversão de espaço de cor (BGR → HSV/CIELAB), homografias, detecção de features e fluxo óptico.
- **FFmpeg (CLI externa)**: inspeção precisa de streams (`ffprobe`), normalização de VFR para CFR 30 fps (essencial para sincronização determinística vídeo↔3D), recorte de bordas de gravação de tela e codificação H.264 compatível com HTML5 `<video>`.
- **NumPy & SciPy (BSD-3-Clause)**: álgebra linear, filtragem geométrica, avaliação húngara/matching para benchmarks (`linear_sum_assignment`) e estatísticas.
- **Three.js + React Three Fiber + Drei + React + Vite + TypeScript (MIT)**: stack madura, leve e aderente ao ecossistema web moderno para o visualizador tático 3D isolado.

---

## 3. Seleção da Menor Stack Confiável (Fase 0)

Seguindo a diretriz de **não instalar todas as bibliotecas simultaneamente**, a stack selecionada para a PoC é:

1. **Núcleo Python (`poc/vision/.venv`, Python 3.11)**:
   - `numpy`, `scipy`, `opencv-python-headless`
   - `onnxruntime` (para YOLOX-S/M ONNX oficial)
   - `torch`, `torchvision` (MPS no Apple M1)
   - `rfdetr` (somente pesos Apache-2.0: Nano / Small)
   - `supervision` (ByteTrack + utilitários de detecção/anotação)
   - `pydantic` (validação em runtime do contrato de dados versionado)
   - `pytest` (testes unitários e de contrato reproduzíveis)
2. **Núcleo Web 3D (`poc/viewer`, Node.js 26)**:
   - `react`, `react-dom`, `three`, `@react-three/fiber`, `@react-three/drei`, `vite`, `typescript`
3. **Ferramenta CLI de mídia**:
   - `ffmpeg` / `ffprobe` (via Homebrew, fora do código)

Essa composição elimina totalmente dependências AGPL, GPL no núcleo, código proprietário do BroadTrack e pacotes acadêmicos legados com falhas de build em Apple Silicon.
