import type {
  GoalkeeperAssignment,
  PeladaMatch,
  PeladaPlayer,
  PeladaSession,
  PeladaTeam,
  TemporaryLoan,
} from "@ginga/contracts";
import { resolveMatchGoalkeepers } from "./goalkeeperManager";
import {
  computeElapsedMatchMs,
  createDeterministicId,
  getMinimumPlayersToStart,
  getPlayerMap,
  getTeamCapacity,
  getTeamMap,
} from "./helpers";
import {
  materializeTemporaryLoans,
  resolveLoansOnMatchEnd,
} from "./loanEngine";
import { computeNextMatchPlan } from "./rotationEngine";

export interface MatchLimitStatus {
  timeLimitReached: boolean;
  goalLimitReached: boolean;
  elapsedMs: number;
}

export function checkMatchLimits(
  session: PeladaSession,
  nowMs: number = Date.now()
): MatchLimitStatus {
  const match = session.activeMatch;
  if (!match) {
    return { timeLimitReached: false, goalLimitReached: false, elapsedMs: 0 };
  }
  const elapsedMs = computeElapsedMatchMs(match.timer, nowMs);
  const timeLimitReached =
    session.durationLimitMin !== null &&
    elapsedMs >= session.durationLimitMin * 60 * 1000;
  const goalLimitReached =
    session.goalLimit !== null &&
    (match.homeScore >= session.goalLimit || match.awayScore >= session.goalLimit);

  return { timeLimitReached, goalLimitReached, elapsedMs };
}

/**
 * Inicia a primeira partida (status `ready`) ou a próxima partida (status `between_matches`)
 * aplicando automaticamente o plano de rodízio e empréstimos já calculado.
 */
