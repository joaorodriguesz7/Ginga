import {
  PlaybookCatalogSchema,
  type PlaybookCatalog,
  type PlaybookCollection,
  type PlaybookLesson,
  type PlaybookPhase,
} from "@ginga/contracts";
import rawCatalog from "./data/GINGA-Playbook-30.json";

export const PLAYBOOK_CATALOG: PlaybookCatalog =
  PlaybookCatalogSchema.parse(rawCatalog);

export const PLAYBOOK_LESSONS: readonly PlaybookLesson[] =
  PLAYBOOK_CATALOG.lessons;

const LESSONS_BY_SLUG = new Map<string, PlaybookLesson>(
  PLAYBOOK_LESSONS.map((lesson) => [lesson.slug, lesson])
);

export function getPlaybookLessonBySlug(slug: string): PlaybookLesson | null {
  return LESSONS_BY_SLUG.get(slug) ?? null;
}

export function normalizeSearchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export interface PlaybookFilterInput {
  query?: string;
  collection?: "all" | PlaybookCollection;
  phase?: "all" | PlaybookPhase;
}

export function filterPlaybookLessons(
  input: PlaybookFilterInput
): PlaybookLesson[] {
  const q = normalizeSearchText(input.query ?? "");
  const collection = input.collection ?? "all";
  const phase = input.phase ?? "all";

  return PLAYBOOK_LESSONS.filter((lesson) => {
    if (collection !== "all" && lesson.collection !== collection) {
      return false;
    }
    if (phase !== "all" && lesson.phase !== phase) {
      return false;
    }
    if (!q) return true;
    const haystack = normalizeSearchText(
      `${lesson.title} ${lesson.team} ${lesson.coach} ${lesson.period} ${lesson.question}`
    );
    return haystack.includes(q);
  });
}

export function getSourceDomainLabel(url: string): string {
  try {
    const parsed = new URL(url);
    return parsed.hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}
