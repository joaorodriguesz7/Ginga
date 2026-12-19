# PROGRESS.md — GINGA (Fase 0: Validação Técnica)

Registro incremental de progresso por deltas verificados.

---

## 2026-12-19 — Início da Fase 0 e Etapa 0.1 (Auditoria do Ambiente)

### Concluído
- **Etapa 0.1 — Auditoria do ambiente**:
  - Máquina: MacBook Air **Apple M1** (`arm64`), 8 núcleos de CPU, **8 GiB de RAM unificada**, ~112 GiB livres em disco.
  - SO: macOS 27.2.1 (Darwin 27.2.0).
  - Runtimes instalados: Python `3.11.18` (Homebrew) + ambiente isolado `poc/vision/.venv`, FFmpeg `9.1`, Node.js `v26.13.0`, npm `11.20.0`.
  - Backends validados: PyTorch `2.16.0` (MPS disponível em execução nativa; CPU fallback no sandbox), ONNX Runtime `1.32.0` (`CoreMLExecutionProvider`, `CPUExecutionProvider`), OpenCV `5.1.0`, Supervision `0.34.1`, RF-DETR `1.13.2`, Pydantic `2.14.4`.
- **Inspeção e normalização do vídeo real fornecido pelo usuário**:
  - Origem: `Gravação de Tela 2026-12-19 às 16.52.40.mov` (17,54 s, 2864×1596 VFR, transmissão Premiere/ge — Cruzeiro x Palmeiras, Brasileirão 2026).
  - Segmentação verificada por inspeção quadro a quadro (removendo 24 px inferiores do Dock do macOS e normalizando para 1920×1080 30 fps CFR H.264):
    - `clip01_cru_pal_play1.mp4`: 10,27 s contínuos sem cortes (308 frames, `1º 23:41`–`23:51`, pan do círculo central à grande área esquerda).
    - `clip02_cru_pal_play2.mp4`: 5,17 s contínuos sem cortes (155 frames, `1º 26:14`–`26:19`, segunda jogada do meio-campo à área esquerda).
    - `clip03_cru_pal_with_cut.mp4`: 15,67 s (470 frames) contendo o corte real entre as jogadas (`23:51` → `26:14`) para validar invalidação de calibração.
  - Observação de escopo: o arquivo original possui 17,54 s totais (abaixo dos 30 s contínuos desejados), com saída de tela cheia aos ~15,8 s; os clipes reais extraídos serão usados integralmente sem loops artificiais e a limitação temporal será explicitada no relatório.
- **Pesquisa, auditoria de licenças e base da PoC**:
  - Criados `.gitignore`, `AGENTS.md`, `README.md`, `PROGRESS.md`, `docs/fase-0/PESQUISA.md`, `docs/fase-0/AUDITORIA-DE-DEPENDENCIAS.md`, `poc/vision/requirements.txt`, `poc/vision/pyproject.toml`, `poc/vision/README.md` e `poc/vision/src/ginga_vision/env_audit.py`.

### Próximo passo
- Etapa 0.2 — Implementar módulo de detecção (`detection.py`) e executar comparativo real RF-DETR vs YOLOX ONNX em `clip01_cru_pal_play1.mp4`.