export function startNextMatch(
  session: PeladaSession,
  nowMs: number = Date.now()
): PeladaSession {
  if (session.activeMatch && session.activeMatch.status === "live") {
    throw new Error("Já existe uma partida em andamento nesta sessão.");
  }

  const availableCount = session.players.filter((p) => p.available).length;
  const minRequired = getMinimumPlayersToStart(session.format);
  if (availableCount < minRequired) {
    throw new Error(
      `Jogadores insuficientes (${availableCount}/${minRequired}) para iniciar a partida.`
    );
  }

  const playerMap = getPlayerMap(session.players);
  const nextIndex = session.completedMatches.length + 1;
  const matchId = createDeterministicId(`match_${nextIndex}`, nextIndex);

  let homeTeamId: string;
  let awayTeamId: string;
  let homeLineupIds: string[];
  let awayLineupIds: string[];
  let homeGoalkeeper: GoalkeeperAssignment;
  let awayGoalkeeper: GoalkeeperAssignment;
  let loans: TemporaryLoan[] = [];
  let teams = session.teams.map((t) => ({ ...t, playerIds: [...t.playerIds] }));
  let teamQueueIds = [...session.teamQueueIds];
  let waitingQueueIds = [...session.waitingQueueIds];

  if (session.nextRotation) {
    const plan = session.nextRotation;
    homeTeamId = plan.homeTeamId;
    awayTeamId = plan.awayTeamId;
    homeLineupIds = [...plan.homeLineupIds];
    awayLineupIds = [...plan.awayLineupIds];
    homeGoalkeeper = { ...plan.homeGoalkeeper };
    awayGoalkeeper = { ...plan.awayGoalkeeper };
    loans = materializeTemporaryLoans({
      plannedLoans: plan.plannedLoans,
      matchId,
      startedAtMs: nowMs,
    });

    // Aplica substituições de fila pequena (ex.: 15 em 6+1) e atualiza teamQueueIds
    if (session.continuityMode === "balanced_rotation") {
      // No modo equilibrado, atualiza os dois times base com a divisão mais justa
      const cap = getTeamCapacity(session.format);
      teams = teams.map((t) => {
        if (t.id === homeTeamId) {
          return {
            ...t,
            playerIds: homeLineupIds.slice(0, cap),
            goalkeeperId: homeGoalkeeper.playerId,
          };
        }
        if (t.id === awayTeamId) {
          return {
            ...t,
            playerIds: awayLineupIds.slice(0, cap),
            goalkeeperId: awayGoalkeeper.playerId,
          };
        }
        return { ...t, playerIds: [] };
      });
      teams = teams.filter((t) => t.id === homeTeamId || t.id === awayTeamId);
      teamQueueIds = [homeTeamId, awayTeamId];
      waitingQueueIds = [...plan.waitingQueueIds];
    } else {
      // No modo vencedor permanece:
      // - NUNCA altera a equipe de origem dos jogadores emprestados!
      // - Aplica substituições legítimas de fila pequena (< ceil(N/2)) na equipe desafiante
      for (const sub of plan.substitutions) {
        teams = teams.map((t) => {
          if (t.id !== sub.teamId) return t;
          return {
            ...t,
            playerIds: t.playerIds.map((pid) =>
              pid === sub.outPlayerId ? sub.inPlayerId : pid
            ),
            goalkeeperId:
              t.goalkeeperId === sub.outPlayerId ? sub.inPlayerId : t.goalkeeperId,
          };
        });
      }
      // Também adiciona eventuais reservas que preencheram vaga aberta por saída antecipada
      const loanedIds = new Set(plan.plannedLoans.map((l) => l.playerId));
      const allAssignedToTeams = new Set(teams.flatMap((t) => t.playerIds));
      for (const pid of homeLineupIds) {
        if (!loanedIds.has(pid) && !allAssignedToTeams.has(pid)) {
          const team = teams.find((t) => t.id === homeTeamId);
          if (team && team.playerIds.length < getTeamCapacity(session.format)) {
            team.playerIds.push(pid);
            allAssignedToTeams.add(pid);
          }
        }
      }
      for (const pid of awayLineupIds) {
        if (!loanedIds.has(pid) && !allAssignedToTeams.has(pid)) {
          const team = teams.find((t) => t.id === awayTeamId);
          if (team && team.playerIds.length < getTeamCapacity(session.format)) {
            team.playerIds.push(pid);
            allAssignedToTeams.add(pid);
          }
        }
      }

      // Reordena fila de times colocando a equipe que saiu no final
      const others = teamQueueIds.filter(
        (id) => id !== homeTeamId && id !== awayTeamId && teams.some((t) => t.id === id)
      );
      teamQueueIds = [homeTeamId, awayTeamId, ...others];

      // Recalcula waitingQueueIds contendo apenas disponíveis que não pertencem a nenhum time
      const inAnyTeam = new Set(teams.flatMap((t) => t.playerIds));
      waitingQueueIds = [
        ...plan.waitingQueueIds.filter((id) => !inAnyTeam.has(id)),
        ...session.players
          .filter((p) => p.available && !inAnyTeam.has(p.id) && !plan.waitingQueueIds.includes(p.id))
          .map((p) => p.id),
      ];
    }
  } else {
    // Primeira partida da sessão
    const teamMap = getTeamMap(teams);
    const homeTeam = teamMap.get(teamQueueIds[0] ?? "") ?? teams[0];
    const awayTeam = teamMap.get(teamQueueIds[1] ?? "") ?? teams[1];
    if (!homeTeam || !awayTeam) {
      throw new Error("Sorteie ao menos duas equipes antes de iniciar a partida.");
    }
    homeTeamId = homeTeam.id;
    awayTeamId = awayTeam.id;
    homeLineupIds = homeTeam.playerIds.filter((id) => playerMap.get(id)?.available);
    awayLineupIds = awayTeam.playerIds.filter((id) => playerMap.get(id)?.available);
    const gks = resolveMatchGoalkeepers({
      homeTeamId,
      awayTeamId,
      homeLineupIds,
      awayLineupIds,
      playerMap,
      homePreferredId: homeTeam.goalkeeperId,
      awayPreferredId: awayTeam.goalkeeperId,
    });
    homeGoalkeeper = gks.homeGoalkeeper;
    awayGoalkeeper = gks.awayGoalkeeper;
  }

  const newMatch: PeladaMatch = {
    id: matchId,
    index: nextIndex,
    status: "live",
    homeTeamId,
    awayTeamId,
    homeLineupIds,
    awayLineupIds,
    homeGoalkeeper,
    awayGoalkeeper,
    homeScore: 0,
    awayScore: 0,
    loans,
    timer: {
      status: "running",
      startedAtMs: nowMs,
      lastResumedAtMs: nowMs,
      accumulatedMs: 0,
      endedAtMs: null,
    },
    events: [
      {
        id: `evt_start_${nextIndex}`,
        type: "start",
        teamId: null,
        delta: 0,
        timestampMs: nowMs,
      },
    ],
    winnerTeamId: null,
    isDraw: false,
    stayingTeamId: null,
    durationMs: 0,
    finishedAtMs: null,
  };

  return {
    ...session,
    status: "live",
    teams,
    teamQueueIds,
    waitingQueueIds,
    activeMatch: newMatch,
    nextRotation: null,
    updatedAtIso: new Date(nowMs).toISOString(),
    revision: session.revision + 1,
  };
}

