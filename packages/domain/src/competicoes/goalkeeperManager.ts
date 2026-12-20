import type {
  GoalkeeperAssignment,
  PeladaPlayer,
} from "@ginga/contracts";

/**
 * Seleciona o goleiro mais adequado dentro de uma escalação respeitando:
 * 1. Escolha manual válida mantida pelo organizador
 * 2. Goleiro fixo presente na escalação
 * 3. Jogador disponível para jogar no gol (menor goalkeeperTimeMs -> menor playTimeMs -> id)
 * 4. Rodízio justo entre jogadores da escalação (menor goalkeeperTimeMs -> id)
 *
 * Nunca escala a mesma pessoa nos dois gols e sempre explicita a origem (`source`)
 * para permanecer visível ao organizador (Seção 10).
 */
export function selectGoalkeeperForLineup(params: {
  teamId: string;
  lineupIds: readonly string[];
  playerMap: Map<string, PeladaPlayer>;
  preferredPlayerId?: string | null;
  loanedGoalkeeperId?: string | null;
  excludePlayerId?: string | null;
}): GoalkeeperAssignment {
  const {
    teamId,
    lineupIds,
    playerMap,
    preferredPlayerId,
    loanedGoalkeeperId,
    excludePlayerId,
  } = params;

  const eligible = lineupIds
    .filter((pid) => pid !== excludePlayerId)
    .map((pid) => playerMap.get(pid))
    .filter((p): p is PeladaPlayer => Boolean(p && p.available));

  if (eligible.length === 0) {
    return {
      teamId,
      playerId: null,
      source: "unassigned",
      confirmedByOrganizer: false,
    };
  }

  if (loanedGoalkeeperId && eligible.some((p) => p.id === loanedGoalkeeperId)) {
    return {
      teamId,
      playerId: loanedGoalkeeperId,
      source: "loan",
      confirmedByOrganizer: false,
    };
  }

  if (preferredPlayerId && eligible.some((p) => p.id === preferredPlayerId)) {
    const pref = eligible.find((p) => p.id === preferredPlayerId)!;
    return {
      teamId,
      playerId: pref.id,
      source: pref.isFixedGoalkeeper ? "fixed" : "manual",
      confirmedByOrganizer: true,
    };
  }

  const fixedGks = eligible
    .filter((p) => p.isFixedGoalkeeper)
    .sort(compareGoalkeeperFairness);
  if (fixedGks[0]) {
    return {
      teamId,
      playerId: fixedGks[0].id,
      source: "fixed",
      confirmedByOrganizer: true,
    };
  }

  const volunteers = eligible
    .filter((p) => p.canPlayGoalkeeper)
    .sort(compareGoalkeeperFairness);
  if (volunteers[0]) {
    return {
      teamId,
      playerId: volunteers[0].id,
      source: "volunteer",
      confirmedByOrganizer: false,
    };
  }

  // Sem goleiros definidos: sugere por menor tempo prévio no gol com visibilidade explícita
  const sortedByFairness = [...eligible].sort(compareGoalkeeperFairness);
  return {
    teamId,
    playerId: sortedByFairness[0]!.id,
    source: "rotation",
    confirmedByOrganizer: false,
  };
}

export function compareGoalkeeperFairness(a: PeladaPlayer, b: PeladaPlayer): number {
  if (a.stats.goalkeeperTimeMs !== b.stats.goalkeeperTimeMs) {
    return a.stats.goalkeeperTimeMs - b.stats.goalkeeperTimeMs;
  }
  if (a.stats.matchesPlayed !== b.stats.matchesPlayed) {
    return a.stats.matchesPlayed - b.stats.matchesPlayed;
  }
  return a.id.localeCompare(b.id);
}

/**
 * Resolve os dois goleiros de uma partida garantindo que nunca haja colisão.
 */
export function resolveMatchGoalkeepers(params: {
  homeTeamId: string;
  awayTeamId: string;
  homeLineupIds: readonly string[];
  awayLineupIds: readonly string[];
  playerMap: Map<string, PeladaPlayer>;
  homePreferredId?: string | null;
  awayPreferredId?: string | null;
  homeLoanedGkId?: string | null;
  awayLoanedGkId?: string | null;
}): {
  homeGoalkeeper: GoalkeeperAssignment;
  awayGoalkeeper: GoalkeeperAssignment;
} {
  const homeGoalkeeper = selectGoalkeeperForLineup({
    teamId: params.homeTeamId,
    lineupIds: params.homeLineupIds,
    playerMap: params.playerMap,
    preferredPlayerId: params.homePreferredId,
    loanedGoalkeeperId: params.homeLoanedGkId,
  });

  const awayGoalkeeper = selectGoalkeeperForLineup({
    teamId: params.awayTeamId,
    lineupIds: params.awayLineupIds,
    playerMap: params.playerMap,
    preferredPlayerId: params.awayPreferredId,
    loanedGoalkeeperId: params.awayLoanedGkId,
    excludePlayerId: homeGoalkeeper.playerId,
  });

  return { homeGoalkeeper, awayGoalkeeper };
}
