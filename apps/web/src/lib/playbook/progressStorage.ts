import { z } from "zod";
import {
  PLAYBOOK_CHAPTER_META,
  PlaybookChapterKeySchema,
  type PlaybookChapterKey,
} from "@ginga/contracts";
import { saveRecentActivity } from "@/lib/continuity";

export const PLAYBOOK_PROGRESS_STORAGE_KEY = "ginga.playbook.progress.v1";
export const PLAYBOOK_PROGRESS_V2_STORAGE_KEY = "ginga.playbook.progress.v2";
export const PLAYBOOK_CATALOG_FILTER_KEY = "ginga.playbook.catalog-filters.v1";

export const PlaybookLessonProgressSchema = z.object({
  version: z.literal(1),
  slug: z.string().min(1),
  stepIndex: z.number().int().min(0).max(3),
  timeMs: z.number().min(0),
  updatedAtIso: z.string().datetime(),
});
export type PlaybookLessonProgress = z.infer<typeof PlaybookLessonProgressSchema>;

export const PlaybookLessonProgressV2Schema = z.object({
  version: z.literal(2),
  slug: z.string().min(1),
  chapter: PlaybookChapterKeySchema,
  stepIndex: z.number().int().min(0).max(3),
  timeMs: z.number().min(0),
  updatedAtIso: z.string().datetime(),
});
export type PlaybookLessonProgressV2 = z.infer<
  typeof PlaybookLessonProgressV2Schema
>;

const ProgressMapV1Schema = z.record(z.string(), PlaybookLessonProgressSchema);
const ProgressMapV2Schema = z.record(z.string(), PlaybookLessonProgressV2Schema);

function readProgressMapV1(): Record<string, PlaybookLessonProgress> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(PLAYBOOK_PROGRESS_STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    const result = ProgressMapV1Schema.safeParse(parsed);
    if (!result.success) {
      return {};
    }
    return result.data;
  } catch {
    return {};
  }
}

function readProgressMapV2(): Record<string, PlaybookLessonProgressV2> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(PLAYBOOK_PROGRESS_V2_STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    const result = ProgressMapV2Schema.safeParse(parsed);
    if (!result.success) {
      window.localStorage.removeItem(PLAYBOOK_PROGRESS_V2_STORAGE_KEY);
      return {};
    }
    return result.data;
  } catch {
    return {};
  }
}

/**
 * Lê progresso da aula em v2. Caso exista apenas registro legado em
 * `ginga.playbook.progress.v1`, migra em memória e grava em v2 posicionando
 * no Capítulo 2 (`mechanism`) preservando etapa e tempo válidos (inclusive `0`),
 * sem nunca apagar v1.
 */
export function readPlaybookLessonProgress(
  slug: string
): PlaybookLessonProgressV2 | null {
  const mapV2 = readProgressMapV2();
  const existingV2 = mapV2[slug];
  if (existingV2) {
    return existingV2;
  }

  const mapV1 = readProgressMapV1();
  const legacyV1 = mapV1[slug];
  if (!legacyV1) {
    return null;
  }

  const migrated: PlaybookLessonProgressV2 = {
    version: 2,
    slug: legacyV1.slug,
    chapter: "mechanism",
    stepIndex: Math.max(0, Math.min(3, Math.trunc(legacyV1.stepIndex))),
    timeMs: Math.max(0, Math.round(legacyV1.timeMs)),
    updatedAtIso: legacyV1.updatedAtIso,
  };

  try {
    mapV2[slug] = migrated;
    window.localStorage.setItem(
      PLAYBOOK_PROGRESS_V2_STORAGE_KEY,
      JSON.stringify(mapV2)
    );
  } catch {
    // storage opcional; v1 continua intacto
  }

  return migrated;
}

/**
 * Grava progresso da aula em `ginga.playbook.progress.v2` (sem apagar `v1`) e
 * sincroniza com `saveRecentActivity` usando ID estável `playbook:${slug}` e
 * destino `/playbook/${slug}`. Deve ser chamado apenas na aula completa (nunca
 * na prévia do catálogo nem a cada quadro).
 */
export function savePlaybookLessonProgress(params: {
  slug: string;
  title: string;
  team: string;
  period: string;
  chapter?: PlaybookChapterKey;
  stepIndex: number;
  timeMs: number;
}): boolean {
  if (typeof window === "undefined") return false;
  const nowIso = new Date().toISOString();
  const chapter: PlaybookChapterKey = params.chapter ?? "mechanism";
  const safeStep = Math.max(0, Math.min(3, Math.trunc(params.stepIndex)));
  const entry: PlaybookLessonProgressV2 = {
    version: 2,
    slug: params.slug,
    chapter,
    stepIndex: safeStep,
    timeMs: Math.max(0, Math.round(params.timeMs)),
    updatedAtIso: nowIso,
  };

  const validated = PlaybookLessonProgressV2Schema.safeParse(entry);
  if (!validated.success) return false;

  let persisted = false;
  try {
    const map = readProgressMapV2();
    map[params.slug] = validated.data;
    window.localStorage.setItem(
      PLAYBOOK_PROGRESS_V2_STORAGE_KEY,
      JSON.stringify(map)
    );
    persisted = true;
  } catch {
    persisted = false;
  }

  const meta = PLAYBOOK_CHAPTER_META[chapter];
  const globalStep = meta.stepOffset + safeStep + 1;

  saveRecentActivity({
    id: `playbook:${params.slug}`,
    module: "playbook",
    title: params.title,
    subtitle: `${params.team} (${params.period}) · Cap. ${meta.number}/3 · Passo ${globalStep}/12`,
    updatedAtIso: nowIso,
    href: `/playbook/${params.slug}`,
    statusLabel: `Passo ${globalStep}/12`,
  });

  return persisted;
}
