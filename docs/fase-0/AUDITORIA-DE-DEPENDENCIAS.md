# Auditoria de Dependências e Licenças — GINGA Vision (Fase 0)

Esta auditoria separa explicitamente o licenciamento de **código-fonte**, **pesos de modelos pré-treinados** e **datasets**, conforme exigido nas diretrizes da Fase 0.

> **Critério de governança**: embora o GINGA seja hoje um projeto pessoal e não comercial com orçamento R$ 0, a stack principal adota exclusivamente licenças permissivas (MIT, Apache-2.0, BSD-3-Clause, CC BY 4.0) para preservar portabilidade e evitar contágio copyleft (AGPL/GPL) ou dependência de termos proprietários.

---

## 1. Matriz de Auditoria — Visão Computacional e IA

| Componente | Repositório / Origem | Licença do Código | Licença dos Pesos | Dataset Base & Licença | Status na Fase 0 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **RF-DETR (Nano/Small/Medium/Large)** | `roboflow/rf-detr` | **Apache-2.0** | **Apache-2.0** (somente Nano, Small, Medium, Large) | COCO 2017 (anotações CC BY 4.0; imagens sob termos Flickr) | **APROVADO** (usado na Etapa 0.2) |
| **RF-DETR Plus (Atto/Femto/Pico/XL/2XL)** | `roboflow/rf-detr` (`rfdetr_plus`) | Apache-2.0 (core) | **Roboflow PML 1.0** (restrição a self-hosting comercial) | COCO 2017 | **BLOQUEADO** (evitar PML 1.0) |
| **YOLOX (S / M / L / X)** | `Megvii-BaseDetection/YOLOX` | **Apache-2.0** | **Apache-2.0** (`.pth` e `.onnx` oficiais) | COCO 2017 | **APROVADO** (usado via ONNX Runtime na Etapa 0.2) |
| **Ultralytics YOLO (v8 / v11)** | `ultralytics/ultralytics` | **AGPL-3.0** | **AGPL-3.0** (herda copyleft de rede) | COCO 2017 | **REJEITADO** (risco AGPL-3.0) |
| **Supervision** (`0.34.1`) | `roboflow/supervision` | **MIT** | N/A (utilitários de detecção) | N/A | **APROVADO** (usado nas Etapas 0.2–0.3) |
| **Trackers (ByteTrack)** (`2.7.1`) | `roboflow/trackers` | **Apache-2.0** | N/A (algorítmico) | N/A | **APROVADO** (usado na Etapa 0.3 — `ByteTrackTracker`) |
| **ByteTrack (repo original)** | `FoundationVision/ByteTrack` | **MIT** | Pesos MOT (pesquisa/Apache-2.0 YOLOX) | MOT17 / CrowdHuman (pesquisa) | **DISPENSADO** (substituído por `supervision`) |
| **Deep-EIoU** | `hsiangwei0903/Deep-EIoU` | **Não declarada** (sem `LICENSE` na raiz — copyright padrão) | Pesos Re-ID terceiros (OSNet/SportsMOT) | SportsMOT (pesquisa) | **REJEITADO** (ausência de licença explícita) |
| **SoccerNet `sn-gamestate`** | `SoccerNet/sn-gamestate` | **GPL-3.0** | Pesos mistos de sub-módulos | SoccerNet-GSR (pesquisa não-comercial / termos SoccerNet) | **APENAS REFERÊNCIA** |
| **SoccerNet `sn-calibration`** | `SoccerNet/sn-calibration` | **Não declarada** na raiz (uso acadêmico) | N/A | SoccerNet-v2 Calibration (pesquisa não-comercial) | **APENAS REFERÊNCIA** |
| **Roboflow `sports`** | `roboflow/sports` | **MIT** | Exemplos usam pesos externos (SigLIP Apache-2.0 / Roboflow Universe) | Roboflow Universe (varia por dataset, ex.: CC BY 4.0) | **APENAS REFERÊNCIA** |
| **`danrublop/futtraffic`** | `danrublop/futtraffic` | **Não verificável** (repositório não encontrado publicamente) | Não verificável | Não verificável | **DESCARTADO** |
| **TVCalib** | `MM4SPA/tvcalib` | **MIT** | Pesos de segmentação externos | SoccerNet / WorldCup (pesquisa) | **APENAS REFERÊNCIA** |
| **PnLCalib** | `mguti97/PnLCalib` | **GPL-2.0-or-later** | **CC BY 4.0** (HRNet-W48 releases oficiais) | SoccerNet Calibration (pesquisa) | **RESTRITO** (código GPL; usar somente como estudo ou reimplementação limpa de inferência se necessário) |
| **BroadTrack** | `evs-broadcast/BroadTrack` | **Proprietária não-comercial de pesquisa** (EVS Broadcast Equipment SA) | N/A (pipeline geométrico) | SoccerNet-GSR (avaliação) | **BLOQUEADO** (código proprietário; apenas princípios científicos do artigo WACV 2025) |

