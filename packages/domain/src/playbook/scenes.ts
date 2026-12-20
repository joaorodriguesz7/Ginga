import type { PlaybookScene } from "@ginga/contracts";
import { BRASILEIRAO_SCENES } from "./scenes-brasileirao";
import { WORLD_SCENES_A } from "./scenes-world-a";
import { WORLD_SCENES_B } from "./scenes-world-b";

export const PLAYBOOK_SCENES: readonly PlaybookScene[] = [
  ...WORLD_SCENES_A,
  ...WORLD_SCENES_B,
  ...BRASILEIRAO_SCENES,
];

const SCENES_BY_SLUG = new Map<string, PlaybookScene>(
  PLAYBOOK_SCENES.map((scene) => [scene.slug, scene])
);

export function getPlaybookSceneBySlug(slug: string): PlaybookScene | null {
  return SCENES_BY_SLUG.get(slug) ?? null;
}
