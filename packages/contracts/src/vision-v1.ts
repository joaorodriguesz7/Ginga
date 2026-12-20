import { z } from "zod";

export const VISION_CONTRACT_V1_VERSION = "1.0.0" as const;

export const PositionSourceSchema = z.enum([
  "observed",
  "estimated",
  "manually_corrected",
  "unavailable",
]);
export type PositionSource = z.infer<typeof PositionSourceSchema>;

export const CalibrationStatusSchema = z.enum([
  "valid",
  "degraded",
  "unavailable",
]);
export type CalibrationStatus = z.infer<typeof CalibrationStatusSchema>;

export const CalibrationMethodSchema = z.enum([
  "manual_reference",
  "dynamic_homography",
  "keyframe_reanchored",
  "none",
]);
export type CalibrationMethod = z.infer<typeof CalibrationMethodSchema>;

export const TeamIdSchema = z.enum([
  "team_a",
  "team_b",
  "referee",
  "goalkeeper",
  "unknown",
]);
export type TeamId = z.infer<typeof TeamIdSchema>;

export const TeamSourceSchema = z.enum(["auto", "manual_override", "unknown"]);
export type TeamSource = z.infer<typeof TeamSourceSchema>;

export const EntityRoleSchema = z.enum([
  "player",
  "goalkeeper",
  "referee",
  "unknown",
]);
export type EntityRole = z.infer<typeof EntityRoleSchema>;

export const MissingReasonSchema = z.enum([
  "out_of_frame_or_occluded",
  "detector_miss",
  "track_lost",
]);
export type MissingReason = z.infer<typeof MissingReasonSchema>;

export const Point2DSchema = z.object({
  x: z.number().finite(),
  y: z.number().finite(),
});
export type Point2D = z.infer<typeof Point2DSchema>;

export const BBoxPxSchema = z
  .object({
    x1: z.number().finite(),
    y1: z.number().finite(),
    x2: z.number().finite(),
    y2: z.number().finite(),
  })
  .refine((b) => b.x2 > b.x1 && b.y2 > b.y1, {
    message: "Bounding box inválida: x2 > x1 e y2 > y1 são obrigatórios.",
  });
export type BBoxPx = z.infer<typeof BBoxPxSchema>;

export const PitchSpecSchema = z.object({
  length_m: z.number().positive().default(105.0),
  width_m: z.number().positive().default(68.0),
  origin: z.enum(["top_left", "bottom_left", "center"]).default("top_left"),
  x_axis_description: z.string().optional(),
  y_axis_description: z.string().optional(),
});
export type PitchSpec = z.infer<typeof PitchSpecSchema>;

export const HomographyMatrixSchema = z
  .array(z.array(z.number().finite()).length(3))
  .length(3);
export type HomographyMatrix = z.infer<typeof HomographyMatrixSchema>;

export const FrameCalibrationStateSchema = z
  .object({
    status: CalibrationStatusSchema,
    method: CalibrationMethodSchema,
    reprojection_error_px: z.number().min(0).nullable().optional(),
    inlier_count: z.number().int().min(0).nullable().optional(),
    inlier_ratio: z.number().min(0).max(1).nullable().optional(),
    condition_number: z.number().min(0).nullable().optional(),
    scene_cut_detected: z.boolean().default(false),
    homography_img_to_pitch: HomographyMatrixSchema.nullable().default(null),
    failure_reason: z.string().nullable().optional(),
  })
  .superRefine((cal, ctx) => {
    if (cal.status === "unavailable" && cal.homography_img_to_pitch !== null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Calibração 'unavailable' não deve expor homografia ativa.",
      });
    }
    if (
      (cal.status === "valid" || cal.status === "degraded") &&
      cal.homography_img_to_pitch === null
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Calibração 'valid' ou 'degraded' exige matriz homográfica 3x3.",
      });
    }
  });
export type FrameCalibrationState = z.infer<typeof FrameCalibrationStateSchema>;

