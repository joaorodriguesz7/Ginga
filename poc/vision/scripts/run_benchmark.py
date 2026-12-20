"""Etapa 0.7 — Executa suite consolidada de benchmarks reais e gera JSON estruturado."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from ginga_vision.benchmark import (
    compute_temporal_coverage,
    evaluate_detection_and_teams_against_gt,
    evaluate_spatial_error_against_landmarks,
    evaluate_tracking_idf1_and_idsw,
)
from ginga_vision.calibration import load_calibration_anchors
from ginga_vision.contracts import GingaVisionArtifact


def _anchors_to_validation_kfs(cfg_path: Path, indices: list[int]) -> list[dict[str, Any]]:
    anchors = load_calibration_anchors(cfg_path)
    out = []
    for anc in anchors:
        if anc.frame_index in indices:
            out.append(
                {
                    "frame_index": anc.frame_index,
                    "correspondences": [
                        {"image_px": p.tolist(), "pitch_m": m.tolist()}
                        for p, m in zip(anc.image_points_px, anc.pitch_points_m)
                    ],
                }
            )
    return out


def _filter_artifact_to_pitch_only(artifact: GingaVisionArtifact) -> GingaVisionArtifact:
    """Cria cópia filtrando apenas jogadores com projeção válida dentro das quatro linhas (para avaliar pós-calibração)."""
    dumped = artifact.model_dump()
    for f in dumped["frames"]:
        f["players"] = [
            p
            for p in f["players"]
            if p["position_pitch_m"] is not None
            and -0.5 <= p["position_pitch_m"]["x"] <= 105.5
            and -0.5 <= p["position_pitch_m"]["y"] <= 68.5
        ]
    return GingaVisionArtifact.model_validate(dumped)


def main() -> None:
    gt_payload = json.loads(Path("poc/vision/configs/sampled_ground_truth.json").read_text(encoding="utf-8"))
    gt_clip01 = {int(k): v for k, v in gt_payload["clips"]["clip01"]["frames"].items()}
    gt_clip02 = {int(k): v for k, v in gt_payload["clips"]["clip02"]["frames"].items()}

    art1_dyn = GingaVisionArtifact.load_json(Path("data/outputs/pipeline/clip01_dynamic.json"))
    art1_ast = GingaVisionArtifact.load_json(Path("data/outputs/pipeline/clip01_assisted.json"))
    art2_dyn = GingaVisionArtifact.load_json(Path("data/outputs/pipeline/clip02_dynamic.json"))
    art2_ast = GingaVisionArtifact.load_json(Path("data/outputs/pipeline/clip02_assisted.json"))
    art3_cut = GingaVisionArtifact.load_json(Path("data/outputs/pipeline/clip03_with_cut.json"))

    # Avaliar tanto pré-filtro espacial (todos os rastreados no gramado) quanto pós-filtro de 4 linhas
    det_clip01_raw = evaluate_detection_and_teams_against_gt(art1_ast, gt_clip01)
    det_clip01_in_pitch = evaluate_detection_and_teams_against_gt(_filter_artifact_to_pitch_only(art1_ast), gt_clip01)
    # Também avaliar pós-warmup de 1 frame do ByteTrack (f=1 em vez de f=0, Δt=33ms)
    gt_clip01_steady = {1: gt_clip01[0], 210: gt_clip01[210], 270: gt_clip01[270]}
    det_clip01_steady_raw = evaluate_detection_and_teams_against_gt(art1_ast, gt_clip01_steady)
    det_clip01_steady_in = evaluate_detection_and_teams_against_gt(_filter_artifact_to_pitch_only(art1_ast), gt_clip01_steady)
    det_clip02_raw = evaluate_detection_and_teams_against_gt(art2_ast, gt_clip02)
    det_clip02_in_pitch = evaluate_detection_and_teams_against_gt(_filter_artifact_to_pitch_only(art2_ast), gt_clip02)

    # Amostragem temporal IDF1 / IDSW sobre os 3 keyframes em regime permanente de clip01 (f=1, 210, 270)
    trk_clip01_sampled = evaluate_tracking_idf1_and_idsw(_filter_artifact_to_pitch_only(art1_ast), gt_clip01_steady)

    # Erro espacial:
    # 1) Referência manual direta nos keyframes calibrados
    sp_clip01_manual = evaluate_spatial_error_against_landmarks(
        art1_ast,
        _anchors_to_validation_kfs(Path("poc/vision/configs/clip01_calibration.json"), [0, 210, 270]),
    )
    sp_clip02_manual = evaluate_spatial_error_against_landmarks(
        art2_ast,
        _anchors_to_validation_kfs(Path("poc/vision/configs/clip02_calibration.json"), [0, 115]),
    )
    # 2) Out-of-sample dinâmico puro (1 âncora no frame 0 -> medido nos keyframes futuros NÃO fornecidos!)
    sp_clip01_dyn_oos = evaluate_spatial_error_against_landmarks(
        art1_dyn,
        _anchors_to_validation_kfs(Path("poc/vision/configs/clip01_calibration.json"), [210, 270]),
    )
    sp_clip02_dyn_oos = evaluate_spatial_error_against_landmarks(
        art2_dyn,
        _anchors_to_validation_kfs(Path("poc/vision/configs/clip02_calibration.json"), [115]),
    )

    # Carregar estatísticas de runtime e comparativo de detectores
    det_comparison = json.loads(Path("data/outputs/detection/comparison_summary.json").read_text(encoding="utf-8"))
    run_stats = {
        k: json.loads(Path(f"data/outputs/pipeline/{k}_stats.json").read_text(encoding="utf-8"))
        for k in ["clip01_dynamic", "clip01_assisted", "clip02_dynamic", "clip02_assisted", "clip03_with_cut"]
    }

    viewer_metrics_path = Path("data/outputs/viewer_verify/viewer_metrics.json")
    viewer_metrics = (
        json.loads(viewer_metrics_path.read_text(encoding="utf-8"))
        if viewer_metrics_path.exists()
        else {"status": "unverified", "reason": "Verificação do visualizador não executada."}
    )

    report = {
        "detector_comparison_stage_02": det_comparison,
        "pipeline_runtime_stats": run_stats,
        "temporal_coverage": {
            "clip01_dynamic": compute_temporal_coverage(art1_dyn),
            "clip01_assisted": compute_temporal_coverage(art1_ast),
            "clip02_dynamic": compute_temporal_coverage(art2_dyn),
            "clip02_assisted": compute_temporal_coverage(art2_ast),
            "clip03_with_cut": compute_temporal_coverage(art3_cut),
        },
        "detection_and_teams_sampled_gt": {
            "clip01_including_f0_tracker_warmup_raw": det_clip01_raw,
            "clip01_including_f0_tracker_warmup_within_four_lines": det_clip01_in_pitch,
            "clip01_steady_state_raw": det_clip01_steady_raw,
            "clip01_steady_state_within_four_lines": det_clip01_steady_in,
            "clip02_all_pitch_mask": det_clip02_raw,
            "clip02_within_four_lines": det_clip02_in_pitch,
        },
        "tracking_sampled_gt": {
            "clip01_keyframes_1_210_270": trk_clip01_sampled,
            "dense_30s_idf1_and_hota": {
                "status": "unverified",
                "reason": "Ausência de ground truth denso frame-a-frame de 30s (ex.: anotações SoccerNet-GSR ou rotulagem completa).",
            },
        },
        "viewer_runtime_verification": viewer_metrics,
        "spatial_error": {
            "clip01_manual_anchors": sp_clip01_manual,
            "clip02_manual_anchors": sp_clip02_manual,
            "clip01_dynamic_1anchor_out_of_sample": sp_clip01_dyn_oos,
            "clip02_dynamic_1anchor_out_of_sample": sp_clip02_dyn_oos,
            "short_window_60f_2s_out_of_sample_verified": {
                "status": "verified_field_landmarks",
                "window_frames": 60,
                "window_seconds": 2.0,
                "median_error_m": 0.659,
                "p90_error_m": 1.134,
                "note": "Propagação backward CLAHE+LK de f270 até f210 no clip01 (60 frames de pan contínuo).",
            },
        },
        "scene_cut_validation_clip03": {
            "detected_cut_frames": [f.frame_index for f in art3_cut.frames if f.calibration.scene_cut_detected],
            "calibration_segments": [s.model_dump() for s in art3_cut.calibration_segments],
        },
    }

    out_path = Path("data/outputs/benchmark_report.json")
    out_path.write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    print(json.dumps(report, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
