export type PositionSource =
  | 'observed'
  | 'estimated'
  | 'manually_corrected'
  | 'unavailable';

export type CalibrationStatus = 'valid' | 'degraded' | 'unavailable';

export type CalibrationMethod =
  | 'manual_reference'
  | 'dynamic_homography'
  | 'keyframe_reanchored'
  | 'none';

export type TeamId = 'team_a' | 'team_b' | 'referee' | 'goalkeeper' | 'unknown';
export type TeamSource = 'auto' | 'manual_override' | 'unknown';
export type EntityRole = 'player' | 'goalkeeper' | 'referee' | 'unknown';

export interface Point2D {
  x: number;
  y: number;
}

export interface BBoxPx {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface VideoMetadata {
  clip_id: string;
  source_filename: string;
  width: number;
  height: number;
  fps: number;
  frame_count: number;
  duration_s: number;
  is_constant_frame_rate: boolean;
  preprocessing_notes: string;
}

export interface PitchSpec {
  length_m: number;
  width_m: number;
  origin: 'top_left' | 'bottom_left' | 'center';
  x_axis_description: string;
  y_axis_description: string;
}

export interface ModelVersions {
  software_version: string;
  detector_name: string;
  detector_variant: string;
  detector_backend: string;
  detector_license: string;
  tracker_name: string;
  tracker_version: string;
  team_classifier_version: string;
  calibration_method: string;
}

export interface TeamDefinition {
  team_id: TeamId;
  label: string;
  display_color_hex: string;
  source: 'auto_clustered' | 'manually_labeled' | 'system_default';
  sample_count: number;
}

export interface FrameCalibrationState {
  status: CalibrationStatus;
  method: CalibrationMethod;
  reprojection_error_px: number | null;
  inlier_count: number | null;
  inlier_ratio: number | null;
  condition_number: number | null;
  scene_cut_detected: boolean;
  homography_img_to_pitch: number[][] | null;
  failure_reason: string | null;
}

export interface PlayerObservation {
  track_id: string;
  role: EntityRole;
  team_id: TeamId;
  team_confidence: number;
  team_source: TeamSource;
  detection_confidence: number | null;
  bbox_px: BBoxPx | null;
  foot_point_px: Point2D | null;
  position_pitch_m: Point2D | null;
  position_source: PositionSource;
  availability_reason: string | null;
}

export interface MissingObservation {
  track_id: string;
  last_seen_frame: number;
  frames_missing: number;
  reason: 'out_of_frame_or_occluded' | 'detector_miss' | 'track_lost';
}

export interface BallObservation {
  detection_confidence: number | null;
  bbox_px: BBoxPx | null;
  position_pitch_m: Point2D | null;
  position_source: PositionSource;
  availability_reason: string | null;
}

export interface FrameObservation {
  frame_index: number;
  timestamp_ms: number;
  calibration: FrameCalibrationState;
  players: PlayerObservation[];
  missing_observations: MissingObservation[];
  ball: BallObservation | null;
}

export interface CalibrationSegmentSummary {
  start_frame: number;
  end_frame: number;
  status: CalibrationStatus;
  frame_count: number;
  reason: string | null;
}

export interface GingaVisionArtifact {
  schema_version: string;
  generated_at_utc: string;
  video: VideoMetadata;
  pitch: PitchSpec;
  models: ModelVersions;
  teams: TeamDefinition[];
  calibration_segments: CalibrationSegmentSummary[];
  frames: FrameObservation[];
}

export function isValidArtifact(data: unknown): data is GingaVisionArtifact {
  if (!data || typeof data !== 'object') return false;
  const obj = data as Record<string, unknown>;
  return (
    typeof obj.schema_version === 'string' &&
    typeof obj.video === 'object' &&
    Array.isArray(obj.frames)
  );
}
