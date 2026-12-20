import { z } from "zod";
import { saveRecentActivity } from "@/lib/continuity";

export const PLAYBOOK_PROGRESS_STORAGE_KEY = "ginga.playbook.progress.v1";
export const PLAYBOOK_CATALOG_FILTER_KEY = "ginga.playbook.catalog-filters.v1";

export const PlaybookLessonProgressSchema = z.object({
  version: z.literal(1),
  slug: z.string().min(1),
  stepIndex: z.number().int().min(0).max(3),
  timeMs: z.number().min(0),
  updatedAtIso: z.string().datetime(),
});
export type PlaybookLessonProgress = z.infer<typeof PlaybookLessonProgressSchema>;

const ProgressMapSchema = z.record(z.string(), PlaybookLessonProgressSchema);

function readProgressMap(): Record<string, PlaybookLessonProgress> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(PLAYBOOK_PROGRESS_STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    const result = ProgressMapSchema.safeParse(parsed);
    if (!result.success) {
      window.localStorage.removeItem(PLAYBOOK_PROGRESS_STORAGE_KEY);
      return {};
    }
    return result.data;
  } catch {
    return {};
  }
}

export function readPlaybookLessonProgress(
  slug: string
): PlaybookLessonProgress | null {
  const map = readProgressMap();
  return map[slug] ?? null;
}

/**
 * Grava progresso da aula em armazenamento local versionado e sincroniza com
 * `saveRecentActivity` usando ID estável `playbook:${slug}` e destino `/playbook/${slug}`.
 * Deve ser chamado apenas ao pausar, trocar etapa ou marcar retomada (nunca por quadro).
 */
export function savePlaybookLessonProgress(params: {
  slug: string;
  title: string;
  team: string;
  period: string;
  stepIndex: number;
  timeMs: number;
}): boolean {
  if (typeof window === "undefined") return false;
  const nowIso = new Date().toISOString();
  const entry: PlaybookLessonProgress = {
    version: 1,
    slug: params.slug,
    stepIndex: Math.max(0, Math.min(3, Math.trunc(params.stepIndex))),
    timeMs: Math.max(0, Math.round(params.timeMs)),
    updatedAtIso: nowIso,
  };

  const validated = PlaybookLessonProgressSchema.safeParse(entry);
  if (!validated.success) return false;

  let persisted = false;
  try {
    const map = readProgressMap();
    map[params.slug] = validated.data;
    window.localStorage.setItem(
      PLAYBOOK_PROGRESS_STORAGE_KEY,
      JSON.stringify(map)
    );
    persisted = true;
  } catch {
    persisted = false;
  }

  saveRecentActivity({
    id: `playbook:${params.slug}`,
    module: "playbook",
    title: params.title,
    subtitle: `${params.team} (${params.period}) · Etapa ${entry.stepIndex + 1}/4`,
    updatedAtIso: nowIso,
    href: `/playbook/${params.slug}`,
    statusLabel: `Etapa ${entry.stepIndex + 1}/4`,
  });

  return persisted;
}
