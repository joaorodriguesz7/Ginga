# GINGA Vision — PoC Python (Fase 0)

Pipeline isolado de validação técnica para visão computacional aplicada a transmissões profissionais de futebol.

## Instalação do Ambiente Virtual

```bash
python3.11 -m venv poc/vision/.venv
poc/vision/.venv/bin/pip install --upgrade pip
poc/vision/.venv/bin/pip install -r poc/vision/requirements.txt
```

## Módulos

- `ginga_vision.env_audit`: auditoria reproduzível de hardware, SO e backends (Etapa 0.1).
- `ginga_vision.detection`: abstração de detectores open source Apache-2.0 (`RF-DETR` via PyTorch MPS/CPU e `YOLOX` via ONNX Runtime) (Etapa 0.2).
- `ginga_vision.tracking`: rastreamento temporal ByteTrack, monitoramento de trocas de identidade e classificação de equipes por uniforme com suporte a `unknown` e correção manual (Etapa 0.3).
- `ginga_vision.calibration`: calibração espacial manual de referência, propagação dinâmica de homografia durante movimentação de câmera, detecção de cortes de cena e invalidação de transformações degeneradas (Etapa 0.4).
- `ginga_vision.contracts`: contrato de dados versionado (`v1.0.0`) com validação Pydantic e exportação de JSON Schema (Etapa 0.5).
- `ginga_vision.pipeline`: orquestrador streaming quadro a quadro.
- `ginga_vision.benchmark`: cálculo reproduzível de métricas (Precision, Recall, IDF1, HOTA, erro espacial, cobertura temporal, RAM RSS e FPS) (Etapa 0.7).

## Testes

```bash
PYTHONPATH=poc/vision/src poc/vision/.venv/bin/pytest -q poc/vision/tests
```
