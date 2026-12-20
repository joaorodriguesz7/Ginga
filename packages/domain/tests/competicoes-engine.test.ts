import { describe, expect, it } from "vitest";
import {
  PeladaSessionSchema,
  type ContinuityMode,
  type PeladaFormat,
  type PeladaSession,
} from "@ginga/contracts";
import {
  addPlayersBulkToSession,
  addPlayerToSession,
  assertSessionInvariants,
  buildSessionSummary,
  checkMatchLimits,
  computeElapsedMatchMs,
  correctScore,
  createPeladaSession,
  drawTeamsForSession,
  finishActiveMatch,
  finishPeladaSession,
  pauseMatchTimer,
  recordGoal,
  replacePlannedLoanPlayer,
  resumeMatchTimer,
  selectTieBreakStayingTeam,
  setPlayerAvailability,
  setTeamManualGoalkeeper,
  startNextMatch,
  swapTwoPlayers,
  undoLastGoal,
} from "@ginga/domain";

function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function buildSessionWithPlayers(params: {
  count: number;
  format: PeladaFormat;
  continuityMode?: ContinuityMode;
  fixedGoalkeepers?: number;
  volunteerGoalkeepers?: number;
  seed?: number;
}): PeladaSession {
  let session = createPeladaSession({
    id: `sess_${params.count}_${params.format}`,
    name: `Pelada Teste ${params.count}`,
    format: params.format,
    continuityMode: params.continuityMode ?? "winner_stays",
    durationLimitMin: 10,
    goalLimit: 3,
    nowMs: 1_700_000_000_000,
  });

  const fixedGk = params.fixedGoalkeepers ?? 0;
  const volGk = params.volunteerGoalkeepers ?? 0;

  for (let i = 1; i <= params.count; i++) {
    session = addPlayerToSession(
      session,
      {
        id: `p_${String(i).padStart(2, "0")}`,
        name: `Jogador ${i}`,
        isFixedGoalkeeper: i <= fixedGk,
        canPlayGoalkeeper: i > fixedGk && i <= fixedGk + volGk,
      },
      1_700_000_000_000 + i * 1000
    );
  }

  const draw = drawTeamsForSession(session, {
    rng: createSeededRng(params.seed ?? 42),
    nowMs: 1_700_000_100_000,
  });
  if (!draw.ok) {
    throw new Error(draw.errorMessage ?? "Falha no sorteio de teste.");
  }
  return draw.session;
}