---

## 2. Matriz de Auditoria — Runtime, Processamento e Gráficos 3D

| Biblioteca / Ferramenta | Finalidade | Licença | Tipo de Integração | Status |
| :--- | :--- | :--- | :--- | :--- |
| **Python 3.11** | Runtime do pipeline de visão | PSF License | Sistema / `.venv` | **APROVADO** |
| **PyTorch / TorchVision** | Inferência RF-DETR em Apple Silicon MPS / CPU | **BSD-3-Clause** | Biblioteca Python | **APROVADO** |
| **ONNX Runtime** | Inferência otimizada YOLOX ONNX | **MIT** | Biblioteca Python | **APROVADO** |
| **OpenCV (`opencv-python-headless`)** | Processamento de vídeo, HSV/Lab, homografia, fluxo óptico | **Apache-2.0** | Biblioteca Python | **APROVADO** |
| **NumPy / SciPy** | Álgebra linear, RANSAC, atribuição húngara, estatística | **BSD-3-Clause** | Biblioteca Python | **APROVADO** |
| **Pydantic** (`2.14.4`) | Validação em runtime do contrato de dados v1 | **MIT** | Biblioteca Python | **APROVADO** |
| **psutil** (`7.2.2`) | Telemetria de uso máximo de memória RSS nos benchmarks | **BSD-3-Clause** | Biblioteca Python | **APROVADO** |
| **Pytest** (`9.2.0`) | Testes unitários e validação de contrato | **MIT** | Dev / Testes | **APROVADO** |
| **FFmpeg / FFprobe** | Transcodificação CFR, inspeção e muxing H.264 | **GPL-2.0+ / LGPL-2.1+** (build Homebrew inclui `x264`/`x265`) | **CLI externa isolada** (não linkada ao código) | **APROVADO (uso externo CLI)** |
| **Three.js** | Motor WebGL 3D | **MIT** | Dependência Web | **APROVADO** |
| **React Three Fiber (`@react-three/fiber`)** | Bindings declarativos React para Three.js | **MIT** | Dependência Web | **APROVADO** |
| **Drei (`@react-three/drei`)** | Controles de câmera (`OrbitControls`), helpers e utilitários 3D | **MIT** | Dependência Web | **APROVADO** |
| **React / Vite / TypeScript** | Aplicação isolada do visualizador 3D | **MIT / Apache-2.0** | Dependência Web | **APROVADO** |

---

## 3. Auditoria de Material Audiovisual Utilizado na Fase 0

| Material | Origem | Características | Restrições de Repositório |
| :--- | :--- | :--- | :--- |
| `sample_drive.mov` (`Gravação de Tela 2026-12-19 às 16.52.40.mov`) | Fornecido diretamente pelo usuário via Google Drive para validação técnica local (transmissão Cruzeiro x Palmeiras — Brasileirão 2026, Premiere/ge) | 17,54 s, 2864×1596, H.264 VFR (~35,28 fps médios), gravação de tela contendo múltiplos trechos de melhores momentos e saída de tela cheia no final | **Nunca versionar no Git** (bloqueado em `.gitignore` sob `data/` e `*.mov`/`*.mp4`); uso estritamente local para validação pessoal não comercial. |

---

## 4. Riscos Jurídicos e Mitigações

1. **Pesos RF-DETR Plus**: nunca instalar `rfdetr_plus` nem utilizar tamanhos `Atto/Femto/Pico/XL/2XL`. Restringir explicitamente aos pesos `RFDETRNano` / `RFDETRSmall` (Apache-2.0).
2. **Pesos de modelos e vídeos**: mantidos exclusivamente em `data/models/` e `data/raw/`/`data/processed/`, todos excluídos do controle de versão pelo `.gitignore`.
3. **FFmpeg**: invocado apenas como processo externo via CLI (`subprocess` ou shell), sem linkagem estática/dinâmica em binários distribuídos.
4. **BroadTrack e SoccerNet**: nenhuma linha de código copiada de `evs-broadcast/BroadTrack`, `SoccerNet/sn-gamestate` ou `hsiangwei0903/Deep-EIoU`.
