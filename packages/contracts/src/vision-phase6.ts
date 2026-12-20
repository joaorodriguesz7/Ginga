import { z } from "zod";
import {
  BBoxPxSchema,
  CalibrationStatusSchema,
  EntityRoleSchema,
  HomographyMatrixSchema,
  MissingObservationSchema,
  PitchSpecSchema,
  Point2DSchema,
  PositionSourceSchema,
  TeamIdSchema,
} from "./vision-v1";
import {
  ManualCorrectionAuditSchema,
  SimulationScenarioSchema,
} from "./vision-assisted";
import {
  FrameTimingPrecisionSchema,
  NormalizedPointSchema,
} from "./vision-mode1";

/**
 * Contratos aditivos da Fase 6 (v1.3.0) para os Modos 02 (Campo 3D) e 03 (Simulação).
 * Preserva integralmente `v1.0.0`, `v1.1.0` e `v1.2.0` e adiciona:
 * - Escopo complementar que admite `frame_index: null` e `timing_precision: "approximate"`
 *   sem jamais converter ausência em zero nem inventar índice com FPS presumido.
 * - Separação explícita entre pontos de ajuste (`fit`) e referências de controle
 *   independentes (`control`) excluídas do cálculo da homografia.
 * - Revisões espaciais imutáveis e cenários simulados vinculados à revisão exata
 *   (`base_revision_id`) sem remapeamento silencioso.
 */
export const VISION_PHASE6_CONTRACT_VERSION = "1.3.0" as const;

export const MomentSpatialScopeSchema = z.object({
  clip_id: z.string().min(1),
  clip_fingerprint_hex: z.string().regex(/^[a-f0-9]{32,64}$/),
  camera_shot_id: z.string().min(1),
  moment_id: z.string().min(1),
  revision_id: z.string().min(1),
  /** Nulo quando não confirmado pelo índice MP4/decodificador; nunca convertido para 0 */
  frame_index: z.number().int().min(0).nullable(),
  /** Tempo real efetivamente apresentado pelo vídeo congelado (ms) */
  presented_time_ms: z.number().min(0),
  timing_precision: FrameTimingPrecisionSchema,
  /** Hash leve de identidade visual do quadro congelado em memória (sem bytes do frame) */
  frame_identity_hash: z.string().min(8).nullable().default(null),
  /** Quando verdadeiro, exige reconfirmação visual ao reabrir antes de reutilizar a geometria */
  requires_reconfirmation_on_reopen: z.boolean().default(false),
});
export type MomentSpatialScope = z.infer<typeof MomentSpatialScopeSchema>;

export const PitchCorrespondenceRoleSchema = z.enum(["fit", "control"]);
export type PitchCorrespondenceRole = z.infer<
  typeof PitchCorrespondenceRoleSchema
>;

export const PitchReferenceCorrespondenceSchema = z.object({
  correspondence_id: z.string().min(1),
  landmark_id: z.string().min(1),
  label: z.string().min(1),
  /** `fit` entra no cálculo DLT/SVD; `control` é excluído do cálculo para validação independente */
  role: PitchCorrespondenceRoleSchema.default("fit"),
  image_norm: NormalizedPointSchema,
  image_px: Point2DSchema,
  pitch_m: Point2DSchema,
  confirmed_by_user: z.boolean().default(true),
});
export type PitchReferenceCorrespondence = z.infer<
  typeof PitchReferenceCorrespondenceSchema
>;

export const CorrespondenceResidualSchema = z.object({
  correspondence_id: z.string().min(1),
  landmark_id: z.string().min(1),
  label: z.string().min(1),
  role: PitchCorrespondenceRoleSchema,
  error_m: z.number().min(0),
  roundtrip_error_px: z.number().min(0),
});
export type CorrespondenceResidual = z.infer<
  typeof CorrespondenceResidualSchema
>;

export const SupportBoundsMetersSchema = z.object({
  min_x: z.number(),
  max_x: z.number(),
  min_y: z.number(),
  max_y: z.number(),
});
export type SupportBoundsMeters = z.infer<typeof SupportBoundsMetersSchema>;

export const CalibrationQualityReportSchema = z.object({
  fit_pair_count: z.number().int().min(0),
  control_pair_count: z.number().int().min(0),
  fit_residuals_m: z.array(CorrespondenceResidualSchema).default([]),
  fit_max_error_m: z.number().min(0).nullable().default(null),
  fit_median_error_m: z.number().min(0).nullable().default(null),
  control_residuals_m: z.array(CorrespondenceResidualSchema).default([]),
  control_max_error_m: z.number().min(0).nullable().default(null),
  control_median_error_m: z.number().min(0).nullable().default(null),
  control_well_distributed: z.boolean().default(false),
  condition_number: z.number().min(0).nullable().default(null),
  roundtrip_max_error_px: z.number().min(0).nullable().default(null),
  support_bounds_m: SupportBoundsMetersSchema.nullable().default(null),
  scale_confirmed_by_user: z.boolean().default(false),
  visual_overlay_confirmed: z.boolean().default(false),
  pitch_model_note: z
    .string()
    .default(
      "Modelo de referência 105 × 68 m (origem no canto superior esquerdo); dimensões reais do gramado só são assumidas mediante confirmação."
    ),
  metric_eligibility_reason: z.string().nullable().default(null),
});
export type CalibrationQualityReport = z.infer<
  typeof CalibrationQualityReportSchema
>;

export const MomentSpatialPlayerOriginSchema = z.enum([
  "accepted_detection",
  "corrected_detection",
  "manual_placement",
]);
export type MomentSpatialPlayerOrigin = z.infer<
  typeof MomentSpatialPlayerOriginSchema
>;

