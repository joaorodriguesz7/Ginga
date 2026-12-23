import { z } from "zod";

export const PLAYBOOK_PITCH_LENGTH_M = 105;
export const PLAYBOOK_PITCH_WIDTH_M = 68;

export const PlaybookCollectionSchema = z.enum(["world", "brasileirao"]);
export type PlaybookCollection = z.infer<typeof PlaybookCollectionSchema>;

export const PlaybookPhaseSchema = z.enum([
  "construcao",
  "ataque",
  "defesa",
  "pressao",
  "transicao",
]);
export type PlaybookPhase = z.infer<typeof PlaybookPhaseSchema>;

export const PLAYBOOK_PHASE_LABELS: Record<PlaybookPhase, string> = {
  construcao: "Construção",
  ataque: "Ataque",
  defesa: "Defesa",
  pressao: "Pressão",
  transicao: "Transição",
};

const HttpsUrlSchema = z
  .string()
  .url()
  .refine((u) => u.startsWith("https://"), {
    message: "Fonte deve utilizar protocolo HTTPS.",
  });

function parsePeriodYears(period: string): [number, number] | null {
  const matches = period.match(/\d{4}/g);
  if (!matches || matches.length === 0) return null;
  const start = Number(matches[0]);
  const end = Number(matches[matches.length - 1]);
  if (!Number.isInteger(start) || !Number.isInteger(end)) return null;
  return [start, end];
}

export const PlaybookLessonSchema = z
  .object({
    slug: z.string().regex(/^[a-z0-9-]+$/),
    collection: PlaybookCollectionSchema,
    rank: z.number().int().min(1).max(10).optional(),
    team: z.string().trim().min(1),
    period: z.string().trim().min(4),
    coach: z.string().trim().min(1),
    title: z.string().trim().min(1),
    phase: PlaybookPhaseSchema,
    question: z.string().trim().min(1),
    steps: z.tuple([
      z.string().trim().min(1),
      z.string().trim().min(1),
      z.string().trim().min(1),
      z.string().trim().min(1),
    ]),
    risk: z.string().trim().min(1),
    sources: z.array(HttpsUrlSchema).min(1),
  })
  .superRefine((lesson, ctx) => {
    const years = parsePeriodYears(lesson.period);
    if (!years || years[0] < 1970 || years[1] > 2026 || years[0] > years[1]) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Período fora do escopo 1970–2026: ${lesson.period}`,
      });
    }
    if (lesson.collection === "brasileirao" && lesson.rank === undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Aula '${lesson.slug}' do Brasileirão exige rank de 1 a 10.`,
      });
    }
    if (lesson.collection === "world" && lesson.rank !== undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Aula mundial '${lesson.slug}' não deve possuir rank do Brasileirão.`,
      });
    }
  });
export type PlaybookLesson = z.infer<typeof PlaybookLessonSchema>;

export const PlaybookCatalogSchema = z
  .object({
    version: z.literal(1),
    language: z.literal("pt-BR"),
    scope: z.tuple([z.literal(1970), z.literal(2026)]),
    editorialNote: z.string().trim().min(1),
    lessons: z.array(PlaybookLessonSchema).length(30),
  })
  .superRefine((catalog, ctx) => {
    const slugs = new Set<string>();
    let worldCount = 0;
    const brRanks = new Set<number>();

    for (const lesson of catalog.lessons) {
      if (slugs.has(lesson.slug)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Slug duplicado no catálogo: ${lesson.slug}`,
        });
      }
      slugs.add(lesson.slug);
      if (lesson.collection === "world") {
        worldCount++;
      } else if (lesson.rank !== undefined) {
        if (brRanks.has(lesson.rank)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `Rank duplicado no Brasileirão: ${lesson.rank}`,
          });
        }
        brRanks.add(lesson.rank);
      }
    }

    if (worldCount !== 20) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Esperado 20 aulas mundiais, encontrado ${worldCount}.`,
      });
    }
    if (brRanks.size !== 10) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Esperado 10 ranks únicos (1..10) no Brasileirão, encontrado ${brRanks.size}.`,
      });
    }
  });
export type PlaybookCatalog = z.infer<typeof PlaybookCatalogSchema>;

/* --- Contratos do Motor de Cenas 2D (105 × 68 m) --- */

export const PitchCoordSchema = z.object({
  x: z.number().min(0).max(PLAYBOOK_PITCH_LENGTH_M),
  y: z.number().min(0).max(PLAYBOOK_PITCH_WIDTH_M),
});
export type PitchCoord = z.infer<typeof PitchCoordSchema>;