export function recordGoal(
  session: PeladaSession,
  teamId: string,
  nowMs: number = Date.now()
): PeladaSession {
  const match = session.activeMatch;
  if (!match || match.status !== "live") return session;
  if (teamId !== match.homeTeamId && teamId !== match.awayTeamId) return session;

  const isHome = teamId === match.homeTeamId;
  const nextMatch: PeladaMatch = {
    ...match,
    homeScore: isHome ? match.homeScore + 1 : match.homeScore,
    awayScore: isHome ? match.awayScore : match.awayScore + 1,
    events: [
      ...match.events,
      {
        id: `evt_goal_${match.events.length + 1}`,
        type: "goal",
        teamId,
        delta: 1,
        timestampMs: nowMs,
      },
    ],
  };

  return {
    ...session,
    activeMatch: nextMatch,
    updatedAtIso: new Date(nowMs).toISOString(),
    revision: session.revision + 1,
  };
}

export function undoLastGoal(
  session: PeladaSession,
  nowMs: number = Date.now()
): PeladaSession {
  const match = session.activeMatch;
  if (!match || match.status !== "live") return session;

  // Encontra o último gol ainda não desfeito
  let lastGoalTeamId: string | null = null;
  let pendingUndos = 0;
  for (let i = match.events.length - 1; i >= 0; i--) {
    const evt = match.events[i]!;
    if (evt.type === "undo_goal") {
      pendingUndos++;
    } else if (evt.type === "goal") {
      if (pendingUndos > 0) {
        pendingUndos--;
      } else {
        lastGoalTeamId = evt.teamId;
        break;
      }
    }
  }
  if (!lastGoalTeamId) return session;

  const isHome = lastGoalTeamId === match.homeTeamId;
  if ((isHome && match.homeScore <= 0) || (!isHome && match.awayScore <= 0)) {
    return session;
  }

  const nextMatch: PeladaMatch = {
    ...match,
    homeScore: isHome ? Math.max(0, match.homeScore - 1) : match.homeScore,
    awayScore: isHome ? match.awayScore : Math.max(0, match.awayScore - 1),
    events: [
      ...match.events,
      {
        id: `evt_undo_${match.events.length + 1}`,
        type: "undo_goal",
        teamId: lastGoalTeamId,
        delta: -1,
        timestampMs: nowMs,
      },
    ],
  };

  return {
    ...session,
    activeMatch: nextMatch,
    updatedAtIso: new Date(nowMs).toISOString(),
    revision: session.revision + 1,
  };
}

