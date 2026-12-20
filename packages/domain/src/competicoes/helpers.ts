import type {
  MatchTimerState,
  PeladaFormat,
  PeladaPlayer,
  PeladaSession,
  PeladaTeam,
} from "@ginga/contracts";

export const DEFAULT_TEAM_PALETTE = [
  { name: "Time Azul", shortCode: "AZL", colorHex: "#2F6BFF" },
  { name: "Time Branco", shortCode: "BRC", colorHex: "#E2E8F0" },
  { name: "Time Verde", shortCode: "VRD", colorHex: "#10B981" },
  { name: "Time Âmbar", shortCode: "AMB", colorHex: "#F59E0B" },
  { name: "Time Ciano", shortCode: "CYN", colorHex: "#00D1FF" },
  { name: "Time Coral", shortCode: "CRL", colorHex: "#EF4444" },
] as const;

export function getTeamCapacity(format: PeladaFormat): number {
  return format === "5+1" ? 6 : 7;
}

export function getMinimumPlayersToStart(format: PeladaFormat): number {
  return getTeamCapacity(format) * 2;
}

/**
 * Limiar padrão da Seção 09:
 * - Fila < ceil(N / 2): priorizar substituições
 * - Fila >= ceil(N / 2): permitir equipe incompleta com empréstimos
 * Em 5+1 (N=6) -> 3 (15/16/17 formam Time C com 3/4/5)
 * Em 6+1 (N=7) -> 4 (15/16/17 priorizam substituições para 1/2/3 reservas)
 */
export function getIncompleteTeamThreshold(format: PeladaFormat): number {
  const n = getTeamCapacity(format);
  return Math.ceil(n / 2);
}

export function fisherYatesShuffle<T>(
  items: readonly T[],
  rng: () => number = Math.random
): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i]!;
    copy[i] = copy[j]!;
    copy[j] = tmp;
  }
  return copy;
}

/**
 * Calcula tempo decorrido confiável baseado em timestamps e acumulado,
 * imune a throttling de setInterval, reload ou suspensão da aba.
 */
export function computeElapsedMatchMs(
  timer: MatchTimerState,
  nowMs: number = Date.now()
): number {
  if (timer.status === "running" && timer.lastResumedAtMs !== null) {
    const liveDelta = Math.max(0, nowMs - timer.lastResumedAtMs);
    return Math.max(0, timer.accumulatedMs + liveDelta);
  }
  return Math.max(0, timer.accumulatedMs);
}

export function getPlayerMap(
  players: readonly PeladaPlayer[]
): Map<string, PeladaPlayer> {
  return new Map(players.map((p) => [p.id, p]));
}

export function getTeamMap(
  teams: readonly PeladaTeam[]
): Map<string, PeladaTeam> {
  return new Map(teams.map((t) => [t.id, t]));
}

export function findPlayerOriginTeamId(
  teams: readonly PeladaTeam[],
  playerId: string
): string | null {
  for (const team of teams) {
    if (team.playerIds.includes(playerId)) {
      return team.id;
    }
  }
  return null;
}

