import type {
  ContinuityMode,
  PeladaFormat,
  PeladaPlayer,
  PeladaSession,
  PeladaTeam,
} from "@ginga/contracts";
import { resolveMatchGoalkeepers } from "./goalkeeperManager";
import {
  createDeterministicId,
  DEFAULT_TEAM_PALETTE,
  fisherYatesShuffle,
  getIncompleteTeamThreshold,
  getMinimumPlayersToStart,
  getPlayerMap,
  getTeamCapacity,
} from "./helpers";

export interface CreateSessionInput {
  id?: string;
  name?: string;
  format?: PeladaFormat;
  continuityMode?: ContinuityMode;
  durationLimitMin?: number | null;
  goalLimit?: number | null;
  nowMs?: number;
}

export function createPeladaSession(input: CreateSessionInput = {}): PeladaSession {
  const nowMs = input.nowMs ?? Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const dateLabel = new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
  }).format(new Date(nowMs));
  const format = input.format ?? "6+1";

  return {
    schemaVersion: "1.0.0",
    id: input.id ?? createDeterministicId("pelada"),
    name: input.name?.trim() || `Pelada ${dateLabel}`,
    createdAtIso: nowIso,
    updatedAtIso: nowIso,
    finishedAtIso: null,
    format,
    continuityMode: input.continuityMode ?? "winner_stays",
    durationLimitMin: input.durationLimitMin === undefined ? 10 : input.durationLimitMin,
    goalLimit: input.goalLimit === undefined ? null : input.goalLimit,
    status: "setup",
    players: [],
    teams: [],
    teamQueueIds: [],
    waitingQueueIds: [],
    activeMatch: null,
    nextRotation: null,
    completedMatches: [],
    loanHistory: [],
    revision: 1,
  };
}

export function updateSessionConfig(
  session: PeladaSession,
  patch: Partial<
    Pick<
      PeladaSession,
      "name" | "format" | "continuityMode" | "durationLimitMin" | "goalLimit"
    >
  >,
  nowMs: number = Date.now()
): PeladaSession {
  const nextFormat = patch.format ?? session.format;
  const formatChanged = nextFormat !== session.format;
  return {
    ...session,
    name: patch.name !== undefined ? patch.name.trim() || session.name : session.name,
    format: nextFormat,
    continuityMode: patch.continuityMode ?? session.continuityMode,
    durationLimitMin:
      patch.durationLimitMin !== undefined
        ? patch.durationLimitMin
        : session.durationLimitMin,
    goalLimit: patch.goalLimit !== undefined ? patch.goalLimit : session.goalLimit,
    // Se mudar formato antes de jogar, limpa times anteriores para novo sorteio coerente
    teams: formatChanged && session.completedMatches.length === 0 ? [] : session.teams,
    teamQueueIds:
      formatChanged && session.completedMatches.length === 0 ? [] : session.teamQueueIds,
    waitingQueueIds:
      formatChanged && session.completedMatches.length === 0 ? [] : session.waitingQueueIds,
    status:
      formatChanged && session.completedMatches.length === 0 ? "setup" : session.status,
    updatedAtIso: new Date(nowMs).toISOString(),
    revision: session.revision + 1,
  };
}

export interface AddPlayerInput {
  id?: string;
  name: string;
  isFixedGoalkeeper?: boolean;
  canPlayGoalkeeper?: boolean;
}

