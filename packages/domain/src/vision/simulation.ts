import type {
  AnalyzedMoment,
  Point2D,
  SimulatedActor,
  SimulatedPass,
  SimulationScenario,
} from "@ginga/contracts";
import { isWithinPitchBounds } from "./calibration";

/**
 * Regra 7: Cenários simulados possuem estado independente e NUNCA alteram os dados originais.
 * Deriva um cenário simulado somente a partir de jogadores com posição espacial disponível no momento base.
 */
export function createSimulationFromMoment(params: {
  moment: AnalyzedMoment;
  scenarioId: string;
  title: string;
  hypothesisNote?: string;
  createdAtUtc?: string;
}): SimulationScenario {
  const {
    moment,
    scenarioId,
    title,
    hypothesisNote = "",
    createdAtUtc = new Date().toISOString(),
  } = params;

  const actors: SimulatedActor[] = moment.players
    .filter(
      (p): p is typeof p & { position_pitch_m: Point2D } =>
        p.position_source !== "unavailable" && p.position_pitch_m !== null
    )
    .map((p) => ({
      actor_id: `sim_${p.track_id}`,
      source_track_id: p.track_id,
      team_id: p.team_id,
      label: p.track_id.replace("trk_", "#"),
      origin_pitch_m: { x: p.position_pitch_m.x, y: p.position_pitch_m.y },
      simulated_pitch_m: { x: p.position_pitch_m.x, y: p.position_pitch_m.y },
      path_waypoints_m: [],
      is_hypothesis: true,
    }));

  return {
    schema_version: "1.1.0",
    scenario_id: scenarioId,
    base_moment_id: moment.moment_id,
    title,
    hypothesis_note: hypothesisNote,
    created_at_utc: createdAtUtc,
    is_simulation: true,
    mutates_original_data: false,
    actors,
    passes: [],
  };
}

/**
 * Move um ator dentro de uma simulação de forma estritamente imutável,
 * mantendo a posição de origem (`origin_pitch_m`) para comparação lado a lado.
 */
export function moveSimulatedActor(params: {
  scenario: SimulationScenario;
  actorId: string;
  targetPitchM: Point2D;
  waypoints?: Point2D[];
}): SimulationScenario {
  const { scenario, actorId, targetPitchM, waypoints } = params;

  if (!isWithinPitchBounds(targetPitchM)) {
    throw new Error("Destino simulado fora dos limites físicos do campo.");
  }

  if (waypoints && waypoints.some((pt) => !isWithinPitchBounds(pt))) {
    throw new Error("Trajetória simulada contém ponto fora dos limites físicos do campo.");
  }

  let found = false;
  const nextActors = scenario.actors.map((actor) => {
    if (actor.actor_id !== actorId) {
      return {
        ...actor,
        origin_pitch_m: { ...actor.origin_pitch_m },
        simulated_pitch_m: { ...actor.simulated_pitch_m },
        path_waypoints_m: actor.path_waypoints_m.map((pt) => ({ ...pt })),
      };
    }
    found = true;
    return {
      ...actor,
      origin_pitch_m: { ...actor.origin_pitch_m },
      simulated_pitch_m: { x: targetPitchM.x, y: targetPitchM.y },
      path_waypoints_m: waypoints
        ? waypoints.map((pt) => ({ ...pt }))
        : [
            { ...actor.origin_pitch_m },
            { x: targetPitchM.x, y: targetPitchM.y },
          ],
    };
  });

  if (!found) {
    throw new Error(`Ator simulado '${actorId}' não encontrado no cenário '${scenario.scenario_id}'.`);
  }

  return {
    ...scenario,
    actors: nextActors,
    passes: scenario.passes.map((pass) => ({
      ...pass,
      to_pitch_m: { ...pass.to_pitch_m },
    })),
  };
}

export function addSimulatedPass(
  scenario: SimulationScenario,
  pass: SimulatedPass
): SimulationScenario {
  if (!isWithinPitchBounds(pass.to_pitch_m)) {
    throw new Error("Destino do passe simulado fora dos limites físicos do campo.");
  }
  const hasOriginActor = scenario.actors.some((a) => a.actor_id === pass.from_actor_id);
  if (!hasOriginActor) {
    throw new Error(`Ator de origem '${pass.from_actor_id}' não existe na simulação.`);
  }
  return {
    ...scenario,
    actors: scenario.actors.map((a) => ({
      ...a,
      origin_pitch_m: { ...a.origin_pitch_m },
      simulated_pitch_m: { ...a.simulated_pitch_m },
      path_waypoints_m: a.path_waypoints_m.map((pt) => ({ ...pt })),
    })),
    passes: [...scenario.passes, { ...pass, to_pitch_m: { ...pass.to_pitch_m } }],
  };
}