export function correctScore(
  session: PeladaSession,
  teamId: string,
  delta: number,
  nowMs: number = Date.now()
): PeladaSession {
  const match = session.activeMatch;
  if (!match || match.status !== "live") return session;
  if (teamId !== match.homeTeamId && teamId !== match.awayTeamId) return session;
  if (delta === 0) return session;

  const isHome = teamId === match.homeTeamId;
  const nextHome = isHome ? Math.max(0, match.homeScore + delta) : match.homeScore;
  const nextAway = isHome ? match.awayScore : Math.max(0, match.awayScore + delta);
  if (nextHome === match.homeScore && nextAway === match.awayScore) return session;

  const nextMatch: PeladaMatch = {
    ...match,
    homeScore: nextHome,
    awayScore: nextAway,
    events: [
      ...match.events,
      {
        id: `evt_corr_${match.events.length + 1}`,
        type: "score_correction",
        teamId,
        delta,
        timestampMs: nowMs,
      },
    ],
  };

  return {
    ...session,
    activeMatch: nextMatch,
    updatedAtIso: new Date(nowMs).toISOString(),
    revision: session.revision + 1,
  };
}

export function pauseMatchTimer(
  session: PeladaSession,
  nowMs: number = Date.now()
): PeladaSession {
  const match = session.activeMatch;
  if (!match || match.status !== "live" || match.timer.status !== "running") {
    return session;
  }

  const accumulatedMs = computeElapsedMatchMs(match.timer, nowMs);
  return {
    ...session,
    activeMatch: {
      ...match,
      timer: {
        ...match.timer,
        status: "paused",
        accumulatedMs,
        lastResumedAtMs: null,
      },
      events: [
        ...match.events,
        {
          id: `evt_pause_${match.events.length + 1}`,
          type: "pause",
          teamId: null,
          delta: 0,
          timestampMs: nowMs,
        },
      ],
    },
    updatedAtIso: new Date(nowMs).toISOString(),
    revision: session.revision + 1,
  };
}

export function resumeMatchTimer(
  session: PeladaSession,
  nowMs: number = Date.now()
): PeladaSession {
  const match = session.activeMatch;
  if (!match || match.status !== "live" || match.timer.status !== "paused") {
    return session;
  }

  return {
    ...session,
    activeMatch: {
      ...match,
      timer: {
        ...match.timer,
        status: "running",
        lastResumedAtMs: nowMs,
      },
      events: [
        ...match.events,
        {
          id: `evt_resume_${match.events.length + 1}`,
          type: "resume",
          teamId: null,
          delta: 0,
          timestampMs: nowMs,
        },
      ],
    },
    updatedAtIso: new Date(nowMs).toISOString(),
    revision: session.revision + 1,
  };
}

/**
 * Encerra a partida ativa de forma idempotente (nunca encerra duas vezes):
 * 1. Registra resultado e tempo real decorrido.
 * 2. Atualiza estatísticas individuais (tempo jogado, tempo aguardando, consecutivas, goleiro, empréstimos).
 * 3. Resolve empréstimos ativos preservando a equipe de origem.
 * 4. Atualiza estatísticas dos times.
 * 5. Calcula automaticamente o plano da próxima partida (`nextRotation`).
 */
