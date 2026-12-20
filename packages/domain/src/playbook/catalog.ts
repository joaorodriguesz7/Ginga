import {
  PlaybookCatalogSchema,
  PlaybookPhotoManifestSchema,
  PlaybookPlusCatalogSchema,
  type PlaybookCatalog,
  type PlaybookCoachQuote,
  type PlaybookCollection,
  type PlaybookEnrichedLesson,
  type PlaybookLesson,
  type PlaybookPhase,
  type PlaybookPhotoManifest,
  type PlaybookPlusCatalog,
  type PlaybookPlusEntry,
  type PlaybookVerifiedPhoto,
} from "@ginga/contracts";
import rawCatalog from "./data/GINGA-Playbook-30.json";
import rawPlus from "./data/GINGA-Playbook-Plus.json";
import rawPhotos from "./data/playbook-photos.json";

export const PLAYBOOK_CATALOG: PlaybookCatalog =
  PlaybookCatalogSchema.parse(rawCatalog);

export const PLAYBOOK_LESSONS: readonly PlaybookLesson[] =
  PLAYBOOK_CATALOG.lessons;

export const PLAYBOOK_PLUS_CATALOG: PlaybookPlusCatalog =
  PlaybookPlusCatalogSchema.parse(rawPlus);

export const PLAYBOOK_PHOTO_MANIFEST: PlaybookPhotoManifest =
  PlaybookPhotoManifestSchema.parse(rawPhotos);

const PLUS_BY_SLUG = new Map<string, PlaybookPlusEntry>(
  PLAYBOOK_PLUS_CATALOG.map((entry) => [entry.slug, entry])
);

const PHOTOS_BY_SLUG = new Map<string, PlaybookVerifiedPhoto>(
  PLAYBOOK_PHOTO_MANIFEST.approved.map((photo) => [photo.slug, photo])
);

function deduplicateAnalysisSources(
  baseSources: readonly string[],
  plusAnalysis: readonly string[],
  contextUrl: string
): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const url of [...plusAnalysis, ...baseSources]) {
    const key = url.trim();
    if (!key || key === contextUrl || seen.has(key)) continue;
    seen.add(key);
    out.push(key);
  }
  // Se todas as fontes base coincidirem com contextUrl, preserva plusAnalysis deduplicado
  if (out.length === 0) {
    for (const url of plusAnalysis) {
      const key = url.trim();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      out.push(key);
    }
  }
  return out;
}

/**
 * Composição por slug preservando a ordem oficial do catálogo base (20 mundiais históricos
 * + 10 campanhas do Brasileirão com ranks 1–10) e índice estável 01–30.
 */
export const PLAYBOOK_ENRICHED_LESSONS: readonly PlaybookEnrichedLesson[] =
  PLAYBOOK_LESSONS.map((lesson, idx) => {
    const plus = PLUS_BY_SLUG.get(lesson.slug);
    if (!plus) {
      throw new Error(
        `Complemento GINGA-Playbook-Plus ausente para o slug '${lesson.slug}'.`
      );
    }
    return {
      lesson,
      indexNumber: idx + 1,
      plus,
      analysisSources: deduplicateAnalysisSources(
        lesson.sources,
        plus.sources.analysis,
        plus.sources.context
      ),
      contextSource: plus.sources.context,
      photo: PHOTOS_BY_SLUG.get(lesson.slug) ?? null,
    };
  });

const LESSONS_BY_SLUG = new Map<string, PlaybookLesson>(
  PLAYBOOK_LESSONS.map((lesson) => [lesson.slug, lesson])
);

const ENRICHED_BY_SLUG = new Map<string, PlaybookEnrichedLesson>(
  PLAYBOOK_ENRICHED_LESSONS.map((item) => [item.lesson.slug, item])
);

export function getPlaybookLessonBySlug(slug: string): PlaybookLesson | null {
  return LESSONS_BY_SLUG.get(slug) ?? null;
}

export function getPlaybookEnrichedLessonBySlug(
  slug: string
): PlaybookEnrichedLesson | null {
  return ENRICHED_BY_SLUG.get(slug) ?? null;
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

export function filterPlaybookEnrichedLessons(
  input: PlaybookFilterInput
): PlaybookEnrichedLesson[] {
  const q = normalizeSearchText(input.query ?? "");
  const collection = input.collection ?? "all";
  const phase = input.phase ?? "all";

  return PLAYBOOK_ENRICHED_LESSONS.filter((item) => {
    const { lesson, plus } = item;
    if (collection !== "all" && lesson.collection !== collection) {
      return false;
    }
    if (phase !== "all" && lesson.phase !== phase) {
      return false;
    }
    if (!q) return true;
    const haystack = normalizeSearchText(
      `${plus.headline} ${lesson.title} ${lesson.team} ${lesson.coach} ${lesson.period} ${plus.summary} ${lesson.question} ${plus.formation}`
    );
    return haystack.includes(q);
  });
}

export function filterPlaybookLessons(
  input: PlaybookFilterInput
): PlaybookLesson[] {
  return filterPlaybookEnrichedLessons(input).map((item) => item.lesson);
}

export function getSourceDomainLabel(url: string): string {
  try {
    const parsed = new URL(url);
    return parsed.hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export interface FormattedQuoteCredit {
  speakerLabel: string;
  noteLabel: string | null;
}

/**
 * Formata crédito rigoroso de citação do treinador conforme regras editoriais da Fase 4.1:
 * - `oral_history` -> "Oswaldo Brandão, segundo Alfredo Mostarda"
 * - `secondary_reproduction` -> identifica reprodução da Folha
 * - `translated` -> identifica "tradução livre"
 */
export function formatCoachQuoteCredit(
  quote: PlaybookCoachQuote
): FormattedQuoteCredit {
  const speakerLabel =
    quote.attribution === "oral_history" &&
    quote.author === "Oswaldo Brandão"
      ? "Oswaldo Brandão, segundo Alfredo Mostarda"
      : quote.author;

  const notes: string[] = [];
  if (quote.translated) {
    notes.push("tradução livre");
  }
  if (quote.attribution === "secondary_reproduction") {
    notes.push("reprodução da Folha");
  } else if (quote.attribution === "oral_history") {
    notes.push("história oral");
  }

  return {
    speakerLabel,
    noteLabel: notes.length > 0 ? notes.join(" · ") : null,
  };
}
