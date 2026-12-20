"""Contratos Pydantic v2 estritos do GINGA Vision Engine (v1.2.0).

Espelha `packages/contracts/src/vision-mode1.ts` e preserva rigorosamente a
separação entre observações em pixels 2D e coordenadas métricas do campo:
sem calibração válida no Modo 01, `position_pitch_m` é sempre `None` e
`position_source` é sempre `"unavailable"`.
"""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

VISION_MODE1_CONTRACT_VERSION = "1.2.0"

TeamId = Literal["team_a", "team_b", "goalkeeper", "referee", "unknown"]
TeamSource = Literal["auto", "manual_override", "unknown"]
EntityRole = Literal["player", "goalkeeper", "referee", "ball", "unknown"]
FrameTimingPrecision = Literal["exact_rvfc", "mp4_index", "approximate"]
EngineHealthState = Literal["available", "degraded", "offline", "error"]
Detection2DReviewStatus = Literal[
    "pending",
    "confirmed",
    "reclassified",
    "adjusted",
    "rejected",
    "manual_added",
]


class StrictContractModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


class BBoxPx(StrictContractModel):
    x1: float = Field(ge=0)
    y1: float = Field(ge=0)
    x2: float = Field(ge=0)
    y2: float = Field(ge=0)

    @model_validator(mode="after")
    def validate_bounds(self) -> "BBoxPx":
        if self.x2 <= self.x1 or self.y2 <= self.y1:
            raise ValueError("BBoxPx exige x2 > x1 e y2 > y1.")
        return self


class Point2D(StrictContractModel):
    x: float
    y: float


class MissingObservation(StrictContractModel):
    track_id: str = Field(min_length=1)
    last_seen_frame: int = Field(ge=0)
    frames_missing: int = Field(ge=1)
    reason: Literal["out_of_frame_or_occluded", "detector_miss"] = (
        "out_of_frame_or_occluded"
    )


class AssistedDetection2D(StrictContractModel):
    detection_id: str = Field(min_length=1)
    track_id: str | None = None
    role: EntityRole = "player"
    team_id: TeamId = "unknown"
    team_confidence: float = Field(default=0.0, ge=0.0, le=1.0)
    team_source: TeamSource = "unknown"
    detection_confidence: float | None = Field(default=None, ge=0.0, le=1.0)
    bbox_px: BBoxPx
    foot_point_px: Point2D
    position_pitch_m: Literal[None] = None
    position_source: Literal["unavailable"] = "unavailable"
    availability_reason: str = Field(
        default="uncalibrated_mode1_pixel_only", min_length=1
    )
    review_status: Detection2DReviewStatus = "pending"
    origin: Literal["auto_detector", "manual_user"] = "auto_detector"


class EngineCapabilities(StrictContractModel):
    detect_moment: bool
    track_segment: bool
    team_classification: bool


class EngineCapabilitiesReport(StrictContractModel):
    schema_version: Literal["1.2.0"] = VISION_MODE1_CONTRACT_VERSION
    status: EngineHealthState
    engine_version: str = Field(min_length=1)
    device: Literal["mps", "cpu", "unavailable"]
    weights_present: bool
    weights_label: str = Field(min_length=1)
    detector_name: str = Field(min_length=1)
    tracker_name: str = Field(min_length=1)
    max_clip_bytes: int = Field(gt=0)
    max_segment_duration_s: float = Field(gt=0)
    capabilities: EngineCapabilities
    degraded_reason: str | None = None


class DetectMomentResponse(StrictContractModel):
    schema_version: Literal["1.2.0"] = VISION_MODE1_CONTRACT_VERSION
    job_id: str = Field(min_length=1)
    clip_id: str = Field(min_length=1)
    camera_shot_id: str = Field(min_length=1)
    moment_id: str = Field(min_length=1)
    timestamp_ms: float = Field(ge=0)
    frame_index: int | None = Field(default=None, ge=0)
    timing_precision: FrameTimingPrecision = "approximate"
    video_width: int = Field(gt=0)
    video_height: int = Field(gt=0)
    backend_used: str = Field(min_length=1)
    inference_ms: float = Field(ge=0)
    raw_detections: list[AssistedDetection2D]
    detections: list[AssistedDetection2D]
    warnings: list[str] = Field(default_factory=list)


class CameraCutEvent(StrictContractModel):
    frame_index: int = Field(ge=0)
    timestamp_ms: float = Field(ge=0)
    previous_camera_shot_id: str = Field(min_length=1)
    new_camera_shot_id: str = Field(min_length=1)
    tracks_reset_count: int = Field(ge=0)


class TrackSegmentFrame(StrictContractModel):
    frame_index: int = Field(ge=0)
    timestamp_ms: float = Field(ge=0)
    camera_shot_id: str = Field(min_length=1)
    detections: list[AssistedDetection2D]
    missing_observations: list[MissingObservation] = Field(default_factory=list)


class TrackSegmentResponse(StrictContractModel):
    schema_version: Literal["1.2.0"] = VISION_MODE1_CONTRACT_VERSION
    job_id: str = Field(min_length=1)
    clip_id: str = Field(min_length=1)
    start_ms: float = Field(ge=0)
    end_ms: float = Field(ge=0)
    video_width: int = Field(gt=0)
    video_height: int = Field(gt=0)
    backend_used: str = Field(min_length=1)
    processing_ms: float = Field(ge=0)
    camera_cuts: list[CameraCutEvent] = Field(default_factory=list)
    frames: list[TrackSegmentFrame]
    warnings: list[str] = Field(default_factory=list)


class EngineJobStatus(StrictContractModel):
    job_id: str = Field(min_length=1)
    kind: Literal["detect_moment", "track_segment"]
    status: Literal["queued", "running", "completed", "cancelled", "failed"]
    progress_pct: float = Field(ge=0, le=100)
    message: str = ""
    error: str | None = None
    result_moment: DetectMomentResponse | None = None
    result_segment: TrackSegmentResponse | None = None
