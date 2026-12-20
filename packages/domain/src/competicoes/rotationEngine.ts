import type {
  PeladaMatch,
  PeladaPlayer,
  PeladaSession,
  PlannedLoan,
  RotationPlan,
  RotationSubstitution,
} from "@ginga/contracts";
import { resolveMatchGoalkeepers } from "./goalkeeperManager";
import {
  getPlayerMap,
  getTeamCapacity,
  getTeamMap,
} from "./helpers";
import { selectLoanCandidates } from "./loanEngine";

function compareWaitingPriority(a: PeladaPlayer, b: PeladaPlayer): number {
  // Quem esperou mais e jogou menos entra primeiro
  if (a.stats.playTimeMs !== b.stats.playTimeMs) {
    return a.stats.playTimeMs - b.stats.playTimeMs;
  }
  if (a.stats.waitTimeMs !== b.stats.waitTimeMs) {
    return b.stats.waitTimeMs - a.stats.waitTimeMs;
  }
  if (a.stats.consecutiveMatches !== b.stats.consecutiveMatches) {
    return a.stats.consecutiveMatches - b.stats.consecutiveMatches;
  }
  if (a.joinedAtMs !== b.joinedAtMs) {
    return a.joinedAtMs - b.joinedAtMs;
  }
  return a.id.localeCompare(b.id);
}

function compareExitPriority(a: PeladaPlayer, b: PeladaPlayer): number {
  // Quem jogou mais / mais consecutivas sai primeiro para dar vaga ao reserva
  if (a.stats.playTimeMs !== b.stats.playTimeMs) {
    return b.stats.playTimeMs - a.stats.playTimeMs;
  }
  if (a.stats.consecutiveMatches !== b.stats.consecutiveMatches) {
    return b.stats.consecutiveMatches - a.stats.consecutiveMatches;
  }
  if (a.stats.matchesPlayed !== b.stats.matchesPlayed) {
    return b.stats.matchesPlayed - a.stats.matchesPlayed;
  }
  return a.id.localeCompare(b.id);
}

/**
 * Calcula o plano da próxima partida após o encerramento de `lastMatch` (Seções 08, 09, 10, 14 e 15).
 * Respeita integralmente as regras de `winner_stays` e `balanced_rotation`,
 * empréstimos inteligentes sem alterar equipe de origem e rodízio justo de reservas.
 */
