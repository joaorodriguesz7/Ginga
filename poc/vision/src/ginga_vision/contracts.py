"""Etapa 0.5 — Contrato de dados versionado (v1.0.0) do GINGA Vision."""

from __future__ import annotations

from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Literal

from pydantic import BaseModel, Field, model_validator

SCHEMA_VERSION = "1.0.0"

PositionSource = Literal["observed", "estimated", "manually_corrected", "unavailable"]
CalibrationStatus = Literal["valid", "degraded", "unavailable"]
CalibrationMethod = Literal[
    "manual_reference",
    "dynamic_homography",
    "keyframe_reanchored",
    "none",
]
TeamId = Literal["team_a", "team_b", "referee", "goalkeeper", "unknown"]
TeamSource = Literal["auto", "manual_override", "unknown"]
EntityRole = Literal["player", "goalkeeper", "referee", "unknown"]
MissingReason = Literal["out_of_frame_or_occluded", "detector_miss", "track_lost"]


class Point2D(BaseModel):
    x: float
    y: float


class BBoxPx(BaseModel):
    x1: float
    y1: float
    x2: float
    y2: float

    @model_validator(mode="after")
    def validate_bounds(self) -> "BBoxPx":
        if self.x2 <= self.x1 or self.y2 <= self.y1:
            raise ValueError("Bounding box inválida: x2 > x1 e y2 > y1 são obrigatórios.")
        return self


class VideoMetadata(BaseModel):
    clip_id: str
    source_filename: str
    width: int = Field(gt=0)
    height: int = Field(gt=0)
    fps: float = Field(gt=0)
    frame_count: int = Field(ge=0)
    duration_s: float = Field(ge=0)
    is_constant_frame_rate: bool = True
    preprocessing_notes: str = ""


class PitchSpec(BaseModel):
    length_m: float = 105.0
    width_m: float = 68.0
    origin: Literal["top_left", "bottom_left", "center"] = "top_left"
    x_axis_description: str = "0m (linha de fundo esquerda) -> 105m (linha de fundo direita)"
    y_axis_description: str = "0m (linha lateral superior na câmera principal) -> 68m (linha lateral inferior)"


class ModelVersions(BaseModel):
    software_version: str = "0.1.0"
    detector_name: str
    detector_variant: str
    detector_backend: str
    detector_license: str
    tracker_name: str
    tracker_version: str
    team_classifier_version: str
    calibration_method: str


class TeamDefinition(BaseModel):
    team_id: TeamId
    label: str
    display_color_hex: str
    source: Literal["auto_clustered", "manually_labeled", "system_default"] = "system_default"
    sample_count: int = 0


class FrameCalibrationState(BaseModel):
    status: CalibrationStatus
    method: CalibrationMethod
    reprojection_error_px: float | None = Field(default=None, ge=0.0)
    inlier_count: int | None = Field(default=None, ge=0)
    inlier_ratio: float | None = Field(default=None, ge=0.0, le=1.0)
    condition_number: float | None = Field(default=None, ge=0.0)
    scene_cut_detected: bool = False
    homography_img_to_pitch: list[list[float]] | None = None
    failure_reason: str | None = None

    @model_validator(mode="after")
    def validate_consistency(self) -> "FrameCalibrationState":
        if self.status == "unavailable":
            if self.homography_img_to_pitch is not None:
                raise ValueError("Calibração 'unavailable' não deve expor homografia ativa.")
        else:
            if self.homography_img_to_pitch is None:
                raise ValueError("Calibração 'valid' ou 'degraded' exige matriz homográfica 3x3.")
            if len(self.homography_img_to_pitch) != 3 or any(
                len(row) != 3 for row in self.homography_img_to_pitch
            ):
                raise ValueError("Matriz homográfica deve ter dimensões 3x3.")
        return self


class PlayerObservation(BaseModel):
    track_id: str
    role: EntityRole = "player"
    team_id: TeamId = "unknown"
    team_confidence: float = Field(default=0.0, ge=0.0, le=1.0)
    team_source: TeamSource = "unknown"
    detection_confidence: float | None = Field(default=None, ge=0.0, le=1.0)
    bbox_px: BBoxPx | None = None
    foot_point_px: Point2D | None = None
    position_pitch_m: Point2D | None = None
    position_source: PositionSource
    availability_reason: str | None = None

    @model_validator(mode="after")
    def validate_position_integrity(self) -> "PlayerObservation":
        if self.position_source == "unavailable" and self.position_pitch_m is not None:
            raise ValueError("Posição com position_source='unavailable' deve ter position_pitch_m=None.")
        if self.position_source in ("observed", "estimated", "manually_corrected") and self.position_pitch_m is None:
            raise ValueError(
                f"Posição com position_source='{self.position_source}' exige position_pitch_m preenchido."
            )
        return self


class MissingObservation(BaseModel):
    track_id: str
    last_seen_frame: int = Field(ge=0)
    frames_missing: int = Field(ge=1)
    reason: MissingReason = "out_of_frame_or_occluded"


class BallObservation(BaseModel):
    detection_confidence: float | None = Field(default=None, ge=0.0, le=1.0)
    bbox_px: BBoxPx | None = None
    position_pitch_m: Point2D | None = None
    position_source: PositionSource = "unavailable"
    availability_reason: str | None = None


class FrameObservation(BaseModel):
    frame_index: int = Field(ge=0)
    timestamp_ms: float = Field(ge=0.0)
    calibration: FrameCalibrationState
    players: list[PlayerObservation] = Field(default_factory=list)
    missing_observations: list[MissingObservation] = Field(default_factory=list)
    ball: BallObservation | None = None


class CalibrationSegmentSummary(BaseModel):
    start_frame: int = Field(ge=0)
    end_frame: int = Field(ge=0)
    status: CalibrationStatus
    frame_count: int = Field(ge=1)
    reason: str | None = None


class ManualCorrectionRecord(BaseModel):
    target_type: Literal["team", "position", "calibration"]
    track_id: str | None = None
    frame_index: int | None = None
    applied_value: dict[str, Any]
    note: str = ""


class GingaVisionArtifact(BaseModel):
    schema_version: str = Field(default=SCHEMA_VERSION)
    generated_at_utc: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    video: VideoMetadata
    pitch: PitchSpec = Field(default_factory=PitchSpec)
    models: ModelVersions
    teams: list[TeamDefinition] = Field(default_factory=list)
    calibration_segments: list[CalibrationSegmentSummary] = Field(default_factory=list)
    manual_corrections: list[ManualCorrectionRecord] = Field(default_factory=list)
    frames: list[FrameObservation] = Field(default_factory=list)

    def save_json(self, path: Path) -> None:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(self.model_dump_json(indent=2), encoding="utf-8")

    @classmethod
    def load_json(cls, path: Path) -> "GingaVisionArtifact":
        return cls.model_validate_json(path.read_text(encoding="utf-8"))

    @classmethod
    def export_json_schema(cls, path: Path) -> None:
        import json

        path.parent.mkdir(parents=True, exist_ok=True)
        schema = cls.model_json_schema()
        path.write_text(json.dumps(schema, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