export function addPlayerToSession(
  session: PeladaSession,
  input: AddPlayerInput,
  nowMs: number = Date.now()
): PeladaSession {
  const trimmed = input.name.trim();
  if (!trimmed) return session;

  const isFixed = Boolean(input.isFixedGoalkeeper);
  const newPlayer: PeladaPlayer = {
    id: input.id ?? createDeterministicId("ply"),
    name: trimmed,
    isFixedGoalkeeper: isFixed,
    canPlayGoalkeeper: isFixed || Boolean(input.canPlayGoalkeeper),
    available: true,
    joinedAtMs: nowMs,
    leftAtMs: null,
    stats: {
      matchesPlayed: 0,
      playTimeMs: 0,
      waitTimeMs: 0,
      consecutiveMatches: 0,
      loansCount: 0,
      goalkeeperTimeMs: 0,
      lastPlayedMatchIndex: null,
    },
  };

  // Se a sessão já está sorteada (entrada tardia), integra à equipe incompleta ou fila de espera
  const teams = session.teams.map((t) => ({ ...t, playerIds: [...t.playerIds] }));
  let waitingQueueIds = [...session.waitingQueueIds];
  let teamQueueIds = [...session.teamQueueIds];

  if (teams.length > 0 && session.status !== "setup") {
    const cap = getTeamCapacity(session.format);
    const incompleteTeam = teams.find(
      (t) =>
        t.playerIds.length < cap &&
        t.id !== session.activeMatch?.homeTeamId &&
        t.id !== session.activeMatch?.awayTeamId
    );
    if (incompleteTeam) {
      incompleteTeam.playerIds.push(newPlayer.id);
    } else {
      waitingQueueIds.push(newPlayer.id);
      const threshold = getIncompleteTeamThreshold(session.format);
      if (waitingQueueIds.length >= threshold) {
        const nextIdx = teams.length;
        const palette = DEFAULT_TEAM_PALETTE[nextIdx % DEFAULT_TEAM_PALETTE.length]!;
        const newTeamId = `team_${nextIdx + 1}`;
        const promotedIds = waitingQueueIds.slice(0, cap);
        waitingQueueIds = waitingQueueIds.slice(cap);
        teams.push({
          id: newTeamId,
          name: palette.name,
          shortCode: palette.shortCode,
          colorHex: palette.colorHex,
          playerIds: promotedIds,
          goalkeeperId: null,
          wins: 0,
          draws: 0,
          losses: 0,
          goalsFor: 0,
          goalsAgainst: 0,
        });
        teamQueueIds = [...teamQueueIds, newTeamId];
      }
    }
  }

  return {
    ...session,
    players: [...session.players, newPlayer],
    teams,
    teamQueueIds,
    waitingQueueIds,
    updatedAtIso: new Date(nowMs).toISOString(),
    revision: session.revision + 1,
  };
}

/**
 * Adiciona múltiplos nomes separados por quebras de linha ou vírgulas.
 * Permite nomes repetidos gerando IDs únicos independentes.
 */
