import { z } from "zod";
import {
  BBoxPxSchema,
  EntityRoleSchema,
  MissingObservationSchema,
  Point2DSchema,
  TeamIdSchema,
  TeamSourceSchema,
} from "./vision-v1";
import { EngineHealthStateSchema } from "./vision-assisted";

/**
 * Contratos específicos do Modo 01 (Vídeo) — Fase 5.
 * Mantém v1.0.0 (`vision-v1.ts`) e v1.1.0 (`vision-assisted.ts`) intactos e
 * separa rigorosamente observações/correções em pixels 2D de medições métricas no campo.
 */
export const VISION_MODE1_CONTRACT_VERSION = "1.2.0" as const;

export const FrameTimingPrecisionSchema = z.enum([
  "exact_rvfc",
  "mp4_index",
  "approximate",
]);
export type FrameTimingPrecision = z.infer<typeof FrameTimingPrecisionSchema>;

export const NormalizedPointSchema = z.object({
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
});
export type NormalizedPoint = z.infer<typeof NormalizedPointSchema>;

export const ClipFingerprintSchema = z.object({
  sha256_prefix_hex: z.string().regex(/^[a-f0-9]{32,64}$/),
  size_bytes: z.number().int().positive(),
  duration_ms: z.number().min(0),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  mime_type: z.string().min(1),
});
export type ClipFingerprint = z.infer<typeof ClipFingerprintSchema>;

export const VideoAnnotationKindSchema = z.enum([
  "player_marker",
  "spotlight",
  "circle",
  "arrow",
  "pass_line",
  "compactness_polygon",
  "free_zone",
  "manual_trail",
  "selective_dimming",
  "text",
]);
export type VideoAnnotationKind = z.infer<typeof VideoAnnotationKindSchema>;