export function finishActiveMatch(
  session: PeladaSession,
  options: { nowMs?: number; tieBreakStayingTeamId?: string | null } = {}
): PeladaSession {
  const match = session.activeMatch;
  if (!match || match.status !== "live") {
    throw new Error("Não há partida ativa para encerrar.");
  }
  if (session.completedMatches.some((m) => m.id === match.id)) {
    throw new Error(`Partida '${match.id}' já foi encerrada anteriormente.`);
  }

  const nowMs = options.nowMs ?? Date.now();
  const durationMs = computeElapsedMatchMs(match.timer, nowMs);
  const isDraw = match.homeScore === match.awayScore;
  const winnerTeamId = isDraw
    ? null
    : match.homeScore > match.awayScore
      ? match.homeTeamId
      : match.awayTeamId;
  const stayingTeamId =
    session.continuityMode === "balanced_rotation"
      ? null
      : winnerTeamId ?? options.tieBreakStayingTeamId ?? null;

  const resolvedLoans = resolveLoansOnMatchEnd(match.loans, nowMs);

  const finishedMatch: PeladaMatch = {
    ...match,
    status: "finished",
    loans: resolvedLoans,
    winnerTeamId,
    isDraw,
    stayingTeamId,
    durationMs,
    finishedAtMs: nowMs,
    timer: {
      ...match.timer,
      status: "ended",
      accumulatedMs: durationMs,
      lastResumedAtMs: null,
      endedAtMs: nowMs,
    },
    events: [
      ...match.events,
      {
        id: `evt_end_${match.events.length + 1}`,
        type: "end",
        teamId: winnerTeamId,
        delta: 0,
        timestampMs: nowMs,
      },
    ],
  };

  // Atualizar participação individual
  const playingIds = new Set([...match.homeLineupIds, ...match.awayLineupIds]);
  const gkIds = new Set(
    [match.homeGoalkeeper.playerId, match.awayGoalkeeper.playerId].filter(
      (id): id is string => Boolean(id)
    )
  );
  const loanedIds = new Set(resolvedLoans.map((l) => l.playerId));

  const nextPlayers: PeladaPlayer[] = session.players.map((p) => {
    if (playingIds.has(p.id)) {
      return {
        ...p,
        stats: {
          ...p.stats,
          matchesPlayed: p.stats.matchesPlayed + 1,
          playTimeMs: p.stats.playTimeMs + durationMs,
          consecutiveMatches: p.stats.consecutiveMatches + 1,
          loansCount: p.stats.loansCount + (loanedIds.has(p.id) ? 1 : 0),
          goalkeeperTimeMs: p.stats.goalkeeperTimeMs + (gkIds.has(p.id) ? durationMs : 0),
          lastPlayedMatchIndex: match.index,
        },
      };
    }
    if (p.available) {
      return {
        ...p,
        stats: {
          ...p.stats,
          waitTimeMs: p.stats.waitTimeMs + durationMs,
          consecutiveMatches: 0,
        },
      };
    }
    return {
      ...p,
      stats: {
        ...p.stats,
        consecutiveMatches: 0,
      },
    };
  });

  // Atualizar placar histórico dos times
  const nextTeams: PeladaTeam[] = session.teams.map((t) => {
    if (t.id === match.homeTeamId) {
      return {
        ...t,
        wins: t.wins + (winnerTeamId === t.id ? 1 : 0),
        draws: t.draws + (isDraw ? 1 : 0),
        losses: t.losses + (!isDraw && winnerTeamId !== t.id ? 1 : 0),
        goalsFor: t.goalsFor + match.homeScore,
        goalsAgainst: t.goalsAgainst + match.awayScore,
      };
    }
    if (t.id === match.awayTeamId) {
      return {
        ...t,
        wins: t.wins + (winnerTeamId === t.id ? 1 : 0),
        draws: t.draws + (isDraw ? 1 : 0),
        losses: t.losses + (!isDraw && winnerTeamId !== t.id ? 1 : 0),
        goalsFor: t.goalsFor + match.awayScore,
        goalsAgainst: t.goalsAgainst + match.homeScore,
      };
    }
    return t;
  });

  // Atualizar fila de times: equipe que saiu vai para o final da fila
  let nextTeamQueueIds = [...session.teamQueueIds];
  if (stayingTeamId) {
    const leavingTeamId =
      stayingTeamId === match.homeTeamId ? match.awayTeamId : match.homeTeamId;
    const waitingTeams = nextTeamQueueIds.filter(
      (id) => id !== stayingTeamId && id !== leavingTeamId
    );
    nextTeamQueueIds = [stayingTeamId, ...waitingTeams, leavingTeamId];
  }

  const intermediateSession: PeladaSession = {
    ...session,
    status: "between_matches",
    players: nextPlayers,
    teams: nextTeams,
    teamQueueIds: nextTeamQueueIds,
    activeMatch: null,
    completedMatches: [...session.completedMatches, finishedMatch],
    loanHistory: [...session.loanHistory, ...resolvedLoans],
    updatedAtIso: new Date(nowMs).toISOString(),
    revision: session.revision + 1,
  };

  const nextRotation = computeNextMatchPlan(intermediateSession, finishedMatch, {
    tieBreakStayingTeamId: options.tieBreakStayingTeamId,
  });

  return {
    ...intermediateSession,
    nextRotation,
  };
}