export function addPlayersBulkToSession(
  session: PeladaSession,
  rawText: string,
  nowMs: number = Date.now()
): PeladaSession {
  const names = rawText
    .split(/[\n,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  let next = session;
  names.forEach((name, idx) => {
    next = addPlayerToSession(
      next,
      {
        id: createDeterministicId(`ply_${idx}`),
        name,
      },
      nowMs + idx
    );
  });
  return next;
}

export function updatePlayerInSession(
  session: PeladaSession,
  playerId: string,
  patch: Partial<Pick<PeladaPlayer, "name" | "isFixedGoalkeeper" | "canPlayGoalkeeper">>,
  nowMs: number = Date.now()
): PeladaSession {
  return {
    ...session,
    players: session.players.map((p) => {
      if (p.id !== playerId) return p;
      const nextFixed =
        patch.isFixedGoalkeeper !== undefined
          ? patch.isFixedGoalkeeper
          : p.isFixedGoalkeeper;
      const nextCanGk = nextFixed
        ? true
        : patch.canPlayGoalkeeper !== undefined
          ? patch.canPlayGoalkeeper
          : p.canPlayGoalkeeper;
      return {
        ...p,
        name: patch.name !== undefined ? patch.name.trim() || p.name : p.name,
        isFixedGoalkeeper: nextFixed,
        canPlayGoalkeeper: nextCanGk,
      };
    }),
    updatedAtIso: new Date(nowMs).toISOString(),
    revision: session.revision + 1,
  };
}

export function removePlayerFromSession(
  session: PeladaSession,
  playerId: string,
  nowMs: number = Date.now()
): PeladaSession {
  // Não remove fisicamente jogador que já participou de partidas concluídas (preserva histórico)
  const participated = session.completedMatches.some(
    (m) => m.homeLineupIds.includes(playerId) || m.awayLineupIds.includes(playerId)
  );
  if (participated) {
    return setPlayerAvailability(session, playerId, false, nowMs);
  }

  return {
    ...session,
    players: session.players.filter((p) => p.id !== playerId),
    teams: session.teams.map((t) => ({
      ...t,
      playerIds: t.playerIds.filter((id) => id !== playerId),
      goalkeeperId: t.goalkeeperId === playerId ? null : t.goalkeeperId,
    })),
    waitingQueueIds: session.waitingQueueIds.filter((id) => id !== playerId),
    updatedAtIso: new Date(nowMs).toISOString(),
    revision: session.revision + 1,
  };
}

/**
 * Marca saída antecipada (`available=false`) ou retorno (`available=true`) de um jogador.
 */
export function setPlayerAvailability(
  session: PeladaSession,
  playerId: string,
  available: boolean,
  nowMs: number = Date.now()
): PeladaSession {
  const players = session.players.map((p) =>
    p.id === playerId
      ? { ...p, available, leftAtMs: available ? null : nowMs }
      : p
  );

  let teams = session.teams.map((t) => ({
    ...t,
    playerIds: available ? [...t.playerIds] : t.playerIds.filter((id) => id !== playerId),
    goalkeeperId: !available && t.goalkeeperId === playerId ? null : t.goalkeeperId,
  }));
  let waitingQueueIds = session.waitingQueueIds.filter((id) => id !== playerId);

  if (available && teams.length > 0) {
    const cap = getTeamCapacity(session.format);
    const alreadyInTeam = teams.some((t) => t.playerIds.includes(playerId));
    if (!alreadyInTeam) {
      const targetTeam = teams.find((t) => t.playerIds.length < cap);
      if (targetTeam) {
        targetTeam.playerIds.push(playerId);
      } else {
        waitingQueueIds = [...waitingQueueIds, playerId];
      }
    }
  }

  // Remove times que ficaram completamente vazios fora da partida ativa
  const activeIds = new Set(
    [session.activeMatch?.homeTeamId, session.activeMatch?.awayTeamId].filter(Boolean)
  );
  teams = teams.filter((t) => t.playerIds.length > 0 || activeIds.has(t.id));
  const validTeamIds = new Set(teams.map((t) => t.id));
  const teamQueueIds = session.teamQueueIds.filter((id) => validTeamIds.has(id));

  return {
    ...session,
    players,
    teams,
    teamQueueIds,
    waitingQueueIds,
    updatedAtIso: new Date(nowMs).toISOString(),
    revision: session.revision + 1,
  };
}

export interface DrawTeamsResult {
  ok: boolean;
  session: PeladaSession;
  missingPlayersCount: number;
  errorMessage: string | null;
}

/**
 * Motor de sorteio instantâneo com Fisher-Yates, distribuição equilibrada de goleiros
 * e tratamento automático de quantidades irregulares (Seções 06 e 07).
 */
export function drawTeamsForSession(
  session: PeladaSession,
  options: { rng?: () => number; nowMs?: number } = {}
): DrawTeamsResult {
  const rng = options.rng ?? Math.random;
  const nowMs = options.nowMs ?? Date.now();
  const cap = getTeamCapacity(session.format);
  const minToStart = getMinimumPlayersToStart(session.format);
  const availablePlayers = session.players.filter((p) => p.available);

  if (availablePlayers.length < minToStart) {
    const missing = minToStart - availablePlayers.length;
    return {
      ok: false,
      session,
      missingPlayersCount: missing,
      errorMessage: `Faltam ${missing} ${missing === 1 ? "jogador" : "jogadores"} para formar duas equipes completas no formato ${session.format}.`,
    };
  }

  const fullTeamsCount = Math.floor(availablePlayers.length / cap);
  const remainderCount = availablePlayers.length % cap;
  const incompleteThreshold = getIncompleteTeamThreshold(session.format);
  const createIncompleteTeam = remainderCount >= incompleteThreshold;
  const totalTeams = fullTeamsCount + (createIncompleteTeam ? 1 : 0);

  // Separar goleiros fixos e jogadores de linha com Fisher-Yates
  const fixedGks = fisherYatesShuffle(
    availablePlayers.filter((p) => p.isFixedGoalkeeper),
    rng
  );
  const outfieldPool = fisherYatesShuffle(
    availablePlayers.filter((p) => !p.isFixedGoalkeeper),
    rng
  );

  const teams: PeladaTeam[] = Array.from({ length: totalTeams }, (_, idx) => {
    const palette = DEFAULT_TEAM_PALETTE[idx % DEFAULT_TEAM_PALETTE.length]!;
    return {
      id: `team_${idx + 1}`,
      name: palette.name,
      shortCode: palette.shortCode,
      colorHex: palette.colorHex,
      playerIds: [],
      goalkeeperId: null,
      wins: 0,
      draws: 0,
      losses: 0,
      goalsFor: 0,
      goalsAgainst: 0,
    };
  });

  // 1. Distribuir até 1 goleiro fixo por equipe (priorizando as duas equipes que iniciam em campo)
  const overflowGks: PeladaPlayer[] = [];
  fixedGks.forEach((gk, idx) => {
    const targetTeam = teams[idx];
    if (targetTeam && targetTeam.playerIds.length < cap) {
      targetTeam.playerIds.push(gk.id);
      targetTeam.goalkeeperId = gk.id;
    } else {
      overflowGks.push(gk);
    }
  });

  const combinedPool = [...outfieldPool, ...overflowGks];
  let cursor = 0;

  // 2. Completar todas as equipes cheias (capacidade N)
  for (let t = 0; t < fullTeamsCount; t++) {
    const team = teams[t]!;
    while (team.playerIds.length < cap && cursor < combinedPool.length) {
      team.playerIds.push(combinedPool[cursor]!.id);
      cursor++;
    }
  }

  // 3. Alocar excedentes em equipe incompleta (>= ceil(N/2)) ou fila de espera (< ceil(N/2))
  const waitingQueueIds: string[] = [];
  if (createIncompleteTeam) {
    const lastTeam = teams[teams.length - 1]!;
    while (cursor < combinedPool.length && lastTeam.playerIds.length < cap) {
      lastTeam.playerIds.push(combinedPool[cursor]!.id);
      cursor++;
    }
  }
  while (cursor < combinedPool.length) {
    waitingQueueIds.push(combinedPool[cursor]!.id);
    cursor++;
  }

  // Preserva em team.goalkeeperId apenas goleiros fixos declarados;
  // quando não há goleiro fixo, a sugestão de rodízio/voluntário permanece visível e não-confirmada
  const playerMap = getPlayerMap(session.players);
  if (teams[0] && teams[1]) {
    const { homeGoalkeeper, awayGoalkeeper } = resolveMatchGoalkeepers({
      homeTeamId: teams[0].id,
      awayTeamId: teams[1].id,
      homeLineupIds: teams[0].playerIds,
      awayLineupIds: teams[1].playerIds,
      playerMap,
      homePreferredId: teams[0].goalkeeperId,
      awayPreferredId: teams[1].goalkeeperId,
    });
    teams[0].goalkeeperId =
      homeGoalkeeper.source === "fixed" ? homeGoalkeeper.playerId : null;
    teams[1].goalkeeperId =
      awayGoalkeeper.source === "fixed" ? awayGoalkeeper.playerId : null;
  }

  const nextSession: PeladaSession = {
    ...session,
    status: "ready",
    teams,
    teamQueueIds: teams.map((t) => t.id),
    waitingQueueIds,
    activeMatch: null,
    nextRotation: null,
    updatedAtIso: new Date(nowMs).toISOString(),
    revision: session.revision + 1,
  };

  return {
    ok: true,
    session: nextSession,
    missingPlayersCount: 0,
    errorMessage: null,
  };
}

/**
 * Troca manual entre quaisquer dois jogadores (entre times ou entre time e fila de espera)
 * com 2 toques no mobile, sem precisar arrastar elementos.
 */
export function swapTwoPlayers(
  session: PeladaSession,
  playerAId: string,
  playerBId: string,
  nowMs: number = Date.now()
): PeladaSession {
  if (playerAId === playerBId) return session;

  const teams = session.teams.map((t) => ({ ...t, playerIds: [...t.playerIds] }));
  const waitingQueueIds = [...session.waitingQueueIds];

  const locate = (pid: string): { kind: "team"; teamIdx: number; idx: number } | { kind: "queue"; idx: number } | null => {
    for (let t = 0; t < teams.length; t++) {
      const idx = teams[t]!.playerIds.indexOf(pid);
      if (idx >= 0) return { kind: "team", teamIdx: t, idx };
    }
    const qIdx = waitingQueueIds.indexOf(pid);
    if (qIdx >= 0) return { kind: "queue", idx: qIdx };
    return null;
  };

  const locA = locate(playerAId);
  const locB = locate(playerBId);
  if (!locA || !locB) return session;

  if (locA.kind === "team") teams[locA.teamIdx]!.playerIds[locA.idx] = playerBId;
  else waitingQueueIds[locA.idx] = playerBId;

  if (locB.kind === "team") teams[locB.teamIdx]!.playerIds[locB.idx] = playerAId;
  else waitingQueueIds[locB.idx] = playerAId;

  // Atualizar goleiros caso o goleiro tenha sido trocado
  const playerMap = getPlayerMap(session.players);
  for (const team of teams) {
    if (team.goalkeeperId && !team.playerIds.includes(team.goalkeeperId)) {
      const replacementGk = team.playerIds.find((id) => playerMap.get(id)?.isFixedGoalkeeper) ?? team.playerIds[0] ?? null;
      team.goalkeeperId = replacementGk;
    }
  }

  return {
    ...session,
    teams,
    waitingQueueIds,
    updatedAtIso: new Date(nowMs).toISOString(),
    revision: session.revision + 1,
  };
}

export function setTeamManualGoalkeeper(
  session: PeladaSession,
  teamId: string,
  playerId: string,
  nowMs: number = Date.now()
): PeladaSession {
  return {
    ...session,
    teams: session.teams.map((t) =>
      t.id === teamId && t.playerIds.includes(playerId)
        ? { ...t, goalkeeperId: playerId }
        : t
    ),
    updatedAtIso: new Date(nowMs).toISOString(),
    revision: session.revision + 1,
  };
}

export function updateTeamIdentity(
  session: PeladaSession,
  teamId: string,
  patch: Partial<Pick<PeladaTeam, "name" | "shortCode" | "colorHex">>,
  nowMs: number = Date.now()
): PeladaSession {
  return {
    ...session,
    teams: session.teams.map((t) =>
      t.id === teamId
        ? {
            ...t,
            name: patch.name?.trim() || t.name,
            shortCode: patch.shortCode?.trim().toUpperCase().slice(0, 6) || t.shortCode,
            colorHex: patch.colorHex || t.colorHex,
          }
        : t
    ),
    updatedAtIso: new Date(nowMs).toISOString(),
    revision: session.revision + 1,
  };
}