describe("GINGA Competições — Motor de Domínio (Fase 3)", () => {
  it("valida quantidade insuficiente, exata, 1 reserva, equipe incompleta, 3 equipes e >3 equipes (12 a 26 jogadores)", () => {
    // Insuficiente: 11 em 5+1 e 13 em 6+1
    let s11 = createPeladaSession({ format: "5+1" });
    s11 = addPlayersBulkToSession(
      s11,
      Array.from({ length: 11 }, (_, i) => `Atleta ${i + 1}`).join("\n")
    );
    const draw11 = drawTeamsForSession(s11);
    expect(draw11.ok).toBe(false);
    expect(draw11.missingPlayersCount).toBe(1);

    let s13_61 = createPeladaSession({ format: "6+1" });
    s13_61 = addPlayersBulkToSession(
      s13_61,
      Array.from({ length: 13 }, (_, i) => `Atleta ${i + 1}`).join(", ")
    );
    const draw13_61 = drawTeamsForSession(s13_61);
    expect(draw13_61.ok).toBe(false);
    expect(draw13_61.missingPlayersCount).toBe(1);

    // Exata: 12 em 5+1 (6x6, 0 reservas) e 14 em 6+1 (7x7, 0 reservas)
    const s12 = buildSessionWithPlayers({ count: 12, format: "5+1" });
    expect(s12.teams.map((t) => t.playerIds.length)).toEqual([6, 6]);
    expect(s12.waitingQueueIds).toHaveLength(0);
    expect(assertSessionInvariants(s12).valid).toBe(true);

    const s14 = buildSessionWithPlayers({ count: 14, format: "6+1" });
    expect(s14.teams.map((t) => t.playerIds.length)).toEqual([7, 7]);
    expect(s14.waitingQueueIds).toHaveLength(0);

    // 1 reserva: 13 em 5+1 e 15 em 6+1
    const s13 = buildSessionWithPlayers({ count: 13, format: "5+1" });
    expect(s13.teams.map((t) => t.playerIds.length)).toEqual([6, 6]);
    expect(s13.waitingQueueIds).toHaveLength(1);

    const s15_61 = buildSessionWithPlayers({ count: 15, format: "6+1" });
    expect(s15_61.teams.map((t) => t.playerIds.length)).toEqual([7, 7]);
    expect(s15_61.waitingQueueIds).toHaveLength(1);

    // 15, 16, 17 em 5+1 -> formam Time C incompleto (3, 4, 5)
    expect(
      buildSessionWithPlayers({ count: 15, format: "5+1" }).teams.map(
        (t) => t.playerIds.length
      )
    ).toEqual([6, 6, 3]);
    expect(
      buildSessionWithPlayers({ count: 16, format: "5+1" }).teams.map(
        (t) => t.playerIds.length
      )
    ).toEqual([6, 6, 4]);
    expect(
      buildSessionWithPlayers({ count: 17, format: "5+1" }).teams.map(
        (t) => t.playerIds.length
      )
    ).toEqual([6, 6, 5]);

    // 3 equipes completas: 18 em 5+1 e 21 em 6+1
    expect(
      buildSessionWithPlayers({ count: 18, format: "5+1" }).teams.map(
        (t) => t.playerIds.length
      )
    ).toEqual([6, 6, 6]);
    expect(
      buildSessionWithPlayers({ count: 21, format: "6+1" }).teams.map(
        (t) => t.playerIds.length
      )
    ).toEqual([7, 7, 7]);

    // Mais de 3 equipes: 26 em 5+1 (4 completas + 2 fila)
    const s26 = buildSessionWithPlayers({ count: 26, format: "5+1" });
    expect(s26.teams.map((t) => t.playerIds.length)).toEqual([6, 6, 6, 6]);
    expect(s26.waitingQueueIds).toHaveLength(2);
    expect(assertSessionInvariants(s26).valid).toBe(true);
  });

  it("permite nomes repetidos mantendo identificadores únicos independentes", () => {
    let s = createPeladaSession({ format: "5+1" });
    s = addPlayersBulkToSession(s, "João\nJoão\nPedro, Pedro");
    expect(s.players).toHaveLength(4);
    const uniqueIds = new Set(s.players.map((p) => p.id));
    expect(uniqueIds.size).toBe(4);
  });

  it("cenário obrigatório: 17 jogadores em 5+1 com empréstimo inteligente preservando origem e recalculo se Time C vencer", () => {
    let s = buildSessionWithPlayers({
      count: 17,
      format: "5+1",
      fixedGoalkeepers: 2,
    });
    const teamA = s.teams[0]!;
    const teamB = s.teams[1]!;
    const teamC = s.teams[2]!;
    expect(teamC.playerIds).toHaveLength(5);

    // Partida 1: A vence B (2x0)
    s = startNextMatch(s, 1_700_000_200_000);
    s = recordGoal(s, teamA.id, 1_700_000_260_000);
    s = recordGoal(s, teamA.id, 1_700_000_320_000);
    s = finishActiveMatch(s, { nowMs: 1_700_000_800_000 });

    // Plano da Partida 2: A permanece, C entra com 1 empréstimo de B (nunca de A!)
    const plan2 = s.nextRotation!;
    expect(plan2.homeTeamId).toBe(teamA.id);
    expect(plan2.awayTeamId).toBe(teamC.id);
    expect(plan2.plannedLoans).toHaveLength(1);
    const loan = plan2.plannedLoans[0]!;
    expect(loan.toTeamId).toBe(teamC.id);
    expect(loan.fromTeamId).toBe(teamB.id);
    expect(plan2.homeLineupIds).not.toContain(loan.playerId);

    // Organizador pode substituir manualmente o jogador emprestado por outro de B
    const anotherFromB = teamB.playerIds.find((id) => id !== loan.playerId)!;
    s = replacePlannedLoanPlayer(s, loan.playerId, anotherFromB);
    expect(s.nextRotation!.plannedLoans[0]!.playerId).toBe(anotherFromB);

    // Iniciar Partida 2 e verificar que origem de `anotherFromB` continua sendo Time B
    s = startNextMatch(s, 1_700_000_820_000);
    expect(s.activeMatch!.loans).toHaveLength(1);
    expect(s.activeMatch!.awayLineupIds).toHaveLength(6);
    expect(s.teams.find((t) => t.id === teamB.id)!.playerIds).toContain(anotherFromB);
    expect(s.teams.find((t) => t.id === teamC.id)!.playerIds).not.toContain(anotherFromB);
    expect(assertSessionInvariants(s).valid).toBe(true);

    // Time C vence Time A -> empréstimo anterior é resolvido e novo empréstimo é recalculado para C enfrentar B!
    s = recordGoal(s, teamC.id, 1_700_000_900_000);
    s = finishActiveMatch(s, { nowMs: 1_700_001_400_000 });
    expect(s.loanHistory).toHaveLength(1);
    expect(s.loanHistory[0]!.endedAtMs).toBe(1_700_001_400_000);
    expect(s.nextRotation!.homeTeamId).toBe(teamC.id);
    expect(s.nextRotation!.awayTeamId).toBe(teamB.id);
    expect(s.nextRotation!.plannedLoans).toHaveLength(1);
    // Candidato agora não pode pertencer a B (adversário) nem a C -> vem de A!
    expect(s.nextRotation!.plannedLoans[0]!.fromTeamId).toBe(teamA.id);
  });

  it("cenário obrigatório: 15 jogadores em 6+1 garante entrada imediata do único reserva via substituição", () => {
    let s = buildSessionWithPlayers({
      count: 15,
      format: "6+1",
      fixedGoalkeepers: 2,
    });
    const soleReserveId = s.waitingQueueIds[0]!;
    expect(soleReserveId).toBeTruthy();

    s = startNextMatch(s, 1_700_000_200_000);
    s = recordGoal(s, s.teams[0]!.id, 1_700_000_300_000);
    s = finishActiveMatch(s, { nowMs: 1_700_000_800_000 });

    const plan = s.nextRotation!;
    expect(plan.substitutions).toHaveLength(1);
    expect(plan.substitutions[0]!.inPlayerId).toBe(soleReserveId);
    expect(plan.awayLineupIds).toContain(soleReserveId);

    // Inicia Partida 2: reserva está em campo e jogador substituído aguarda na fila
    s = startNextMatch(s, 1_700_000_850_000);
    expect(s.activeMatch!.awayLineupIds).toContain(soleReserveId);
    expect(s.waitingQueueIds).toContain(plan.substitutions[0]!.outPlayerId);
    expect(assertSessionInvariants(s).valid).toBe(true);
  });

  it("goleiros: 0 goleiros (visível), 1 goleiro, 2 goleiros fixos mantidos nos gols e troca manual", () => {
    // 0 goleiros: marca source='rotation' e confirmedByOrganizer=false (visível ao organizador)
    let s0 = buildSessionWithPlayers({ count: 12, format: "5+1", fixedGoalkeepers: 0 });
    s0 = startNextMatch(s0, 1_700_000_200_000);
    expect(s0.activeMatch!.homeGoalkeeper.source).toBe("rotation");
    expect(s0.activeMatch!.homeGoalkeeper.confirmedByOrganizer).toBe(false);
    expect(s0.activeMatch!.homeGoalkeeper.playerId).not.toBe(
      s0.activeMatch!.awayGoalkeeper.playerId
    );

    // 1 goleiro fixo + 1 voluntário
    let s1 = buildSessionWithPlayers({
      count: 12,
      format: "5+1",
      fixedGoalkeepers: 1,
      volunteerGoalkeepers: 1,
    });
    s1 = startNextMatch(s1, 1_700_000_200_000);
    const sources = [
      s1.activeMatch!.homeGoalkeeper.source,
      s1.activeMatch!.awayGoalkeeper.source,
    ];
    expect(sources).toContain("fixed");

    // 2 goleiros fixos em rodízio equilibrado com 15 jogadores permanecem nos dois gols
    let s2 = buildSessionWithPlayers({
      count: 15,
      format: "6+1",
      continuityMode: "balanced_rotation",
      fixedGoalkeepers: 2,
    });
    const fixedIds = s2.players.filter((p) => p.isFixedGoalkeeper).map((p) => p.id);
    s2 = startNextMatch(s2, 1_700_000_200_000);
    s2 = finishActiveMatch(s2, { nowMs: 1_700_000_800_000 });
    expect(fixedIds).toContain(s2.nextRotation!.homeGoalkeeper.playerId);
    expect(fixedIds).toContain(s2.nextRotation!.awayGoalkeeper.playerId);

    // Troca manual de goleiro na tela de equipes
    const manualTarget = s0.teams[0]!.playerIds[2]!;
    const sManual = setTeamManualGoalkeeper(s0, s0.teams[0]!.id, manualTarget);
    expect(sManual.teams[0]!.goalkeeperId).toBe(manualTarget);
  });

  it("empate exige escolha manual, placar bloqueia negativo, cronômetro recupera após pausa/reload e bloqueia encerramento duplicado", () => {
    let s = buildSessionWithPlayers({ count: 12, format: "5+1" });
    const homeId = s.teams[0]!.id;
    const awayId = s.teams[1]!.id;

    // Troca manual entre dois jogadores antes de iniciar
    const pA = s.teams[0]!.playerIds[0]!;
    const pB = s.teams[1]!.playerIds[0]!;
    s = swapTwoPlayers(s, pA, pB);
    expect(s.teams[0]!.playerIds).toContain(pB);
    expect(s.teams[1]!.playerIds).toContain(pA);

    // Iniciar e testar placar + desfazer + correção não-negativa
    s = startNextMatch(s, 10_000);
    s = correctScore(s, homeId, -2, 11_000);
    expect(s.activeMatch!.homeScore).toBe(0);
    s = recordGoal(s, homeId, 20_000);
    s = recordGoal(s, awayId, 30_000);
    s = recordGoal(s, homeId, 40_000);
    s = undoLastGoal(s, 45_000);
    expect(s.activeMatch!.homeScore).toBe(1);
    expect(s.activeMatch!.awayScore).toBe(1);

    // Cronômetro baseado em timestamps com pausa e retomada após suspensão da aba
    s = pauseMatchTimer(s, 70_000); // 60s corridos
    expect(computeElapsedMatchMs(s.activeMatch!.timer, 120_000)).toBe(60_000);
    s = resumeMatchTimer(s, 130_000); // ficou 60s pausado
    expect(computeElapsedMatchMs(s.activeMatch!.timer, 190_000)).toBe(120_000);
    // Simula limite de 10 minutos atingido sem encerramento automático silencioso
    expect(checkMatchLimits(s, 130_000 + 600_000).timeLimitReached).toBe(true);
    expect(s.activeMatch!.status).toBe("live");

    // Encerrar empatado (1x1) -> requer desempate manual
    s = finishActiveMatch(s, { nowMs: 190_000 });
    expect(s.completedMatches).toHaveLength(1);
    expect(s.completedMatches[0]!.durationMs).toBe(120_000);
    expect(s.nextRotation!.requiresTieBreak).toBe(true);

    // Tentativa de encerramento duplicado falha com segurança
    expect(() => finishActiveMatch(s, { nowMs: 195_000 })).toThrow();

    // Organizador escolhe visitante para permanecer após empate
    s = selectTieBreakStayingTeam(s, awayId, 192_000);
    expect(s.nextRotation!.requiresTieBreak).toBe(false);
    expect(s.nextRotation!.stayingTeamId).toBe(awayId);

    // Entrada tardia e saída antecipada durante sessão
    s = addPlayerToSession(s, { id: "late_1", name: "Chegou Depois" }, 200_000);
    expect(s.players.some((p) => p.id === "late_1")).toBe(true);
    const leavingPlayerId = s.players[0]!.id;
    s = setPlayerAvailability(s, leavingPlayerId, false, 205_000);
    expect(s.players.find((p) => p.id === leavingPlayerId)!.available).toBe(false);

    // Encerrar sessão e validar schema Zod + resumo
    const ended = finishPeladaSession(s, 210_000);
    expect(PeladaSessionSchema.safeParse(ended).success).toBe(true);
    const summary = buildSessionSummary(ended);
    expect(summary.totalMatches).toBe(1);
    expect(summary.totalDurationMs).toBe(120_000);
  });

  it("simulação automatizada de 120 partidas consecutivas: 17 jogadores 5+1 (vencedor permanece + empréstimos)", () => {
    const rng = createSeededRng(20260501);
    let s = buildSessionWithPlayers({
      count: 17,
      format: "5+1",
      continuityMode: "winner_stays",
      fixedGoalkeepers: 2,
      seed: 101,
    });

    let clock = 1_700_000_200_000;
    for (let i = 0; i < 120; i++) {
      s = startNextMatch(s, clock);
      const checkLive = assertSessionInvariants(s);
      expect(checkLive.valid, checkLive.violations.join("; ")).toBe(true);

      const m = s.activeMatch!;
      expect(m.homeLineupIds).toHaveLength(6);
      expect(m.awayLineupIds).toHaveLength(6);

      // Resultado variado (incluindo vitórias consecutivas e empates)
      const roll = rng();
      if (roll < 0.45) {
        s = recordGoal(s, m.homeTeamId, clock + 60_000);
      } else if (roll < 0.85) {
        s = recordGoal(s, m.awayTeamId, clock + 60_000);
      } else {
        s = recordGoal(s, m.homeTeamId, clock + 40_000);
        s = recordGoal(s, m.awayTeamId, clock + 80_000);
      }

      clock += 600_000;
      const tieBreakId =
        roll >= 0.85 ? (i % 2 === 0 ? m.homeTeamId : m.awayTeamId) : null;
      s = finishActiveMatch(s, { nowMs: clock, tieBreakStayingTeamId: tieBreakId });
      const checkAfter = assertSessionInvariants(s);
      expect(checkAfter.valid, checkAfter.violations.join("; ")).toBe(true);
      clock += 30_000;
    }

    expect(s.completedMatches).toHaveLength(120);
    expect(s.players).toHaveLength(17);
    // Todos os 17 jogadores jogaram regularmente e nenhum empréstimo ficou em aberto
    expect(s.loanHistory.every((l) => l.endedAtMs !== null)).toBe(true);
    const minMatches = Math.min(...s.players.map((p) => p.stats.matchesPlayed));
    expect(minMatches).toBeGreaterThan(20);
  });

  it("simulação automatizada de 120 partidas consecutivas: 15 jogadores 6+1 (único reserva gira sem espera excessiva)", () => {
    let s = buildSessionWithPlayers({
      count: 15,
      format: "6+1",
      continuityMode: "winner_stays",
      fixedGoalkeepers: 2,
      seed: 202,
    });

    let clock = 1_700_000_200_000;
    for (let i = 0; i < 120; i++) {
      s = startNextMatch(s, clock);
      expect(assertSessionInvariants(s).valid).toBe(true);
      const m = s.activeMatch!;
      // Alterna vencedor a cada 2 jogos para testar vencedor consecutivo + troca
      const winner = i % 3 === 0 ? m.awayTeamId : m.homeTeamId;
      s = recordGoal(s, winner, clock + 90_000);
      clock += 600_000;
      s = finishActiveMatch(s, { nowMs: clock });
      expect(assertSessionInvariants(s).valid).toBe(true);
      clock += 20_000;
    }

    expect(s.completedMatches).toHaveLength(120);
    // Ninguém ficou travado na fila: todos os 15 atletas participaram amplamente
    const minMatches = Math.min(...s.players.map((p) => p.stats.matchesPlayed));
    expect(minMatches).toBeGreaterThan(70);
  });

  it("simulação automatizada de 120 partidas consecutivas: 16 jogadores 6+1 em modo rodízio equilibrado", () => {
    let s = buildSessionWithPlayers({
      count: 16,
      format: "6+1",
      continuityMode: "balanced_rotation",
      fixedGoalkeepers: 2,
      seed: 303,
    });

    let clock = 1_700_000_200_000;
    for (let i = 0; i < 120; i++) {
      s = startNextMatch(s, clock);
      expect(assertSessionInvariants(s).valid).toBe(true);
      const m = s.activeMatch!;
      s = recordGoal(s, i % 2 === 0 ? m.homeTeamId : m.awayTeamId, clock + 60_000);
      clock += 600_000;
      s = finishActiveMatch(s, { nowMs: clock });
      expect(assertSessionInvariants(s).valid).toBe(true);
      clock += 20_000;
    }

    // No modo equilibrado com 2 goleiros fixos, os 14 jogadores de linha devem ter distribuição quase exata!
    const outfieldPlayers = s.players.filter((p) => !p.isFixedGoalkeeper);
    const playTimes = outfieldPlayers.map((p) => p.stats.playTimeMs);
    const spreadMatches =
      (Math.max(...playTimes) - Math.min(...playTimes)) / 600_000;
    expect(spreadMatches).toBeLessThanOrEqual(2);
  });
});