export function computeNextMatchPlan(
  session: PeladaSession,
  lastMatch: PeladaMatch,
  options: { tieBreakStayingTeamId?: string | null } = {}
): RotationPlan {
  const cap = getTeamCapacity(session.format);
  const playerMap = getPlayerMap(session.players);
  const teamMap = getTeamMap(session.teams);
  const availablePlayers = session.players.filter((p) => p.available);

  // Caso especial: modo RODÍZIO EQUILIBRADO (prioriza justiça de tempo de jogo e descanso)
  if (session.continuityMode === "balanced_rotation") {
    return computeBalancedRotationPlan(session, lastMatch, cap, playerMap, availablePlayers);
  }

  // Modo VENCEDOR PERMANECE
  const requiresTieBreak =
    lastMatch.isDraw && !options.tieBreakStayingTeamId;

  const stayingTeamId =
    lastMatch.winnerTeamId ??
    options.tieBreakStayingTeamId ??
    lastMatch.homeTeamId;
  const leavingTeamId =
    stayingTeamId === lastMatch.homeTeamId
      ? lastMatch.awayTeamId
      : lastMatch.homeTeamId;

  const stayingTeam = teamMap.get(stayingTeamId) ?? session.teams[0]!;
  const leavingTeam = teamMap.get(leavingTeamId) ?? session.teams[1]!;

  // Filtra membros disponíveis da equipe que permanece (origem própria)
  let homeLineupIds = stayingTeam.playerIds.filter((id) => playerMap.get(id)?.available);
  const plannedLoans: PlannedLoan[] = [];
  const substitutions: RotationSubstitution[] = [];
  const summaryLines: string[] = [];

  // Reordena fila de times: [staying, ...waitingTeams, leaving]
  const waitingTeamIds = session.teamQueueIds.filter(
    (tid) => tid !== stayingTeam.id && tid !== leavingTeam.id && teamMap.has(tid)
  );

  // Se houver equipe aguardando na fila (completa ou incompleta >= ceil(N/2))
  if (waitingTeamIds.length > 0) {
    const enteringTeamId = waitingTeamIds[0]!;
    const enteringTeam = teamMap.get(enteringTeamId)!;
    let awayLineupIds = enteringTeam.playerIds.filter((id) => playerMap.get(id)?.available);

    // Se a equipe que permanece estiver desfalcada (ex.: era incompleta e venceu, ou alguém saiu), recalcula empréstimo
    if (homeLineupIds.length < cap) {
      const homeHasGk = homeLineupIds.some((id) => playerMap.get(id)?.isFixedGoalkeeper);
      const homeLoans = selectLoanCandidates({
        players: availablePlayers,
        teams: session.teams,
        targetTeamId: stayingTeam.id,
        targetMemberIds: homeLineupIds,
        excludedOpponentIds: awayLineupIds,
        preferredPoolIds: leavingTeam.playerIds,
        neededCount: cap - homeLineupIds.length,
        needGoalkeeper: !homeHasGk,
      });
      for (const l of homeLoans) {
        plannedLoans.push(l);
        homeLineupIds = [...homeLineupIds, l.playerId];
      }
    }

    // Se a equipe que entra estiver incompleta (ex.: Time C com 5 em 17/5+1), sugere empréstimos
    if (awayLineupIds.length < cap) {
      const awayHasGk = awayLineupIds.some((id) => playerMap.get(id)?.isFixedGoalkeeper);
      const awayLoans = selectLoanCandidates({
        players: availablePlayers,
        teams: session.teams,
        targetTeamId: enteringTeam.id,
        targetMemberIds: awayLineupIds,
        excludedOpponentIds: homeLineupIds,
        preferredPoolIds: leavingTeam.playerIds,
        neededCount: cap - awayLineupIds.length,
        needGoalkeeper: !awayHasGk,
      });
      for (const l of awayLoans) {
        plannedLoans.push(l);
        awayLineupIds = [...awayLineupIds, l.playerId];
      }
    }

    // Se ainda houver fila solta pequena (ex.: entrada tardia) e alguma equipe ainda não atingiu N, já foi considerada pelo loanEngine
    const activeSet = new Set([...homeLineupIds, ...awayLineupIds]);
    const waitingQueueIds = session.waitingQueueIds.filter(
      (id) => playerMap.get(id)?.available && !activeSet.has(id)
    );

    const homeLoanedGk = plannedLoans.find(
      (l) => l.toTeamId === stayingTeam.id && l.role === "goalkeeper"
    )?.playerId;
    const awayLoanedGk = plannedLoans.find(
      (l) => l.toTeamId === enteringTeam.id && l.role === "goalkeeper"
    )?.playerId;

    const { homeGoalkeeper, awayGoalkeeper } = resolveMatchGoalkeepers({
      homeTeamId: stayingTeam.id,
      awayTeamId: enteringTeam.id,
      homeLineupIds,
      awayLineupIds,
      playerMap,
      homePreferredId: stayingTeam.goalkeeperId,
      awayPreferredId: enteringTeam.goalkeeperId,
      homeLoanedGkId: homeLoanedGk,
      awayLoanedGkId: awayLoanedGk,
    });

    summaryLines.push(`${stayingTeam.name} permanece em campo.`);
    summaryLines.push(`${enteringTeam.name} entra para jogar.`);
    for (const loan of plannedLoans) {
      const pName = playerMap.get(loan.playerId)?.name ?? "Jogador";
      const toName = teamMap.get(loan.toTeamId)?.name ?? "equipe";
      summaryLines.push(
        loan.role === "goalkeeper"
          ? `${pName} completa ${toName} como goleiro (empréstimo).`
          : `${pName} completa ${toName} por empréstimo.`
      );
    }

    return {
      homeTeamId: stayingTeam.id,
      awayTeamId: enteringTeam.id,
      stayingTeamId: stayingTeam.id,
      homeLineupIds,
      awayLineupIds,
      homeGoalkeeper,
      awayGoalkeeper,
      substitutions,
      plannedLoans,
      waitingQueueIds,
      summaryLines,
      requiresTieBreak,
      tieBreakCandidateTeamIds: requiresTieBreak
        ? [lastMatch.homeTeamId, lastMatch.awayTeamId]
        : [],
    };
  }

  // Sem terceira equipe: apenas 2 equipes + possível fila pequena de reservas (< ceil(N/2))
  // Ex.: 15 jogadores em 6+1 (7 vs 7 + 1 reserva) ou 13 em 5+1 (6 vs 6 + 1 reserva)
  const awayTeam = leavingTeam;
  let awayLineupIds = awayTeam.playerIds.filter((id) => playerMap.get(id)?.available);

  // Ordenar fila de espera por justiça (quem esperou mais / jogou menos entra primeiro)
  const availableWaiters = session.waitingQueueIds
    .map((id) => playerMap.get(id))
    .filter((p): p is PeladaPlayer => Boolean(p && p.available))
    .sort(compareWaitingPriority);

  const nextWaitingQueueIds: string[] = [];

  // Primeiro preenche eventuais vagas abertas por saída antecipada
  for (const waiter of availableWaiters) {
    if (homeLineupIds.length < cap) {
      homeLineupIds = [...homeLineupIds, waiter.id];
      summaryLines.push(`${waiter.name} entra em ${stayingTeam.name}.`);
    } else if (awayLineupIds.length < cap) {
      awayLineupIds = [...awayLineupIds, waiter.id];
      summaryLines.push(`${waiter.name} entra em ${awayTeam.name}.`);
    } else {
      // Substitui jogador elegível de awayTeam com maior tempo jogado / partidas consecutivas
      const fixedGkCount = availablePlayers.filter((p) => p.isFixedGoalkeeper).length;
      const exitCandidates = awayLineupIds
        .map((id) => playerMap.get(id))
        .filter((p): p is PeladaPlayer => Boolean(p && p.available))
        .filter((p) => {
          // Se existem apenas 2 goleiros fixos, preserva o goleiro fixo no gol enquanto linha roda
          if (fixedGkCount === 2 && p.isFixedGoalkeeper && !waiter.isFixedGoalkeeper) {
            return false;
          }
          return true;
        })
        .sort(compareExitPriority);

      const outgoing = exitCandidates[0];
      if (outgoing) {
        awayLineupIds = awayLineupIds.map((id) =>
          id === outgoing.id ? waiter.id : id
        );
        nextWaitingQueueIds.push(outgoing.id);
        substitutions.push({
          inPlayerId: waiter.id,
          outPlayerId: outgoing.id,
          teamId: awayTeam.id,
          isGoalkeeper: outgoing.id === awayTeam.goalkeeperId,
        });
      } else {
        nextWaitingQueueIds.push(waiter.id);
      }
    }
  }

  const { homeGoalkeeper, awayGoalkeeper } = resolveMatchGoalkeepers({
    homeTeamId: stayingTeam.id,
    awayTeamId: awayTeam.id,
    homeLineupIds,
    awayLineupIds,
    playerMap,
    homePreferredId: stayingTeam.goalkeeperId,
    awayPreferredId: awayTeam.goalkeeperId,
  });

  const finalSummary: string[] = [
    `${stayingTeam.name} permanece em campo.`,
    `${awayTeam.name} segue como adversário.`,
    ...summaryLines,
  ];
  for (const sub of substitutions) {
    const inName = playerMap.get(sub.inPlayerId)?.name ?? "Reserva";
    const outName = playerMap.get(sub.outPlayerId)?.name ?? "Jogador";
    finalSummary.push(
      sub.isGoalkeeper
        ? `${inName} entra no lugar de ${outName} (gol em ${awayTeam.name}).`
        : `${inName} entra no lugar de ${outName} em ${awayTeam.name}.`
    );
  }

  return {
    homeTeamId: stayingTeam.id,
    awayTeamId: awayTeam.id,
    stayingTeamId: stayingTeam.id,
    homeLineupIds,
    awayLineupIds,
    homeGoalkeeper,
    awayGoalkeeper,
    substitutions,
    plannedLoans,
    waitingQueueIds: nextWaitingQueueIds,
    summaryLines: finalSummary,
    requiresTieBreak,
    tieBreakCandidateTeamIds: requiresTieBreak
      ? [lastMatch.homeTeamId, lastMatch.awayTeamId]
      : [],
  };
}

