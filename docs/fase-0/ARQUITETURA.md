# Arquitetura da Prova de Conceito — GINGA Vision (Fase 0)

## 1. Princípios Arquiteturais

1. **Isolamento completo da PoC**: todo código experimental reside em `poc/vision/` (pipeline de visão computacional) e `poc/viewer/` (visualizador 3D), sem acoplamento com futuros módulos de produção (autenticação, banco de dados, Competições ou Playbook).
2. **Desacoplamento por contrato versionado**: a comunicação entre visão computacional e visualização 3D ocorre exclusivamente via arquivo JSON validado pelo contrato `GingaVisionArtifact` (`v1.0.0`).
3. **Execução 100% local e orçamento R$ 0**: nenhuma API externa paga, nenhum serviço de GPU em nuvem.
4. **Orçamento rigoroso de RAM (8 GiB unificados)**: leitura e processamento em streaming quadro a quadro; modelos pesados não são carregados simultaneamente.
5. **Transparência observacional**: falhas de detecção, oclusões, deriva de calibração e cortes de câmera propagam estados explícitos (`observed`, `estimated`, `manually_corrected`, `unavailable` e `missing_observations`) até a interface 3D.

---

## 2. Diagrama de Fluxo de Dados

```mermaid
flowchart LR
    V["Vídeo de Transmissão (.mov/.mp4)"] --> N["Normalização FFmpeg (1080p, 30 fps CFR)"]
    N --> D["Etapa 0.2: Detecção (RF-DETR Small MPS / YOLOX ONNX)"]
    D --> M["Máscara de Gramado (HSV + Fecho Convexo)"]
    M --> T["Etapa 0.3: ByteTrack + Assinatura CIELAB do Torso"]
    M --> C["Etapa 0.4: Calibração Manual + Propagação Dinâmica LK/RANSAC"]
    C --> G["Validação Geométrica & Detecção de Cortes"]
    T --> K["Classificação de Equipes (K-Means CIELAB + Overrides)"]
    K --> P["Projeção Espacial H(u,v) -> (X,Y) FIFA 105x68m"]
    G --> P
    P --> J["Etapa 0.5: Contrato JSON v1.0.0 (Pydantic)"]
    J --> R["Etapa 0.6: Visualizador 3D (Three.js + R3F + Drei)"]
    N --> R
```

---

## 3. Fronteiras de Módulos

### 3.1 `poc/vision/src/ginga_vision/`
- `env_audit.py`: coleta determinística de hardware, SO, runtimes e recomendação de backend.
- `detection.py`: abstração `BaseDetector` com implementações `RFDETRDetector` (PyTorch MPS/CPU, Apache-2.0 Nano/Small) e `YOLOXOnnxDetector` (ONNX Runtime CPU/CoreML, Apache-2.0) + filtragem por máscara de gramado.
- `tracking.py`: `ByteTrackPlayerTracker` (via `roboflow/trackers`, Apache-2.0), emissão de `MissingObservation`, diagnóstico de saltos e `UniformTeamClassifier` (CIELAB + k-NN anti-outlier para goleiro + K-Means determinístico + suporte a `unknown` e `manual_overrides`).
- `calibration.py`: pontos canônicos FIFA (`105 m × 68 m`), homografia manual DLT/LM, `DynamicFieldCalibrator` com máscara anti-jogadores e anti-overlays de TV, fluxo óptico piramidal bidirecional Lucas-Kanade + fallback ORB + USAC_MAGSAC, validador geométrico (condicionamento SVD, inversão projetiva, área orientada, salto máximo de câmera) e detector de cortes de cena (correlação de histograma HSV + MAD).
- `contracts.py`: schema Pydantic v2 `v1.0.0` com validações cruzadas de integridade (`unavailable` não pode carregar coordenadas; `observed` exige coordenadas e homografia válida).
- `pipeline.py`: orquestrador de execução ponta a ponta e gerador de vídeos anotados com minimapa 2D.
- `benchmark.py`: cálculo de Precision, Recall, F1, IDF1, HOTA-proxy, ID switches, precisão de equipes, erro espacial em metros (mediana e p90) e cobertura temporal.

### 3.2 `poc/viewer/src/`
- `types/contract.ts`: espelho estrito TypeScript do contrato `v1.0.0` e validador em runtime.
- `components/Pitch3D.tsx`: campo FIFA 105×68m parametrizado com traves e marcações oficiais.
- `components/Players3D.tsx`: marcadores estilizados com distinção por equipe, anel de confiança/fonte (`observed`/`estimated`/`manually_corrected`), bola filtrada ao campo e trajetórias reais interrompidas em oclusões/indisponibilidade.
- `components/TacticalScene.tsx`: cena Three.js / R3F com `OrbitControls`, presets de câmera e medidor real de FPS WebGL.
- `App.tsx`: sincronização contínua `<video>` ↔ cena 3D com medição de erro de sincronização em ms, timeline com faixas de status de calibração e telemetria lateral.

---

## 4. Decisões Arquiteturais (ADRs da Fase 0)

- **ADR-01 — RF-DETR Small (Apache-2.0, MPS) como detector primário da PoC**: nos testes reais sobre 308 frames 1080p em Apple M1, superou YOLOX-S e YOLOX-M em velocidade (6,13 fps vs 3,48/1,51 fps), recall em jogadores distantes na linha lateral superior e detecção da bola, mantendo pico de RAM em ~891 MiB.
- **ADR-02 — `roboflow/trackers` (Apache-2.0) para ByteTrack**: `supervision 0.34.1` desacoplou os trackers para o pacote oficial `trackers`, mantendo licença permissiva Apache-2.0 e compatibilidade nativa com `sv.Detections` em Python 3.11 arm64.
- **ADR-03 — Normalização CFR 30 fps via FFmpeg antes da análise**: gravações de tela (ReplayKit/QuickTime) usam taxa de quadros variável (VFR), o que quebraria o mapeamento `frame_index ↔ video.currentTime` no navegador. A normalização para 30 fps CFR garante erro de sincronização abaixo de 1 frame (< 34 ms).
- **ADR-04 — Classificação de equipes agregada por `track_id` em CIELAB com proteção k-NN**: operar sobre a mediana CIELAB do torso ao longo do track elimina oscilações frame-a-frame e o filtro k-NN impede que goleiros com uniformes únicos distorçam os centróides K-Means das duas equipes de linha.
- **ADR-05 — Política *fail-closed* na calibração espacial**: qualquer corte de cena, falha de rastreamento de features ou homografia mal condicionada força `status = "unavailable"` e zera projeções métricas, impedindo que a cena 3D exiba dados fictícios ou corrompidos.
