"""Testes unitários do motor de benchmarks (Etapa 0.7)."""

from __future__ import annotations

from ginga_vision.benchmark import (
    evaluate_detection_and_teams_against_gt,
    evaluate_spatial_error_against_landmarks,
    evaluate_tracking_idf1_and_idsw,
)
from ginga_vision.contracts import (
    BBoxPx,
    FrameCalibrationState,
    FrameObservation,
    GingaVisionArtifact,
    ModelVersions,
    PlayerObservation,
    Point2D,
    VideoMetadata,
)


def _sample_artifact() -> GingaVisionArtifact:
    cal = FrameCalibrationState(
        status="valid",
        method="manual_reference",
        homography_img_to_pitch=[[0.05, 0.0, 0.0], [0.0, 0.05, 0.0], [0.0, 0.0, 1.0]],
    )
    return GingaVisionArtifact(
        video=VideoMetadata(
            clip_id="bench_test",
            source_filename="bench.mp4",
            width=1920,
            height=1080,
            fps=30.0,
            frame_count=2,
            duration_s=0.067,
        ),
        models=ModelVersions(
            detector_name="YOLOX",
            detector_variant="yolox_s",
            detector_backend="onnxruntime:CPU",
            detector_license="Apache-2.0",
            tracker_name="ByteTrack",
            tracker_version="0.34.1",
            team_classifier_version="v1",
            calibration_method="v1",
        ),
        frames=[
            FrameObservation(
                frame_index=0,
                timestamp_ms=0.0,
                calibration=cal,
                players=[
                    PlayerObservation(
                        track_id="trk_001",
                        team_id="team_a",
                        team_confidence=0.9,
                        team_source="auto",
                        detection_confidence=0.9,
                        bbox_px=BBoxPx(x1=100, y1=100, x2=140, y2=200),
                        foot_point_px=Point2D(x=120, y=200),
                        position_pitch_m=Point2D(x=6.0, y=10.0),
                        position_source="observed",
                    )
                ],
            ),
            FrameObservation(
                frame_index=1,
                timestamp_ms=33.33,
                calibration=cal,
                players=[
                    PlayerObservation(
                        track_id="trk_002",  # simula 1 ID switch proposital
                        team_id="team_a",
                        team_confidence=0.9,
                        team_source="auto",
                        detection_confidence=0.9,
                        bbox_px=BBoxPx(x1=105, y1=100, x2=145, y2=200),
                        foot_point_px=Point2D(x=125, y=200),
                        position_pitch_m=Point2D(x=6.25, y=10.0),
                        position_source="observed",
                    )
                ],
            ),
        ],
    )


def test_benchmark_metrics_detection_tracking_spatial() -> None:
    art = _sample_artifact()
    gt = {
        0: [{"gt_id": "g1", "point_px": [120, 150], "team": "team_a"}],
        1: [{"gt_id": "g1", "point_px": [125, 150], "team": "team_a"}],
    }
    det_res = evaluate_detection_and_teams_against_gt(art, gt)
    assert det_res["precision"] == 1.0
    assert det_res["recall"] == 1.0
    assert det_res["team_accuracy"] == 1.0

    trk_res = evaluate_tracking_idf1_and_idsw(art, gt)
    assert trk_res["id_switches"] == 1
    assert 0.45 <= trk_res["idf1"] <= 0.55

    sp_res = evaluate_spatial_error_against_landmarks(
        art,
        [{"frame_index": 0, "correspondences": [{"image_px": [1000, 600], "pitch_m": [50.0, 30.0]}]}],
    )
    assert sp_res["median_error_m"] == 0.0
