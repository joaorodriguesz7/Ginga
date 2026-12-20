import {
  PLAYBOOK_PITCH_LENGTH_M,
  PLAYBOOK_PITCH_WIDTH_M,
  PlaybookSceneSchema,
  type PitchCoord,
  type PlaybookScene,
  type SceneActor,
  type SceneDrawing,
  type SceneZone,
} from "@ginga/contracts";

export interface EvaluatedActorState {
  actor: SceneActor;
  x: number;
  y: number;
  hasBall: boolean;
}

export interface EvaluatedSceneFrame {
  timeMs: number;
  totalDurationMs: number;
  stepIndex: 0 | 1 | 2 | 3;
  localProgress: number;
  actors: EvaluatedActorState[];
  ball: PitchCoord;
  ballInFlight: boolean;
  carrierId: string | null;
  drawings: SceneDrawing[];
  decisiveZone: SceneZone;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function easeInOutCubic(t: number): number {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function lerpCoord(a: PitchCoord, b: PitchCoord, t: number): PitchCoord {
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
  };
}

function quadBezier(
  p0: PitchCoord,
  p1: PitchCoord,
  p2: PitchCoord,
  t: number
): PitchCoord {
  const u = 1 - t;
  return {
    x: u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x,
    y: u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y,
  };
}

export function getSceneTotalDurationMs(scene: PlaybookScene): number {
  return (
    scene.steps[0].durationMs +
    scene.steps[1].durationMs +
    scene.steps[2].durationMs +
    scene.steps[3].durationMs
  );
}

export function getStepStartTimesMs(
  scene: PlaybookScene
): [number, number, number, number] {
  const s0 = 0;
  const s1 = scene.steps[0].durationMs;
  const s2 = s1 + scene.steps[1].durationMs;
  const s3 = s2 + scene.steps[2].durationMs;
  return [s0, s1, s2, s3];
}

function getStepStartPositions(
  scene: PlaybookScene,
  stepIndex: 0 | 1 | 2 | 3
): Record<string, PitchCoord> {
  if (stepIndex === 0) return scene.initialPositions;
  return scene.steps[stepIndex - 1]!.endPositions;
}

function computeActorPositionAtLocalT(
  startPos: Record<string, PitchCoord>,
  endPos: Record<string, PitchCoord>,
  actorId: string,
  localT: number
): PitchCoord {
  const from = startPos[actorId] ?? { x: 52.5, y: 34 };
  const to = endPos[actorId] ?? from;
  return lerpCoord(from, to, easeInOutCubic(localT));
}

function withBallCarryOffset(pos: PitchCoord, side: "home" | "away"): PitchCoord {
  const dx = side === "home" ? 2.1 : -2.1;
  return {
    x: clamp(pos.x + dx, 1.2, PLAYBOOK_PITCH_LENGTH_M - 1.2),
    y: clamp(pos.y + 0.9, 1.2, PLAYBOOK_PITCH_WIDTH_M - 1.2),
  };
}

/**
 * Avalia de forma 100% pura e determinística o estado completo da cena no instante `rawTimeMs`.
 * A mesma posição temporal sempre produz exatamente as mesmas coordenadas (avançando, pausado ou retrocedendo).
 */
export function evaluateSceneAtTime(
  scene: PlaybookScene,
  rawTimeMs: number
): EvaluatedSceneFrame {
  const totalDurationMs = getSceneTotalDurationMs(scene);
  const timeMs = clamp(rawTimeMs, 0, totalDurationMs);
  const starts = getStepStartTimesMs(scene);

  let stepIndex: 0 | 1 | 2 | 3 = 0;
  if (timeMs >= starts[3]) stepIndex = 3;
  else if (timeMs >= starts[2]) stepIndex = 2;
  else if (timeMs >= starts[1]) stepIndex = 1;
  else stepIndex = 0;

  const step = scene.steps[stepIndex];
  const localElapsed = timeMs - starts[stepIndex];
  const localProgress = clamp(
    step.durationMs > 0 ? localElapsed / step.durationMs : 1,
    0,
    1
  );

  const startPositions = getStepStartPositions(scene, stepIndex);
  const endPositions = step.endPositions;
  const actorMap = new Map(scene.actors.map((a) => [a.id, a]));

  const positionsNow = new Map<string, PitchCoord>();
  for (const actor of scene.actors) {
    positionsNow.set(
      actor.id,
      computeActorPositionAtLocalT(startPositions, endPositions, actor.id, localProgress)
    );
  }

  let ball: PitchCoord = { x: 52.5, y: 34 };
  let carrierId: string | null = null;
  let ballInFlight = false;

  if (step.ball.kind === "carry") {
    carrierId = step.ball.carrierId;
    const carrierActor = actorMap.get(carrierId);
    const pos = positionsNow.get(carrierId) ?? { x: 52.5, y: 34 };
    ball = withBallCarryOffset(pos, carrierActor?.side ?? "home");
  } else {
    const fromId = step.ball.fromActorId;
    const toId =
      step.ball.kind === "pass"
        ? step.ball.toActorId
        : step.ball.interceptorId;
    const { startFrac, endFrac, curveOffsetY } = step.ball;

    if (localProgress < startFrac) {
      carrierId = fromId;
      const fromActor = actorMap.get(fromId);
      ball = withBallCarryOffset(
        positionsNow.get(fromId) ?? { x: 52.5, y: 34 },
        fromActor?.side ?? "home"
      );
    } else if (localProgress >= endFrac) {
      carrierId = toId;
      const toActor = actorMap.get(toId);
      ball = withBallCarryOffset(
        positionsNow.get(toId) ?? { x: 52.5, y: 34 },
        toActor?.side ?? "home"
      );
    } else {
      ballInFlight = true;
      const flightT = clamp(
        (localProgress - startFrac) / Math.max(0.001, endFrac - startFrac),
        0,
        1
      );
      const launchPos = computeActorPositionAtLocalT(
        startPositions,
        endPositions,
        fromId,
        startFrac
      );
      const catchPos = computeActorPositionAtLocalT(
        startPositions,
        endPositions,
        toId,
        endFrac
      );
      const midControl: PitchCoord = {
        x: (launchPos.x + catchPos.x) / 2,
        y: clamp(
          (launchPos.y + catchPos.y) / 2 + curveOffsetY,
          1.5,
          PLAYBOOK_PITCH_WIDTH_M - 1.5
        ),
      };
      ball = quadBezier(launchPos, midControl, catchPos, easeInOutCubic(flightT));
    }
  }

  const actors: EvaluatedActorState[] = scene.actors.map((actor) => {
    const pos = positionsNow.get(actor.id) ?? { x: 52.5, y: 34 };
    return {
      actor,
      x: Number(pos.x.toFixed(3)),
      y: Number(pos.y.toFixed(3)),
      hasBall: carrierId === actor.id,
    };
  });

  return {
    timeMs,
    totalDurationMs,
    stepIndex,
    localProgress,
    actors,
    ball: { x: Number(ball.x.toFixed(3)), y: Number(ball.y.toFixed(3)) },
    ballInFlight,
    carrierId,
    drawings: step.drawings,
    decisiveZone: step.decisiveZone,
  };
}

export interface SceneValidationResult {
  valid: boolean;
  errors: string[];
  fingerprint: string;
}

/**
 * Validação estrutural, espacial e semântica de cada uma das 30 cenas 2D.
 */
export function validatePlaybookScene(scene: PlaybookScene): SceneValidationResult {
  const errors: string[] = [];
  const parsed = PlaybookSceneSchema.safeParse(scene);
  if (!parsed.success) {
    errors.push(...parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`));
  }

  const actorIds = new Set<string>();
  let homeCount = 0;
  let awayCount = 0;
  for (const a of scene.actors) {
    if (actorIds.has(a.id)) {
      errors.push(`ID de jogador duplicado na cena '${scene.slug}': ${a.id}`);
    }
    actorIds.add(a.id);
    if (a.side === "home") homeCount++;
    else awayCount++;
  }
  if (homeCount === 0 || awayCount === 0) {
    errors.push(`Cena '${scene.slug}' precisa incluir jogadores dos dois lados.`);
  }

  const checkCoordMap = (label: string, map: Record<string, PitchCoord>) => {
    for (const id of actorIds) {
      const pt = map[id];
      if (!pt) {
        errors.push(`Cena '${scene.slug}': ator '${id}' ausente em ${label}.`);
      } else if (
        pt.x < 0 ||
        pt.x > PLAYBOOK_PITCH_LENGTH_M ||
        pt.y < 0 ||
        pt.y > PLAYBOOK_PITCH_WIDTH_M
      ) {
        errors.push(
          `Cena '${scene.slug}': ator '${id}' fora do campo em ${label} (${pt.x}, ${pt.y}).`
        );
      }
    }
  };

  checkCoordMap("initialPositions", scene.initialPositions);

  scene.steps.forEach((step, idx) => {
    checkCoordMap(`step[${idx}].endPositions`, step.endPositions);
    if (step.ball.kind === "carry") {
      if (!actorIds.has(step.ball.carrierId)) {
        errors.push(`Cena '${scene.slug}' step[${idx}]: carrierId inválido '${step.ball.carrierId}'.`);
      }
    } else {
      const targetId =
        step.ball.kind === "pass" ? step.ball.toActorId : step.ball.interceptorId;
      if (!actorIds.has(step.ball.fromActorId)) {
        errors.push(`Cena '${scene.slug}' step[${idx}]: fromActorId inválido '${step.ball.fromActorId}'.`);
      }
      if (!actorIds.has(targetId)) {
        errors.push(`Cena '${scene.slug}' step[${idx}]: destino inválido '${targetId}'.`);
      }
      if (step.ball.fromActorId === targetId) {
        errors.push(`Cena '${scene.slug}' step[${idx}]: passe/interceptação com origem igual ao destino.`);
      }
      if (step.ball.startFrac >= step.ball.endFrac) {
        errors.push(`Cena '${scene.slug}' step[${idx}]: startFrac >= endFrac.`);
      }
    }
    const z = step.decisiveZone;
    if (z.x + z.width > PLAYBOOK_PITCH_LENGTH_M + 0.01 || z.y + z.height > PLAYBOOK_PITCH_WIDTH_M + 0.01) {
      errors.push(`Cena '${scene.slug}' step[${idx}]: zona decisiva excede limites do campo.`);
    }
  });

  // Assinatura de movimentação para detectar cenas acidentalmente idênticas
  const fpParts = scene.steps.map((step) => {
    const ballKey =
      step.ball.kind === "carry"
        ? `C:${step.ball.carrierId}`
        : step.ball.kind === "pass"
          ? `P:${step.ball.fromActorId}->${step.ball.toActorId}`
          : `I:${step.ball.fromActorId}->${step.ball.interceptorId}`;
    const moved = Object.entries(step.endPositions)
      .slice(0, 6)
      .map(([k, v]) => `${k}@${Math.round(v.x)},${Math.round(v.y)}`)
      .join("|");
    return `${ballKey}#${Math.round(step.decisiveZone.x)},${Math.round(step.decisiveZone.y)}#${moved}`;
  });

  return {
    valid: errors.length === 0,
    errors,
    fingerprint: fpParts.join("::"),
  };
}
