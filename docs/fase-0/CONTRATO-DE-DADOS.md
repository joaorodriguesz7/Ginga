# Contrato de Dados Versionado — GINGA Vision (`v1.0.0`)

## 1. Objetivo

Definir um formato estruturado, versionado e validado em runtime (Pydantic v2 no pipeline Python e tipos estritos no visualizador TypeScript) que desacopla o motor de visão computacional (`poc/vision`) da camada de reconstrução tática 3D (`poc/viewer`).

O contrato foi desenhado sob o princípio de **integridade observacional**: toda coordenada exportada informa explicitamente sua origem e confiabilidade, jamais mascarando ausência de detecção, oclusão ou falha de calibração espacial.

O JSON Schema formal gerado automaticamente a partir do modelo Pydantic é exportado em [`docs/fase-0/schema-v1.0.0.json`](schema-v1.0.0.json).

---

## 2. Sistema de Coordenadas do Campo

O plano tático adota o padrão métrico FIFA (`105,0 m × 68,0 m`):

- **Origem `(0, 0)`**: canto superior esquerdo visto a partir da câmera tática principal elevada.
- **Eixo X (`0,0` → `105,0 m`)**: comprimento do campo, da linha de fundo esquerda à linha de fundo direita (`52,5 m` = linha central).
- **Eixo Y (`0,0` → `68,0 m`)**: largura do campo, da linha lateral superior (oposta à câmera) à linha lateral inferior (`34,0 m` = centro do campo).
- **Plano vertical**: todas as posições representam a projeção do ponto de apoio dos pés sobre o plano do gramado ($Z = 0$). O contrato **não** alega reconstrução de pose corporal 3D nem altura exata de saltos.

---

## 3. Taxonomia de Origem das Posições (`position_source`)

| Valor | Significado | Regra de Validação |
| :--- | :--- | :--- |
| `observed` | Jogador detectado no frame atual e projetado com calibração espacial em estado `valid`. | `position_pitch_m` obrigatório. |
| `estimated` | Jogador detectado no frame atual, porém projetado sob calibração `degraded` (ex.: propagação dinâmica longa com risco de deriva ou poucos inliers). | `position_pitch_m` obrigatório; `availability_reason` explica a degradação. |
| `manually_corrected` | Posição ajustada explicitamente por revisão humana e auditada em `manual_corrections`. | `position_pitch_m` obrigatório. |
| `unavailable` | Calibração `unavailable` (ex.: após corte de câmera ou falha geométrica) ou projeção fora dos limites físicos do gramado. | `position_pitch_m` **obrigatoriamente `null`**. |

Jogadores que estavam ativos em frames recentes, mas não foram observados no frame atual (oclusão total, saída de enquadramento ou falha do detector), **não recebem coordenadas inventadas** — são listados separadamente em `frames[i].missing_observations`.

---

## 4. Estrutura Raiz (`GingaVisionArtifact`)

```json
{
  "schema_version": "1.0.0",
  "generated_at_utc": "2026-12-19T20:30:00+00:00",
  "video": {
    "clip_id": "clip01_cru_pal_play1_assisted",
    "source_filename": "clip01_cru_pal_play1.mp4",
    "width": 1920,
    "height": 1080,
    "fps": 30.0,
    "frame_count": 308,
    "duration_s": 10.267,
    "is_constant_frame_rate": true,
    "preprocessing_notes": "..."
  },
  "pitch": {
    "length_m": 105.0,
    "width_m": 68.0,
    "origin": "top_left"
  },
  "models": {
    "software_version": "0.1.0",
    "detector_name": "RF-DETR",
    "detector_variant": "rf-detr-small",
    "detector_backend": "torch:mps",
    "detector_license": "Apache-2.0 (código e pesos Nano/Small)",
    "tracker_name": "trackers.ByteTrackTracker",
    "tracker_version": "2.7.1",
    "team_classifier_version": "uniform-cielab-kmeans-v1.0",
    "calibration_method": "manual-anchor+masked-lk-ransac-homography-v1.0"
  },
  "teams": [
    {
      "team_id": "team_a",
      "label": "Equipe A (auto)",
      "display_color_hex": "#2F56B0",
      "source": "auto_clustered",
      "sample_count": 10
    }
  ],
  "calibration_segments": [
    {
      "start_frame": 0,
      "end_frame": 307,
      "status": "valid",
      "frame_count": 308,
      "reason": null
    }
  ],
  "manual_corrections": [],
  "frames": [
    {
      "frame_index": 0,
      "timestamp_ms": 0.0,
      "calibration": {
        "status": "valid",
        "method": "manual_reference",
        "reprojection_error_px": 3.21,
        "inlier_count": 6,
        "inlier_ratio": 1.0,
        "condition_number": 3.45,
        "scene_cut_detected": false,
        "homography_img_to_pitch": [[...], [...], [...]],
        "failure_reason": null
      },
      "players": [
        {
          "track_id": "trk_001",
          "role": "player",
          "team_id": "team_a",
          "team_confidence": 0.89,
          "team_source": "auto",
          "detection_confidence": 0.86,
          "bbox_px": { "x1": 100.0, "y1": 200.0, "x2": 150.0, "y2": 320.0 },
          "foot_point_px": { "x": 125.0, "y": 320.0 },
          "position_pitch_m": { "x": 52.5, "y": 34.0 },
          "position_source": "observed",
          "availability_reason": null
        }
      ],
      "missing_observations": [],
      "ball": null
    }
  ]
}
```

---

## 5. Política de Versionamento

- **MAJOR (`X.0.0`)**: alterações incompatíveis no sistema de coordenadas, remoção/renomeação de campos obrigatórios ou mudança na semântica de `position_source`.
- **MINOR (`1.X.0`)**: adição retrocompatível de campos opcionais (ex.: número da camisa via OCR ou vetor de velocidade estimado em fases futuras).
- **PATCH (`1.0.X`)**: refinamentos de documentação ou restrições auxiliares sem quebra de leitura.
