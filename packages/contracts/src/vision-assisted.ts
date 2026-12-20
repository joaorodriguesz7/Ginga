import { z } from "zod";
import {
  CalibrationStatusSchema,
  HomographyMatrixSchema,
  MissingObservationSchema,
  PitchSpecSchema,
  PlayerObservationSchema,
  Point2DSchema,
  TeamIdSchema,
} from "./vision-v1";

/**
 * Extensão retrocompatível (v1.1.0) para o escopo oficial reformulado do GINGA Vision:
 * - Modo 01: Vídeo (análise e edição manual resiliente)
 * - Modo 02: Campo 3D (calibração assistida por momento independente)
 * - Modo 03: Simulação (cenários hipotéticos estritamente separados dos dados originais)
 */
export const VISION_ASSISTED_CONTRACT_VERSION = "1.1.0" as const;

export const CalibrationScopeSchema = z.object({
  clip_id: z.string().min(1),
  camera_shot_id: z.string().min(1),
  moment_id: z.string().min(1),
  frame_index: z.number().int().min(0),
  timestamp_ms: z.number().min(0),
});
export type CalibrationScope = z.infer<typeof CalibrationScopeSchema>;

export const LandmarkCorrespondenceSchema = z.object({
  landmark_id: z.string().min(1),
  image_px: Point2DSchema,
  pitch_m: Point2DSchema,
  confirmed_by_user: z.boolean(),
});
export type LandmarkCorrespondence = z.infer<typeof LandmarkCorrespondenceSchema>;

export const MomentCalibrationSchema = z
  .object({
    scope: CalibrationScopeSchema,
    status: CalibrationStatusSchema,
    homography_img_to_pitch: HomographyMatrixSchema.nullable(),
    reprojection_error_m: z.number().min(0).nullable(),
    scale_validated: z.boolean(),
    geometry_validated: z.boolean(),
    correspondences: z.array(LandmarkCorrespondenceSchema),
    invalidated_reason: z.string().nullable().default(null),
  })
  .superRefine((cal, ctx) => {
    if (cal.status === "unavailable" && cal.homography_img_to_pitch !== null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Calibração indisponível não pode expor homografia ativa.",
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
    if (cal.status === "valid" && (!cal.scale_validated || !cal.geometry_validated)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Calibração 'valid' exige geometria e escala validadas.",
      });
    }
  });
export type MomentCalibration = z.infer<typeof MomentCalibrationSchema>;

export const ManualCorrectionAuditSchema = z.object({
  correction_id: z.string().min(1),
  created_at_utc: z.string().min(1),
  track_id: z.string().min(1),
  previous_source: z.enum([
    "observed",
    "estimated",
    "manually_corrected",
    "unavailable",
  ]),
  previous_position_pitch_m: Point2DSchema.nullable(),
  previous_team_id: TeamIdSchema,
  new_position_pitch_m: Point2DSchema.nullable(),
  new_team_id: TeamIdSchema,
  reason: z.string().min(1),
});
export type ManualCorrectionAudit = z.infer<typeof ManualCorrectionAuditSchema>;

export const AnalyzedMomentSchema = z.object({
  schema_version: z.literal(VISION_ASSISTED_CONTRACT_VERSION),
  moment_id: z.string().min(1),
  clip_id: z.string().min(1),
  camera_shot_id: z.string().min(1),
  frame_index: z.number().int().min(0),
  timestamp_ms: z.number().min(0),
  pitch: PitchSpecSchema.default({ length_m: 105, width_m: 68, origin: "top_left" }),
  calibration: MomentCalibrationSchema,
  players: z.array(PlayerObservationSchema),
  missing_observations: z.array(MissingObservationSchema).default([]),
  correction_history: z.array(ManualCorrectionAuditSchema).default([]),
});
export type AnalyzedMoment = z.infer<typeof AnalyzedMomentSchema>;

/**
 * Representação estritamente separada para cenários simulados (Modo 03).
 * Nunca compartilha o enum de procedência real (`observed`/`estimated`) nem muta o momento original.
 */
export const SimulatedActorSchema = z.object({
  actor_id: z.string().min(1),
  source_track_id: z.string().nullable(),
  team_id: TeamIdSchema,
  label: z.string().min(1),
  origin_pitch_m: Point2DSchema,
  simulated_pitch_m: Point2DSchema,
  path_waypoints_m: z.array(Point2DSchema).default([]),
  is_hypothesis: z.literal(true),
});
export type SimulatedActor = z.infer<typeof SimulatedActorSchema>;

export const SimulatedPassSchema = z.object({
  pass_id: z.string().min(1),
  from_actor_id: z.string().min(1),
  to_pitch_m: Point2DSchema,
  style: z.enum(["ground", "lofted", "through_ball"]).default("ground"),
});
export type SimulatedPass = z.infer<typeof SimulatedPassSchema>;

export const SimulationScenarioSchema = z.object({
  schema_version: z.literal(VISION_ASSISTED_CONTRACT_VERSION),
  scenario_id: z.string().min(1),
  base_moment_id: z.string().min(1),
  title: z.string().min(1),
  hypothesis_note: z.string().default(""),
  created_at_utc: z.string().min(1),
  is_simulation: z.literal(true),
  mutates_original_data: z.literal(false),
  actors: z.array(SimulatedActorSchema),
  passes: z.array(SimulatedPassSchema).default([]),
});
export type SimulationScenario = z.infer<typeof SimulationScenarioSchema>;

export const EngineHealthStateSchema = z.enum([
  "available",
  "degraded",
  "offline",
  "error",
]);
export type EngineHealthState = z.infer<typeof EngineHealthStateSchema>;