export const PlayerObservationSchema = z
  .object({
    track_id: z.string().min(1),
    role: EntityRoleSchema.default("player"),
    team_id: TeamIdSchema.default("unknown"),
    team_confidence: z.number().min(0).max(1).default(0),
    team_source: TeamSourceSchema.default("unknown"),
    detection_confidence: z.number().min(0).max(1).nullable().optional(),
    bbox_px: BBoxPxSchema.nullable().optional(),
    foot_point_px: Point2DSchema.nullable().optional(),
    position_pitch_m: Point2DSchema.nullable().default(null),
    position_source: PositionSourceSchema,
    availability_reason: z.string().nullable().optional(),
  })
  .superRefine((obs, ctx) => {
    if (obs.position_source === "unavailable" && obs.position_pitch_m !== null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Posição 'unavailable' deve ter position_pitch_m=null.",
      });
    }
    if (
      obs.position_source !== "unavailable" &&
      obs.position_pitch_m === null
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Posição '${obs.position_source}' exige position_pitch_m preenchido.`,
      });
    }
  });
export type PlayerObservation = z.infer<typeof PlayerObservationSchema>;

export const MissingObservationSchema = z.object({
  track_id: z.string().min(1),
  last_seen_frame: z.number().int().min(0),
  frames_missing: z.number().int().min(1),
  reason: MissingReasonSchema.default("out_of_frame_or_occluded"),
});
export type MissingObservation = z.infer<typeof MissingObservationSchema>;

export const BallObservationSchema = z
  .object({
    detection_confidence: z.number().min(0).max(1).nullable().optional(),
    bbox_px: BBoxPxSchema.nullable().optional(),
    position_pitch_m: Point2DSchema.nullable().default(null),
    position_source: PositionSourceSchema.default("unavailable"),
    availability_reason: z.string().nullable().optional(),
  })
  .superRefine((obs, ctx) => {
    if (obs.position_source === "unavailable" && obs.position_pitch_m !== null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Bola 'unavailable' deve ter position_pitch_m=null.",
      });
    }
    if (obs.position_source !== "unavailable" && obs.position_pitch_m === null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Bola '${obs.position_source}' exige position_pitch_m preenchido.`,
      });
    }
  });
export type BallObservation = z.infer<typeof BallObservationSchema>;

export const FrameObservationSchema = z.object({
  frame_index: z.number().int().min(0),
  timestamp_ms: z.number().min(0),
  calibration: FrameCalibrationStateSchema,
  players: z.array(PlayerObservationSchema).default([]),
  missing_observations: z.array(MissingObservationSchema).default([]),
  ball: BallObservationSchema.nullable().optional(),
});
export type FrameObservation = z.infer<typeof FrameObservationSchema>;

export const GingaVisionArtifactV1Schema = z.object({
  schema_version: z.string().min(1),
  generated_at_utc: z.string().min(1),
  video: z.object({
    clip_id: z.string().min(1),
    source_filename: z.string().min(1),
    width: z.number().int().positive(),
    height: z.number().int().positive(),
    fps: z.number().positive(),
    frame_count: z.number().int().min(0),
    duration_s: z.number().min(0),
    is_constant_frame_rate: z.boolean().default(true),
    preprocessing_notes: z.string().default(""),
  }),
  pitch: PitchSpecSchema.default({ length_m: 105, width_m: 68, origin: "top_left" }),
  models: z.object({
    software_version: z.string().default("0.1.0"),
    detector_name: z.string().min(1),
    detector_variant: z.string().min(1),
    detector_backend: z.string().min(1),
    detector_license: z.string().min(1),
    tracker_name: z.string().min(1),
    tracker_version: z.string().min(1),
    team_classifier_version: z.string().min(1),
    calibration_method: z.string().min(1),
  }),
  teams: z.array(
    z.object({
      team_id: TeamIdSchema,
      label: z.string().min(1),
      display_color_hex: z.string().min(4),
      source: z.enum(["auto_clustered", "manually_labeled", "system_default"]),
      sample_count: z.number().int().min(0),
    })
  ),
  calibration_segments: z.array(
    z.object({
      start_frame: z.number().int().min(0),
      end_frame: z.number().int().min(0),
      status: CalibrationStatusSchema,
      frame_count: z.number().int().min(1),
      reason: z.string().nullable().optional(),
    })
  ),
  frames: z.array(FrameObservationSchema),
});
export type GingaVisionArtifactV1 = z.infer<typeof GingaVisionArtifactV1Schema>;
