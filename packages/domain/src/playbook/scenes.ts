import type {
  PlaybookChapterKey,
  PlaybookLessonChapters,
  PlaybookScene,
} from "@ginga/contracts";
import { BRASILEIRAO_PREP_SCENES } from "./scenes-brasileirao-prep";
import { BRASILEIRAO_RESP_SCENES } from "./scenes-brasileirao-resp";
import { BRASILEIRAO_SCENES } from "./scenes-brasileirao";
import { WORLD_A_PREP_SCENES } from "./scenes-world-a-prep";
import { WORLD_A_RESP_SCENES } from "./scenes-world-a-resp";
import { WORLD_SCENES_A } from "./scenes-world-a";
import { WORLD_B_PREP_SCENES } from "./scenes-world-b-prep";
import { WORLD_B_RESP_SCENES } from "./scenes-world-b-resp";
import { WORLD_SCENES_B } from "./scenes-world-b";

/** 30 cenas originais do Capítulo 2 (Mecanismo, passos 5–8) preservadas integralmente */
export const PLAYBOOK_SCENES: readonly PlaybookScene[] = [
  ...WORLD_SCENES_A,
  ...WORLD_SCENES_B,
  ...BRASILEIRAO_SCENES,
];

/** 30 cenas do Capítulo 1 (Preparação, passos 1–4) */
export const PLAYBOOK_PREPARATION_SCENES: readonly PlaybookScene[] = [
  ...WORLD_A_PREP_SCENES,
  ...WORLD_B_PREP_SCENES,
  ...BRASILEIRAO_PREP_SCENES,
];

/** 30 cenas do Capítulo 3 (Resposta, passos 9–12) */
export const PLAYBOOK_RESPONSE_SCENES: readonly PlaybookScene[] = [
  ...WORLD_A_RESP_SCENES,
  ...WORLD_B_RESP_SCENES,
  ...BRASILEIRAO_RESP_SCENES,
];

/** Todas as 90 cenas (3 capítulos × 30 modelos) */
export const ALL_PLAYBOOK_SCENES: readonly {
  slug: string;
  chapter: PlaybookChapterKey;
  scene: PlaybookScene;
}[] = [
  ...PLAYBOOK_PREPARATION_SCENES.map((scene) => ({
    slug: scene.slug,
    chapter: "preparation" as const,
    scene,
  })),
  ...PLAYBOOK_SCENES.map((scene) => ({
    slug: scene.slug,
    chapter: "mechanism" as const,
    scene,
  })),
  ...PLAYBOOK_RESPONSE_SCENES.map((scene) => ({
    slug: scene.slug,
    chapter: "response" as const,
    scene,
  })),
];

const SCENES_BY_SLUG = new Map<string, PlaybookScene>(
  PLAYBOOK_SCENES.map((scene) => [scene.slug, scene])
);
const PREP_BY_SLUG = new Map<string, PlaybookScene>(
  PLAYBOOK_PREPARATION_SCENES.map((scene) => [scene.slug, scene])
);
const RESP_BY_SLUG = new Map<string, PlaybookScene>(
  PLAYBOOK_RESPONSE_SCENES.map((scene) => [scene.slug, scene])
);

const CHAPTERS_BY_SLUG = new Map<string, PlaybookLessonChapters>();
for (const mechanism of PLAYBOOK_SCENES) {
  const preparation = PREP_BY_SLUG.get(mechanism.slug);
  const response = RESP_BY_SLUG.get(mechanism.slug);
  if (preparation && response) {
    CHAPTERS_BY_SLUG.set(mechanism.slug, {
      slug: mechanism.slug,
      preparation,
      mechanism,
      response,
    });
  }
}

export function getPlaybookSceneBySlug(slug: string): PlaybookScene | null {
  return SCENES_BY_SLUG.get(slug) ?? null;
}

export function getPlaybookLessonChaptersBySlug(
  slug: string
): PlaybookLessonChapters | null {
  return CHAPTERS_BY_SLUG.get(slug) ?? null;
}

export function getPlaybookSceneForChapter(
  slug: string,
  chapter: PlaybookChapterKey
): PlaybookScene | null {
  const chapters = CHAPTERS_BY_SLUG.get(slug);
  if (!chapters) return null;
  return chapters[chapter];
}
