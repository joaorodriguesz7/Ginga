import type {
  PitchCoord,
  PlaybookScene,
  SceneActor,
  SceneBallAction,
  SceneDrawing,
  SceneStep,
  SceneZone,
} from "@ginga/contracts";

export interface StepDeltaSpec {
  durationMs?: number;
  /** Apenas os atores que se movimentam nesta etapa; os demais mantêm a posição anterior */
  move: Record<string, [number, number]>;
  ball: SceneBallAction;
  drawings: Array<{
    kind: "pass" | "run" | "pressure";
    from: [number, number];
    to: [number, number];
    curveOffsetY?: number;
    label?: string;
  }>;
  zone: [number, number, number, number, string];
}

export interface CompactSceneInput {
  slug: string;
  isReducedClip: boolean;
  scopeNote: string;
  contextSummary: string;
  glossaryTip?: { term: string; explanation: string };
  homeColor?: string;
  awayColor?: string;
  actors: Array<{
    id: string;
    side: "home" | "away";
    number: string;
    label?: string;
    role?: "gk" | "outfield";
    pos: [number, number];
  }>;
  steps: [StepDeltaSpec, StepDeltaSpec, StepDeltaSpec, StepDeltaSpec];
}

function clampCoord(x: number, y: number): PitchCoord {
  return {
    x: Math.max(1, Math.min(104, x)),
    y: Math.max(1, Math.min(67, y)),
  };
}

/**
 * Construtor compacto de cenas 2D que preserva IDs estáveis, propaga posições
 * entre etapas de forma determinística e elimina repetição de boilerplate.
 */
export function buildPlaybookScene(input: CompactSceneInput): PlaybookScene {
  const actors: SceneActor[] = input.actors.map((a) => ({
    id: a.id,
    side: a.side,
    number: a.number,
    label: a.label,
    role: a.role ?? "outfield",
  }));

  const initialPositions: Record<string, PitchCoord> = {};
  for (const a of input.actors) {
    initialPositions[a.id] = clampCoord(a.pos[0], a.pos[1]);
  }

  let prev: Record<string, PitchCoord> = { ...initialPositions };
  const builtSteps: SceneStep[] = input.steps.map((s, idx) => {
    const nextPos: Record<string, PitchCoord> = { ...prev };
    for (const [id, [x, y]] of Object.entries(s.move)) {
      nextPos[id] = clampCoord(x, y);
    }
    prev = nextPos;

    const drawings: SceneDrawing[] = s.drawings.map((d, dIdx) => ({
      id: `${input.slug}-s${idx}-d${dIdx}`,
      kind: d.kind,
      from: clampCoord(d.from[0], d.from[1]),
      to: clampCoord(d.to[0], d.to[1]),
      curveOffsetY: d.curveOffsetY ?? 0,
      label: d.label,
    }));

    const [zx, zy, zw, zh, zLabel] = s.zone;
    const decisiveZone: SceneZone = {
      x: zx,
      y: zy,
      width: zw,
      height: zh,
      label: zLabel,
    };

    return {
      durationMs: s.durationMs ?? 3000,
      endPositions: nextPos,
      ball: s.ball,
      drawings,
      decisiveZone,
    };
  });

  return {
    slug: input.slug,
    isReducedClip: input.isReducedClip,
    scopeNote: input.scopeNote,
    contextSummary: input.contextSummary,
    glossaryTip: input.glossaryTip,
    homeColor: input.homeColor ?? "#2F6BFF",
    awayColor: input.awayColor ?? "#E2E8F0",
    actors,
    initialPositions,
    steps: [builtSteps[0]!, builtSteps[1]!, builtSteps[2]!, builtSteps[3]!],
  };
}