export const SceneActorSchema = z.object({
  id: z.string().min(1),
  side: z.enum(["home", "away"]),
  number: z.string().min(1).max(3),
  label: z.string().max(18).optional(),
  role: z.enum(["gk", "outfield"]).default("outfield"),
});
export type SceneActor = z.infer<typeof SceneActorSchema>;

export const SceneBallActionSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("carry"),
    carrierId: z.string().min(1),
  }),
  z.object({
    kind: z.literal("pass"),
    fromActorId: z.string().min(1),
    toActorId: z.string().min(1),
    startFrac: z.number().min(0).max(0.85).default(0.2),
    endFrac: z.number().min(0.15).max(1).default(0.88),
    curveOffsetY: z.number().min(-14).max(14).default(0),
  }),
  z.object({
    kind: z.literal("interception"),
    fromActorId: z.string().min(1),
    interceptorId: z.string().min(1),
    startFrac: z.number().min(0).max(0.85).default(0.22),
    endFrac: z.number().min(0.15).max(1).default(0.86),
    curveOffsetY: z.number().min(-14).max(14).default(0),
  }),
]);
export type SceneBallAction = z.infer<typeof SceneBallActionSchema>;

export const SceneDrawingSchema = z.object({
  id: z.string().min(1),
  kind: z.enum(["pass", "run", "pressure"]),
  from: PitchCoordSchema,
  to: PitchCoordSchema,
  curveOffsetY: z.number().min(-14).max(14).default(0),
  label: z.string().max(42).optional(),
});
export type SceneDrawing = z.infer<typeof SceneDrawingSchema>;

export const SceneZoneSchema = z.object({
  x: z.number().min(0).max(PLAYBOOK_PITCH_LENGTH_M),
  y: z.number().min(0).max(PLAYBOOK_PITCH_WIDTH_M),
  width: z.number().positive().max(PLAYBOOK_PITCH_LENGTH_M),
  height: z.number().positive().max(PLAYBOOK_PITCH_WIDTH_M),
  label: z.string().min(1).max(40),
});
export type SceneZone = z.infer<typeof SceneZoneSchema>;

export const SceneStepSchema = z.object({
  durationMs: z.number().int().min(1200).max(8000),
  endPositions: z.record(z.string(), PitchCoordSchema),
  ball: SceneBallActionSchema,
  drawings: z.array(SceneDrawingSchema).min(1),
  decisiveZone: SceneZoneSchema,
});
export type SceneStep = z.infer<typeof SceneStepSchema>;

export const PlaybookSceneSchema = z.object({
  slug: z.string().min(1),
  isReducedClip: z.boolean(),
  scopeNote: z.string().min(1),
  contextSummary: z.string().min(1),
  glossaryTip: z
    .object({
      term: z.string().min(1),
      explanation: z.string().min(1),
    })
    .optional(),
  homeColor: z.string().min(4),
  awayColor: z.string().min(4),
  actors: z.array(SceneActorSchema).min(6),
  initialPositions: z.record(z.string(), PitchCoordSchema),
  steps: z.tuple([
    SceneStepSchema,
    SceneStepSchema,
    SceneStepSchema,
    SceneStepSchema,
  ]),
});
export type PlaybookScene = z.infer<typeof PlaybookSceneSchema>;

/* --- Contratos da Fase 4.1 (Complemento Plus, 3 Capítulos / 12 Passos e Fotos Verificadas) --- */

export const PlaybookChapterKeySchema = z.enum([
  "preparation",
  "mechanism",
  "response",
]);
export type PlaybookChapterKey = z.infer<typeof PlaybookChapterKeySchema>;

export const PLAYBOOK_CHAPTER_ORDER: readonly PlaybookChapterKey[] = [
  "preparation",
  "mechanism",
  "response",
] as const;

export const PLAYBOOK_CHAPTER_META: Record<
  PlaybookChapterKey,
  { number: 1 | 2 | 3; label: string; stepOffset: 0 | 4 | 8; stepRange: string }
> = {
  preparation: { number: 1, label: "Preparação", stepOffset: 0, stepRange: "1–4" },
  mechanism: { number: 2, label: "Mecanismo", stepOffset: 4, stepRange: "5–8" },
  response: { number: 3, label: "Resposta", stepOffset: 8, stepRange: "9–12" },
};