export const MomentSpatialPlayerSchema = z
  .object({
    /** Chave estável local ao momento; quando `source_track_id` é nulo, nunca alega identidade temporal */
    local_player_key: z.string().min(1),
    source_detection_id: z.string().nullable().default(null),
    source_track_id: z.string().nullable().default(null),
    team_id: TeamIdSchema.default("unknown"),
    role: EntityRoleSchema.default("player"),
    label: z.string().min(1),
    origin: MomentSpatialPlayerOriginSchema,
    /** Observação visual em pixels intrínsecos do vídeo (contato com o chão / pés) */
    foot_point_px: Point2DSchema,
    bbox_px: BBoxPxSchema.nullable().default(null),
    /** Projeção espacial estritamente separada da detecção visual */
    position_pitch_m: Point2DSchema.nullable(),
    position_source: PositionSourceSchema,
    in_supported_area: z.boolean().default(false),
    uncertainty_reason: z.string().nullable().default(null),
  })
  .superRefine((p, ctx) => {
    if (p.position_source === "unavailable" && p.position_pitch_m !== null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Atleta com position_source='unavailable' deve ter position_pitch_m=null.",
      });
    }
    if (p.position_source !== "unavailable" && p.position_pitch_m === null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Atleta com posição disponível exige position_pitch_m válido.",
      });
    }
  });
export type MomentSpatialPlayer = z.infer<typeof MomentSpatialPlayerSchema>;

export const MomentSpatialRevisionSchema = z
  .object({
    schema_version: z.literal(VISION_PHASE6_CONTRACT_VERSION),
    revision_id: z.string().min(1),
    created_at_utc: z.string().min(1),
    updated_at_utc: z.string().min(1),
    scope: MomentSpatialScopeSchema,
    pitch: PitchSpecSchema.default({
      length_m: 105,
      width_m: 68,
      origin: "top_left",
    }),
    left_goal_label: z.string().min(1).default("Gol esquerdo (x = 0 m)"),
    right_goal_label: z.string().min(1).default("Gol direito (x = 105 m)"),
    status: CalibrationStatusSchema,
    homography_img_to_pitch: HomographyMatrixSchema.nullable(),
    homography_pitch_to_img: HomographyMatrixSchema.nullable(),
    correspondences: z.array(PitchReferenceCorrespondenceSchema).default([]),
    quality: CalibrationQualityReportSchema,
    players: z.array(MomentSpatialPlayerSchema).default([]),
    missing_observations: z.array(MissingObservationSchema).default([]),
    spatial_correction_history: z
      .array(ManualCorrectionAuditSchema)
      .default([]),
    invalidated_reason: z.string().nullable().default(null),
  })
  .superRefine((rev, ctx) => {
    if (rev.status === "unavailable" && rev.homography_img_to_pitch !== null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Revisão espacial indisponível não pode expor homografia ativa.",
      });
    }
    if (
      (rev.status === "valid" || rev.status === "degraded") &&
      (rev.homography_img_to_pitch === null || rev.homography_pitch_to_img === null)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Revisão 'valid' ou 'degraded' exige homografia direta e inversa.",
      });
    }
  });
export type MomentSpatialRevision = z.infer<typeof MomentSpatialRevisionSchema>;

/* --- Modo 03: Simulação Independente com Sequência Editável --- */

export const VisionSimulationActionSchema = z
  .object({
    action_id: z.string().min(1),
    order: z.number().int().min(0),
    kind: z.enum(["move", "pass"]),
    actor_id: z.string().min(1),
    start_ms: z.number().min(0),
    duration_ms: z.number().positive(),
    /** Para `move`: sequência de pontos [origem, ...intermediários, destino] */
    waypoints_m: z.array(Point2DSchema).default([]),
    /** Para `pass`: destino e estilo */
    to_pitch_m: Point2DSchema.nullable().default(null),
    pass_style: z
      .enum(["ground", "lofted", "through_ball"])
      .nullable()
      .default(null),
    label: z.string().max(80).default(""),
  })
  .superRefine((act, ctx) => {
    if (act.kind === "move" && act.waypoints_m.length < 2) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Ação 'move' exige ao menos 2 pontos em waypoints_m.",
      });
    }
    if (act.kind === "pass" && act.to_pitch_m === null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Ação 'pass' exige to_pitch_m definido.",
      });
    }
  });
export type VisionSimulationAction = z.infer<
  typeof VisionSimulationActionSchema
>;

export const VisionSimulationRecordSchema = z.object({
  schema_version: z.literal(VISION_PHASE6_CONTRACT_VERSION),
  simulation_id: z.string().min(1),
  base_clip_id: z.string().min(1),
  base_camera_shot_id: z.string().min(1),
  base_moment_id: z.string().min(1),
  /** Revisão espacial exata sobre a qual a hipótese foi criada (nunca remapeada silenciosamente) */
  base_revision_id: z.string().min(1),
  base_calibration_status: z.enum(["valid", "degraded"]),
  base_scale_validated: z.boolean(),
  metric_measurements_allowed: z.boolean(),
  base_support_bounds_m: SupportBoundsMetersSchema.nullable().default(null),
  left_goal_label: z.string().min(1).default("Gol esquerdo (x = 0 m)"),
  right_goal_label: z.string().min(1).default("Gol direito (x = 105 m)"),
  updated_at_utc: z.string().min(1),
  is_simulation: z.literal(true),
  mutates_original_data: z.literal(false),
  /** Cenário base compatível com `v1.1.0` (`createSimulationFromMoment`, `moveSimulatedActor`, `addSimulatedPass`) */
  scenario: SimulationScenarioSchema,
  /** Sequência temporal editável com suporte a ações simultâneas */
  actions: z.array(VisionSimulationActionSchema).default([]),
});
export type VisionSimulationRecord = z.infer<
  typeof VisionSimulationRecordSchema
>;