export function createDeterministicId(prefix: string, seedCounter?: number): string {
  if (seedCounter !== undefined) {
    return `${prefix}_${seedCounter}`;
  }
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export interface InvariantCheckResult {
  valid: boolean;
  violations: string[];
}

/**
 * Valida todas as invariantes obrigatórias de domínio da Fase 3 (Seção 18):
 * 1. Nenhum jogador ocupa duas vagas simultaneamente.
 * 2. Nenhum time ultrapassa capacidade N.
 * 3. Jogadores indisponíveis não são escalados em partida ativa ou time pronto.
 * 4. Empréstimos não alteram a equipe de origem.
 * 5. Uma partida não aparece duplicada em completedMatches.
 * 6. Nenhum participante disponível desaparece da sessão (quando sorteado).
 */
export function assertSessionInvariants(
  session: PeladaSession
): InvariantCheckResult {
  const violations: string[] = [];
  const cap = getTeamCapacity(session.format);
  const playerMap = getPlayerMap(session.players);

  // 1 & 2. Verificar duplicidade nos times e limite de capacidade
  const seenInTeams = new Set<string>();
  for (const team of session.teams) {
    if (team.playerIds.length > cap) {
      violations.push(
        `Time '${team.name}' excedeu capacidade (${team.playerIds.length}/${cap}).`
      );
    }
    for (const pid of team.playerIds) {
      if (!playerMap.has(pid)) {
        violations.push(`Jogador inexistente '${pid}' no time '${team.name}'.`);
      }
      if (seenInTeams.has(pid)) {
        violations.push(`Jogador duplicado '${pid}' em múltiplos times.`);
      }
      seenInTeams.add(pid);
    }
  }

  // Verificar fila de espera
  for (const pid of session.waitingQueueIds) {
    if (!playerMap.has(pid)) {
      violations.push(`Jogador inexistente '${pid}' na fila de espera.`);
    }
    if (seenInTeams.has(pid)) {
      violations.push(`Jogador '${pid}' está simultaneamente em um time e na fila.`);
    }
    seenInTeams.add(pid);
  }

  // 6. Se a sessão já possui times sorteados, todo jogador disponível precisa estar alocado
  if (session.teams.length > 0 && session.status !== "setup") {
    for (const p of session.players) {
      if (p.available && !seenInTeams.has(p.id)) {
        violations.push(`Jogador disponível '${p.name}' (${p.id}) desapareceu da alocação.`);
      }
    }
  }

  // Verificar partida ativa
  if (session.activeMatch) {
    const m = session.activeMatch;
    if (m.homeLineupIds.length > cap || m.awayLineupIds.length > cap) {
      violations.push("Escalação da partida ativa excede capacidade.");
    }
    const inMatch = new Set<string>();
    for (const pid of [...m.homeLineupIds, ...m.awayLineupIds]) {
      if (inMatch.has(pid)) {
        violations.push(`Jogador '${pid}' ocupa duas vagas na partida ativa.`);
      }
      inMatch.add(pid);
      const p = playerMap.get(pid);
      if (p && !p.available) {
        violations.push(`Jogador indisponível '${p.name}' escalado na partida ativa.`);
      }
    }
    if (
      m.homeGoalkeeper.playerId &&
      !m.homeLineupIds.includes(m.homeGoalkeeper.playerId)
    ) {
      violations.push("Goleiro mandante não pertence à escalação mandante.");
    }
    if (
      m.awayGoalkeeper.playerId &&
      !m.awayLineupIds.includes(m.awayGoalkeeper.playerId)
    ) {
      violations.push("Goleiro visitante não pertence à escalação visitante.");
    }
    if (
      m.homeGoalkeeper.playerId &&
      m.awayGoalkeeper.playerId &&
      m.homeGoalkeeper.playerId === m.awayGoalkeeper.playerId
    ) {
      violations.push("Mesmo goleiro escalado nas duas equipes.");
    }
    for (const loan of m.loans) {
      if (loan.fromTeamId && loan.fromTeamId === loan.toTeamId) {
        violations.push(`Empréstimo inválido com origem igual ao destino (${loan.playerId}).`);
      }
      if (loan.fromTeamId) {
        const originTeam = session.teams.find((t) => t.id === loan.fromTeamId);
        if (originTeam && !originTeam.playerIds.includes(loan.playerId)) {
          violations.push(
            `Empréstimo alterou equipe de origem de '${loan.playerId}'.`
          );
        }
      }
    }
  }

  // 5. Partidas concluídas sem IDs duplicados
  const matchIds = new Set<string>();
  for (const cm of session.completedMatches) {
    if (matchIds.has(cm.id)) {
      violations.push(`Partida concluída duplicada '${cm.id}'.`);
    }
    matchIds.add(cm.id);
    if (cm.homeScore < 0 || cm.awayScore < 0) {
      violations.push(`Placar negativo detectado na partida '${cm.id}'.`);
    }
  }

  return {
    valid: violations.length === 0,
    violations,
  };
}