export const VideoAnnotationSchema = z
  .object({
    id: z.string().min(1),
    kind: VideoAnnotationKindSchema,
    /** Pertence ao instante/momento congelado por padrão */
    moment_id: z.string().nullable().default(null),
    /** Plano de câmera ao qual a anotação pertence (nunca cruza cortes) */
    camera_shot_id: z.string().min(1).default("shot_01"),
    /** Instante principal (ms) em que a anotação foi criada */
    timestamp_ms: z.number().min(0),
    /** Intervalo explícito opcional; se nulo, visível apenas no momento/instante associado */
    interval_ms: z
      .object({
        start_ms: z.number().min(0),
        end_ms: z.number().min(0),
      })
      .refine((i) => i.end_ms >= i.start_ms, {
        message: "Intervalo explícito exige end_ms >= start_ms.",
      })
      .nullable()
      .default(null),
    /** Dimensões úteis originais do vídeo no instante da criação */
    source_width_px: z.number().int().positive(),
    source_height_px: z.number().int().positive(),
    /** Geometria normalizada [0..1] relativa à imagem útil (excluindo barras pretas) */
    points: z.array(NormalizedPointSchema).min(1),
    radius_norm: z.number().min(0.005).max(0.5).optional(),
    color: z.string().min(4).default("#2F6BFF"),
    stroke_width: z.number().min(1).max(12).default(3),
    opacity: z.number().min(0.1).max(1).default(0.95),
    label: z.string().max(80).optional(),
    team_id: TeamIdSchema.optional(),
    created_at_utc: z.string().min(1),
  })
  .superRefine((ann, ctx) => {
    if (
      (ann.kind === "arrow" || ann.kind === "pass_line" || ann.kind === "free_zone") &&
      ann.points.length < 2
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Anotação '${ann.kind}' exige ao menos 2 pontos.`,
      });
    }
    if (ann.kind === "compactness_polygon" && ann.points.length < 3) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Polígono de compactação exige ao menos 3 vértices.",
      });
    }
  });
export type VideoAnnotation = z.infer<typeof VideoAnnotationSchema>;

/* --- Contrato 2D específico para detecção assistida e revisão (Bloco B) --- */

export const Detection2DReviewStatusSchema = z.enum([
  "pending",
  "confirmed",
  "reclassified",
  "adjusted",
  "rejected",
  "manual_added",
]);
export type Detection2DReviewStatus = z.infer<
  typeof Detection2DReviewStatusSchema
>;

export const AssistedDetection2DSchema = z.object({
  detection_id: z.string().min(1),
  /** Pode ser nulo no quadro zero / detecção pontual até confirmação pelo rastreador */
  track_id: z.string().min(1).nullable().default(null),
  role: EntityRoleSchema.default("player"),
  team_id: TeamIdSchema.default("unknown"),
  team_confidence: z.number().min(0).max(1).default(0),
  team_source: TeamSourceSchema.default("unknown"),
  detection_confidence: z.number().min(0).max(1).nullable().default(null),
  bbox_px: BBoxPxSchema,
  foot_point_px: Point2DSchema,
  /** Sem calibração válida no Modo 01, posição métrica é estritamente nula e indisponível */
  position_pitch_m: z.null().default(null),
  position_source: z.literal("unavailable").default("unavailable"),
  availability_reason: z
    .string()
    .min(1)
    .default("uncalibrated_mode1_pixel_only"),
  review_status: Detection2DReviewStatusSchema.default("pending"),
  origin: z.enum(["auto_detector", "manual_user"]).default("auto_detector"),
});
export type AssistedDetection2D = z.infer<typeof AssistedDetection2DSchema>;

export const Detection2DSnapshotSchema = z.object({
  team_id: TeamIdSchema,
  role: EntityRoleSchema,
  bbox_px: BBoxPxSchema,
  review_status: Detection2DReviewStatusSchema,
});
export type Detection2DSnapshot = z.infer<typeof Detection2DSnapshotSchema>;

export const Detection2DCorrectionAuditSchema = z.object({
  correction_id: z.string().min(1),
  created_at_utc: z.string().min(1),
  detection_id: z.string().min(1),
  action: z.enum([
    "confirm",
    "reclassify",
    "adjust_box",
    "reject",
    "add_manual",
  ]),
  origin: z.literal("manual_user"),
  before: Detection2DSnapshotSchema.nullable(),
  after: Detection2DSnapshotSchema,
  reason: z.string().min(1),
});
export type Detection2DCorrectionAudit = z.infer<
  typeof Detection2DCorrectionAuditSchema
>;

/* --- Contratos HTTP do serviço Python local (127.0.0.1) --- */

export const EngineCapabilitiesReportSchema = z.object({
  schema_version: z.literal(VISION_MODE1_CONTRACT_VERSION),
  status: EngineHealthStateSchema,
  engine_version: z.string().min(1),
  device: z.enum(["mps", "cpu", "unavailable"]),
  weights_present: z.boolean(),
  weights_label: z.string().min(1),
  detector_name: z.string().min(1),
  tracker_name: z.string().min(1),
  max_clip_bytes: z.number().int().positive(),
  max_segment_duration_s: z.number().positive(),
  capabilities: z.object({
    detect_moment: z.boolean(),
    track_segment: z.boolean(),
    team_classification: z.boolean(),
  }),
  degraded_reason: z.string().nullable().default(null),
});
export type EngineCapabilitiesReport = z.infer<
  typeof EngineCapabilitiesReportSchema
>;

export const DetectMomentResponseSchema = z.object({
  schema_version: z.literal(VISION_MODE1_CONTRACT_VERSION),
  job_id: z.string().min(1),
  clip_id: z.string().min(1),
  camera_shot_id: z.string().min(1),
  moment_id: z.string().min(1),
  timestamp_ms: z.number().min(0),
  /** Apenas quando confirmado pelo índice/decodificador; nunca inventado por FPS fixo */
  frame_index: z.number().int().min(0).nullable(),
  timing_precision: FrameTimingPrecisionSchema,
  video_width: z.number().int().positive(),
  video_height: z.number().int().positive(),
  backend_used: z.string().min(1),
  inference_ms: z.number().min(0),
  raw_detections: z.array(AssistedDetection2DSchema),
  detections: z.array(AssistedDetection2DSchema),
  warnings: z.array(z.string()).default([]),
});
export type DetectMomentResponse = z.infer<typeof DetectMomentResponseSchema>;

export const TrackSegmentFrameSchema = z.object({
  frame_index: z.number().int().min(0),
  timestamp_ms: z.number().min(0),
  camera_shot_id: z.string().min(1),
  detections: z.array(AssistedDetection2DSchema),
  missing_observations: z.array(MissingObservationSchema).default([]),
});
export type TrackSegmentFrame = z.infer<typeof TrackSegmentFrameSchema>;

export const CameraCutEventSchema = z.object({
  frame_index: z.number().int().min(0),
  timestamp_ms: z.number().min(0),
  previous_camera_shot_id: z.string().min(1),
  new_camera_shot_id: z.string().min(1),
  tracks_reset_count: z.number().int().min(0),
});
export type CameraCutEvent = z.infer<typeof CameraCutEventSchema>;

export const TrackSegmentResponseSchema = z.object({
  schema_version: z.literal(VISION_MODE1_CONTRACT_VERSION),
  job_id: z.string().min(1),
  clip_id: z.string().min(1),
  start_ms: z.number().min(0),
  end_ms: z.number().min(0),
  video_width: z.number().int().positive(),
  video_height: z.number().int().positive(),
  backend_used: z.string().min(1),
  processing_ms: z.number().min(0),
  camera_cuts: z.array(CameraCutEventSchema).default([]),
  frames: z.array(TrackSegmentFrameSchema),
  warnings: z.array(z.string()).default([]),
});
export type TrackSegmentResponse = z.infer<typeof TrackSegmentResponseSchema>;

export const EngineJobStatusSchema = z.object({
  job_id: z.string().min(1),
  kind: z.enum(["detect_moment", "track_segment"]),
  status: z.enum(["queued", "running", "completed", "cancelled", "failed"]),
  progress_pct: z.number().min(0).max(100),
  message: z.string().default(""),
  error: z.string().nullable().default(null),
  result_moment: DetectMomentResponseSchema.nullable().optional(),
  result_segment: TrackSegmentResponseSchema.nullable().optional(),
});
export type EngineJobStatus = z.infer<typeof EngineJobStatusSchema>;

/* --- Persistência local em IndexedDB (sem vídeo, frames ou object URLs) --- */

export const VisionMomentRecordSchema = z.object({
  moment_id: z.string().min(1),
  clip_id: z.string().min(1),
  camera_shot_id: z.string().min(1).default("shot_01"),
  title: z.string().trim().min(1).max(100),
  note: z.string().max(600).default(""),
  timestamp_ms: z.number().min(0),
  frame_index: z.number().int().min(0).nullable().default(null),
  timing_precision: FrameTimingPrecisionSchema.default("approximate"),
  created_at_utc: z.string().min(1),
  updated_at_utc: z.string().min(1),
  annotations: z.array(VideoAnnotationSchema).default([]),
  assisted_job_id: z.string().nullable().default(null),
  assisted_raw: z.array(AssistedDetection2DSchema).default([]),
  assisted_reviewed: z.array(AssistedDetection2DSchema).default([]),
  correction_history_2d: z.array(Detection2DCorrectionAuditSchema).default([]),
});
export type VisionMomentRecord = z.infer<typeof VisionMomentRecordSchema>;

export const VisionClipSessionSchema = z.object({
  schema_version: z.literal(1),
  clip_id: z.string().min(1),
  /** Apenas nome base sanitizado do arquivo, nunca caminho pessoal do sistema */
  display_name: z.string().min(1).max(180),
  fingerprint: ClipFingerprintSchema,
  updated_at_utc: z.string().min(1),
  moments: z.array(VisionMomentRecordSchema).default([]),
});
export type VisionClipSession = z.infer<typeof VisionClipSessionSchema>;