/**
 * Modo RODÍZIO EQUILIBRADO (Seção 15):
 * Seleciona os `2 * N` jogadores com menor tempo jogado / maior tempo aguardando
 * (preservando os 2 goleiros fixos quando existem exatamente 2 goleiros fixos)
 * e distribui em dois times equilibrados para a próxima partida.
 */
function computeBalancedRotationPlan(
  session: PeladaSession,
  lastMatch: PeladaMatch,
  cap: number,
  playerMap: Map<string, PeladaPlayer>,
  availablePlayers: PeladaPlayer[]
): RotationPlan {
  const homeTeam = session.teams[0]!;
  const awayTeam = session.teams[1]!;

  const fixedGks = availablePlayers.filter((p) => p.isFixedGoalkeeper);
  const preserveTwoFixedGks = fixedGks.length === 2;

  const homeLineupIds: string[] = [];
  const awayLineupIds: string[] = [];
  const selectedIds = new Set<string>();

  if (preserveTwoFixedGks) {
    homeLineupIds.push(fixedGks[0]!.id);
    awayLineupIds.push(fixedGks[1]!.id);
    selectedIds.add(fixedGks[0]!.id);
    selectedIds.add(fixedGks[1]!.id);
  }

  const remainingSorted = availablePlayers
    .filter((p) => !selectedIds.has(p.id))
    .sort(compareWaitingPriority);

  const slotsNeeded = cap * 2 - selectedIds.size;
  const playingPool = remainingSorted.slice(0, slotsNeeded);
  const waitingPool = remainingSorted.slice(slotsNeeded);

  // Distribuição serpentina entre os dois times para manter equilíbrio de tempo jogado
  playingPool.forEach((player, idx) => {
    const putHome = idx % 2 === 0;
    if (putHome && homeLineupIds.length < cap) {
      homeLineupIds.push(player.id);
    } else if (awayLineupIds.length < cap) {
      awayLineupIds.push(player.id);
    } else if (homeLineupIds.length < cap) {
      homeLineupIds.push(player.id);
    }
  });

  const { homeGoalkeeper, awayGoalkeeper } = resolveMatchGoalkeepers({
    homeTeamId: homeTeam.id,
    awayTeamId: awayTeam.id,
    homeLineupIds,
    awayLineupIds,
    playerMap,
    homePreferredId: preserveTwoFixedGks ? fixedGks[0]!.id : null,
    awayPreferredId: preserveTwoFixedGks ? fixedGks[1]!.id : null,
  });

  const prevActive = new Set([
    ...lastMatch.homeLineupIds,
    ...lastMatch.awayLineupIds,
  ]);
  const newlyEntering = [...homeLineupIds, ...awayLineupIds].filter(
    (id) => !prevActive.has(id)
  );

  const summaryLines = [
    `Rodízio equilibrado entre ${homeTeam.name} e ${awayTeam.name}.`,
  ];
  if (newlyEntering.length > 0) {
    const names = newlyEntering
      .map((id) => playerMap.get(id)?.name ?? "Jogador")
      .join(", ");
    summaryLines.push(`Entram descansados: ${names}.`);
  }
  if (waitingPool.length > 0) {
    summaryLines.push(
      `${waitingPool.length} ${waitingPool.length === 1 ? "jogador aguarda" : "jogadores aguardam"} a próxima rodada.`
    );
  }

  return {
    homeTeamId: homeTeam.id,
    awayTeamId: awayTeam.id,
    stayingTeamId: null,
    homeLineupIds,
    awayLineupIds,
    homeGoalkeeper,
    awayGoalkeeper,
    substitutions: [],
    plannedLoans: [],
    waitingQueueIds: waitingPool.map((p) => p.id),
    summaryLines,
    requiresTieBreak: false,
    tieBreakCandidateTeamIds: [],
  };
}

