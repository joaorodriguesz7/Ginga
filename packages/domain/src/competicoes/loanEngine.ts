import type {
  PeladaPlayer,
  PeladaTeam,
  PlannedLoan,
  TemporaryLoan,
} from "@ginga/contracts";
import { findPlayerOriginTeamId } from "./helpers";

export interface LoanSelectionParams {
  players: readonly PeladaPlayer[];
  teams: readonly PeladaTeam[];
  targetTeamId: string;
  /** Jogadores já na equipe alvo (não podem ser emprestados a ela) */
  targetMemberIds: readonly string[];
  /** Jogadores da equipe adversária que permanecerá em campo (proibidos como candidatos) */
  excludedOpponentIds: readonly string[];
  /** Jogadores preferenciais (ex.: equipe que acabou de sair) recebem leve bônus só no desempate */
  preferredPoolIds?: readonly string[];
  neededCount: number;
  needGoalkeeper: boolean;
}

/**
 * Motor de Empréstimo Inteligente (Seção 08):
 * Prioriza candidatos disponíveis (fora da equipe adversária e fora da equipe alvo) por:
 * 1. Disponibilidade (`available === true`)
 * 2. Menor tempo efetivamente jogado (`playTimeMs`)
 * 3. Maior tempo aguardando (`waitTimeMs`)
 * 4. Menor quantidade de partidas consecutivas (`consecutiveMatches`)
 * 5. Menor quantidade de empréstimos anteriores (`loansCount`)
 * 6. Disponibilidade para a posição necessária (goleiro fixo / joga no gol quando `needGoalkeeper`)
 * 7. Desempate determinístico (preferência por pool recém-saído, `joinedAtMs`, `id`).
 */
export function selectLoanCandidates(params: LoanSelectionParams): PlannedLoan[] {
  const {
    players,
    teams,
    targetTeamId,
    targetMemberIds,
    excludedOpponentIds,
    preferredPoolIds = [],
    neededCount,
    needGoalkeeper,
  } = params;

  if (neededCount <= 0) return [];

  const excluded = new Set([...targetMemberIds, ...excludedOpponentIds]);
  const preferredSet = new Set(preferredPoolIds);

  const eligible = players.filter((p) => p.available && !excluded.has(p.id));
  if (eligible.length === 0) return [];

  const chosen: PlannedLoan[] = [];
  const chosenIds = new Set<string>();

  const makeComparator = (prioritizeGk: boolean) => (a: PeladaPlayer, b: PeladaPlayer) => {
    if (prioritizeGk) {
      const aGkScore = a.isFixedGoalkeeper ? 2 : a.canPlayGoalkeeper ? 1 : 0;
      const bGkScore = b.isFixedGoalkeeper ? 2 : b.canPlayGoalkeeper ? 1 : 0;
      if (aGkScore !== bGkScore) return bGkScore - aGkScore;
    }
    if (a.stats.playTimeMs !== b.stats.playTimeMs) {
      return a.stats.playTimeMs - b.stats.playTimeMs;
    }
    if (a.stats.waitTimeMs !== b.stats.waitTimeMs) {
      return b.stats.waitTimeMs - a.stats.waitTimeMs;
    }
    if (a.stats.consecutiveMatches !== b.stats.consecutiveMatches) {
      return a.stats.consecutiveMatches - b.stats.consecutiveMatches;
    }
    if (a.stats.loansCount !== b.stats.loansCount) {
      return a.stats.loansCount - b.stats.loansCount;
    }
    const aPref = preferredSet.has(a.id) ? 1 : 0;
    const bPref = preferredSet.has(b.id) ? 1 : 0;
    if (aPref !== bPref) return bPref - aPref;
    if (a.joinedAtMs !== b.joinedAtMs) {
      return a.joinedAtMs - b.joinedAtMs;
    }
    return a.id.localeCompare(b.id);
  };

  // Se a equipe precisa de goleiro e há candidato apto, seleciona primeiro o goleiro emprestado
  if (needGoalkeeper) {
    const gkCandidates = [...eligible].sort(makeComparator(true));
    const gkPick = gkCandidates[0];
    if (gkPick) {
      chosenIds.add(gkPick.id);
      chosen.push({
        playerId: gkPick.id,
        fromTeamId: findPlayerOriginTeamId(teams, gkPick.id),
        toTeamId: targetTeamId,
        role: "goalkeeper",
      });
    }
  }

  const remaining = eligible
    .filter((p) => !chosenIds.has(p.id))
    .sort(makeComparator(false));

  for (const cand of remaining) {
    if (chosen.length >= neededCount) break;
    chosenIds.add(cand.id);
    chosen.push({
      playerId: cand.id,
      fromTeamId: findPlayerOriginTeamId(teams, cand.id),
      toTeamId: targetTeamId,
      role: "outfield",
    });
  }

  return chosen;
}

export function materializeTemporaryLoans(params: {
  plannedLoans: readonly PlannedLoan[];
  matchId: string;
  startedAtMs: number;
}): TemporaryLoan[] {
  return params.plannedLoans.map((plan, idx) => ({
    id: `loan_${params.matchId}_${idx + 1}_${plan.playerId}`,
    playerId: plan.playerId,
    fromTeamId: plan.fromTeamId,
    toTeamId: plan.toTeamId,
    role: plan.role,
    matchId: params.matchId,
    startedAtMs: params.startedAtMs,
    endedAtMs: null,
  }));
}

export function resolveLoansOnMatchEnd(
  loans: readonly TemporaryLoan[],
  endedAtMs: number
): TemporaryLoan[] {
  return loans.map((loan) => ({
    ...loan,
    endedAtMs: loan.endedAtMs ?? endedAtMs,
  }));
}