export const PlaybookQuoteAttributionSchema = z.enum([
  "reported_statement",
  "secondary_reproduction",
  "oral_history",
]);
export type PlaybookQuoteAttribution = z.infer<
  typeof PlaybookQuoteAttributionSchema
>;

export const PlaybookCoachQuoteSchema = z.object({
  author: z.string().trim().min(1),
  text: z.string().trim().min(1),
  translated: z.boolean(),
  context: z.string().trim().min(1),
  url: HttpsUrlSchema,
  attribution: PlaybookQuoteAttributionSchema,
});
export type PlaybookCoachQuote = z.infer<typeof PlaybookCoachQuoteSchema>;

export const PlaybookChapterScriptSchema = z.object({
  title: z.string().trim().min(1),
  steps: z.tuple([
    z.string().trim().min(1),
    z.string().trim().min(1),
    z.string().trim().min(1),
    z.string().trim().min(1),
  ]),
});
export type PlaybookChapterScript = z.infer<typeof PlaybookChapterScriptSchema>;

export const PlaybookPhotoCandidateSchema = z
  .object({
    status: z.enum(["candidate", "rights_pending"]),
    kind: z.string().trim().min(1),
    caption: z.string().trim().min(1),
    credit: z.string().trim().min(1),
    page: HttpsUrlSchema,
    licenseUrl: HttpsUrlSchema.nullable(),
    original: HttpsUrlSchema,
  })
  .nullable();
export type PlaybookPhotoCandidate = z.infer<typeof PlaybookPhotoCandidateSchema>;

export const PlaybookPlusEntrySchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/),
  headline: z.string().trim().min(1),
  formation: z.string().trim().min(1),
  summary: z.string().trim().min(1),
  principles: z.tuple([
    z.string().trim().min(1),
    z.string().trim().min(1),
    z.string().trim().min(1),
    z.string().trim().min(1),
  ]),
  watchFor: z.string().trim().min(1),
  preparation: PlaybookChapterScriptSchema,
  response: PlaybookChapterScriptSchema,
  coachQuote: PlaybookCoachQuoteSchema.nullable(),
  sources: z.object({
    analysis: z.array(HttpsUrlSchema).min(1),
    context: HttpsUrlSchema,
  }),
  photoCandidate: PlaybookPhotoCandidateSchema,
});
export type PlaybookPlusEntry = z.infer<typeof PlaybookPlusEntrySchema>;

export const PlaybookPlusCatalogSchema = z
  .array(PlaybookPlusEntrySchema)
  .length(30)
  .superRefine((entries, ctx) => {
    const seen = new Set<string>();
    for (const entry of entries) {
      if (seen.has(entry.slug)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Slug duplicado no complemento Plus: ${entry.slug}`,
        });
      }
      seen.add(entry.slug);
    }
  });
export type PlaybookPlusCatalog = z.infer<typeof PlaybookPlusCatalogSchema>;

export const PlaybookVerifiedPhotoSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/),
  src: z.string().startsWith("/images/playbook/"),
  srcSm: z.string().startsWith("/images/playbook/"),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  alt: z.string().trim().min(1),
  caption: z.string().trim().min(1),
  author: z.string().trim().min(1).optional(),
  sourceUrl: HttpsUrlSchema.optional(),
  license: z.string().trim().min(1).optional(),
  licenseUrl: HttpsUrlSchema.optional(),
  modifications: z.string().trim().min(1),
  focalPoint: z.string().trim().min(1),
});
export type PlaybookVerifiedPhoto = z.infer<typeof PlaybookVerifiedPhotoSchema>;

export const PlaybookPhotoManifestSchema = z.object({
  version: z.literal(1),
  approved: z.array(PlaybookVerifiedPhotoSchema),
  pending: z.array(
    z.object({
      slug: z.string().regex(/^[a-z0-9-]+$/),
      reason: z.string().trim().min(1),
    })
  ),
});
export type PlaybookPhotoManifest = z.infer<typeof PlaybookPhotoManifestSchema>;

export interface PlaybookLessonChapters {
  slug: string;
  preparation: PlaybookScene;
  mechanism: PlaybookScene;
  response: PlaybookScene;
}

export interface PlaybookEnrichedLesson {
  lesson: PlaybookLesson;
  indexNumber: number;
  plus: PlaybookPlusEntry;
  analysisSources: string[];
  contextSource: string;
  photo: PlaybookVerifiedPhoto | null;
}