/**
 * Permite ao organizador substituir manualmente um jogador emprestado sugerido
 * antes de confirmar o início da próxima partida.
 */
export function replacePlannedLoanPlayer(
  session: PeladaSession,
  currentLoanPlayerId: string,
  replacementPlayerId: string,
  nowMs: number = Date.now()
): PeladaSession {
  const plan = session.nextRotation;
  if (!plan) return session;
  const playerMap = getPlayerMap(session.players);
  const replacement = playerMap.get(replacementPlayerId);
  if (!replacement || !replacement.available) return session;

  // Não permite usar jogador que já está na escalação da próxima partida
  if (
    plan.homeLineupIds.includes(replacementPlayerId) ||
    plan.awayLineupIds.includes(replacementPlayerId)
  ) {
    return session;
  }

  const targetLoan = plan.plannedLoans.find(
    (l) => l.playerId === currentLoanPlayerId
  );
  if (!targetLoan) return session;

  const originTeamId =
    session.teams.find((t) => t.playerIds.includes(replacementPlayerId))?.id ??
    null;

  const nextLoans = plan.plannedLoans.map((l) =>
    l.playerId === currentLoanPlayerId
      ? { ...l, playerId: replacementPlayerId, fromTeamId: originTeamId }
      : l
  );
  const homeLineupIds = plan.homeLineupIds.map((id) =>
    id === currentLoanPlayerId ? replacementPlayerId : id
  );
  const awayLineupIds = plan.awayLineupIds.map((id) =>
    id === currentLoanPlayerId ? replacementPlayerId : id
  );

  const homeGoalkeeper =
    plan.homeGoalkeeper.playerId === currentLoanPlayerId
      ? {
          ...plan.homeGoalkeeper,
          playerId: replacementPlayerId,
          confirmedByOrganizer: true,
        }
      : plan.homeGoalkeeper;
  const awayGoalkeeper =
    plan.awayGoalkeeper.playerId === currentLoanPlayerId
      ? {
          ...plan.awayGoalkeeper,
          playerId: replacementPlayerId,
          confirmedByOrganizer: true,
        }
      : plan.awayGoalkeeper;

  const nextPlan: RotationPlan = {
    ...plan,
    homeLineupIds,
    awayLineupIds,
    homeGoalkeeper,
    awayGoalkeeper,
    plannedLoans: nextLoans,
  };

  return {
    ...session,
    nextRotation: nextPlan,
    updatedAtIso: new Date(nowMs).toISOString(),
    revision: session.revision + 1,
  };
}
