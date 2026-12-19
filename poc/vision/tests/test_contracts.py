"""Testes unitários do contrato de dados versionado (Etapa 0.5)."""

from __future__ import annotations

from pathlib import Path

import pytest
from pydantic import ValidationError

from ginga_vision.contracts import (
    SCHEMA_VERSION,
    FrameCalibrationState,
    FrameObservation,
    GingaVisionArtifact,
    ModelVersions,
    PlayerObservation,
    Point2D,
    VideoMetadata,
)


def test_unavailable_position_must_not_have_coordinates() -> None:
    with pytest.raises(ValidationError):
        PlayerObservation(
            track_id="trk_001",
            position_pitch_m=Point2D(x=10.0, y=20.0),
            position_source="unavailable",
        )


def test_observed_position_requires_coordinates() -> None:
    with pytest.raises(ValidationError):
        PlayerObservation(
            track_id="trk_001",
            position_pitch_m=None,
            position_source="observed",
        )


def test_calibration_unavailable_forbids_homography() -> None:
    with pytest.raises(ValidationError):
        FrameCalibrationState(
            status="unavailable",
            method="none",
            homography_img_to_pitch=[[1.0, 0.0, 0.0], [0.0, 1.0, 0.0], [0.0, 0.0, 1.0]],
        )


def test_artifact_roundtrip_and_schema_export(tmp_path: Path) -> None:
    art = GingaVisionArtifact(
        video=VideoMetadata(
            clip_id="clip_test",
            source_filename="test.mp4",
            width=1920,
            height=1080,
            fps=30.0,
            frame_count=1,
            duration_s=0.033,
        ),
        models=ModelVersions(
            detector_name="YOLOX",
            detector_variant="yolox_s",
            detector_backend="onnxruntime:CPUExecutionProvider",
            detector_license="Apache-2.0",
            tracker_name="supervision.ByteTrack",
            tracker_version="0.34.1",
            team_classifier_version="uniform-cielab-kmeans-v1.0",
            calibration_method="manual-anchor+masked-lk-ransac-homography-v1.0",
        ),
        frames=[
            FrameObservation(
                frame_index=0,
                timestamp_ms=0.0,
                calibration=FrameCalibrationState(
                    status="valid",
                    method="manual_reference",
                    homography_img_to_pitch=[[0.05, 0.0, 0.0], [0.0, 0.05, 0.0], [0.0, 0.0, 1.0]],
                ),
                players=[
                    PlayerObservation(
                        track_id="trk_001",
                        team_id="team_a",
                        team_confidence=0.92,
                        team_source="auto",
                        detection_confidence=0.88,
                        position_pitch_m=Point2D(x=52.5, y=34.0),
                        position_source="observed",
                    )
                ],
            )
        ],
    )

    out_json = tmp_path / "artifact.json"
    art.save_json(out_json)
    loaded = GingaVisionArtifact.load_json(out_json)
    assert loaded.schema_version == SCHEMA_VERSION
    assert loaded.frames[0].players[0].position_pitch_m == Point2D(x=52.5, y=34.0)

    schema_path = tmp_path / "schema.json"
    GingaVisionArtifact.export_json_schema(schema_path)
    assert schema_path.exists()
    assert "GingaVisionArtifact" in schema_path.read_text(encoding="utf-8")