/**
 * Resolve desempate manual no modo vencedor permanece sem alterar a partida já concluída.
 */
export function selectTieBreakStayingTeam(
  session: PeladaSession,
  stayingTeamId: string,
  nowMs: number = Date.now()
): PeladaSession {
  const lastMatch = session.completedMatches[session.completedMatches.length - 1];
  if (!lastMatch) return session;
  if (
    stayingTeamId !== lastMatch.homeTeamId &&
    stayingTeamId !== lastMatch.awayTeamId
  ) {
    return session;
  }

  const leavingTeamId =
    stayingTeamId === lastMatch.homeTeamId
      ? lastMatch.awayTeamId
      : lastMatch.homeTeamId;
  const waitingTeams = session.teamQueueIds.filter(
    (id) => id !== stayingTeamId && id !== leavingTeamId
  );
  const nextTeamQueueIds = [stayingTeamId, ...waitingTeams, leavingTeamId];

  const updatedSession: PeladaSession = {
    ...session,
    teamQueueIds: nextTeamQueueIds,
    updatedAtIso: new Date(nowMs).toISOString(),
    revision: session.revision + 1,
  };

  const nextRotation = computeNextMatchPlan(updatedSession, lastMatch, {
    tieBreakStayingTeamId: stayingTeamId,
  });

  return {
    ...updatedSession,
    nextRotation,
  };
}

export function finishPeladaSession(
  session: PeladaSession,
  nowMs: number = Date.now()
): PeladaSession {
  let working = session;
  if (working.activeMatch && working.activeMatch.status === "live") {
    working = finishActiveMatch(working, { nowMs });
  }
  return {
    ...working,
    status: "finished",
    nextRotation: null,
    finishedAtIso: new Date(nowMs).toISOString(),
    updatedAtIso: new Date(nowMs).toISOString(),
    revision: working.revision + 1,
  };
}

export interface SessionSummaryData {
  totalMatches: number;
  totalDurationMs: number;
  participantsCount: number;
  totalLoans: number;
  teamStandings: PeladaTeam[];
  playerParticipation: PeladaPlayer[];
}

export function buildSessionSummary(session: PeladaSession): SessionSummaryData {
  const totalDurationMs = session.completedMatches.reduce(
    (acc, m) => acc + m.durationMs,
    0
  );
  const teamStandings = [...session.teams].sort((a, b) => {
    if (b.wins !== a.wins) return b.wins - a.wins;
    const diffA = a.goalsFor - a.goalsAgainst;
    const diffB = b.goalsFor - b.goalsAgainst;
    if (diffB !== diffA) return diffB - diffA;
    return b.goalsFor - a.goalsFor;
  });
  const playerParticipation = [...session.players].sort(
    (a, b) => b.stats.playTimeMs - a.stats.playTimeMs
  );

  return {
    totalMatches: session.completedMatches.length,
    totalDurationMs,
    participantsCount: session.players.length,
    totalLoans: session.loanHistory.length,
    teamStandings,
    playerParticipation,
  };
}
