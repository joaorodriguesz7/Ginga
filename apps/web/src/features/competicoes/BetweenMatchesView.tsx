"use client";

import * as React from "react";
import { LayoutGroup, motion } from "motion/react";
import {
  ArrowRight,
  CheckCircle2,
  Flag,
  Play,
  RefreshCw,
} from "lucide-react";
import type { PeladaSession } from "@ginga/contracts";
import {
  getPlayerMap,
  getTeamMap,
  replacePlannedLoanPlayer,
  selectTieBreakStayingTeam,
} from "@ginga/domain";
import {
  Badge,
  BottomSheet,
  Button,
  Dialog,
  formatMatchClock,
  GINGA_EASE,
  TeamIndicator,
} from "@/design-system";
import { useMotionPreference } from "@/lib/motionPreference";

export interface BetweenMatchesViewProps {
  session: PeladaSession;
  onChangeSession: (next: PeladaSession) => void;
  onStartNextMatch: () => void;
  onFinishSession: () => void;
}

export function BetweenMatchesView({
  session,
  onChangeSession,
  onStartNextMatch,
  onFinishSession,
}: BetweenMatchesViewProps) {
  const { reducedMotion } = useMotionPreference();
  const [loanToEditPlayerId, setLoanToEditPlayerId] = React.useState<string | null>(null);
  const [confirmEndSession, setConfirmEndSession] = React.useState(false);

  const playerMap = React.useMemo(() => getPlayerMap(session.players), [session.players]);
  const teamMap = React.useMemo(() => getTeamMap(session.teams), [session.teams]);
  const lastMatch = session.completedMatches[session.completedMatches.length - 1];
  const plan = session.nextRotation;

  if (!lastMatch || !plan) return null;

  const lastHome = teamMap.get(lastMatch.homeTeamId);
  const lastAway = teamMap.get(lastMatch.awayTeamId);
  const nextHome = teamMap.get(plan.homeTeamId);
  const nextAway = teamMap.get(plan.awayTeamId);

  const occupiedIds = new Set([...plan.homeLineupIds, ...plan.awayLineupIds]);
  const loanReplacementCandidates = session.players.filter(
    (p) => p.available && !occupiedIds.has(p.id)
  );

  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-6 px-4 pt-4 pb-10 sm:px-6 lg:px-12 lg:pt-6">
      {/* Resultado editorial do jogo recém-encerrado */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border-subtle)] pb-4">
        <div className="flex items-center gap-3">
          <CheckCircle2 className="h-5 w-5 text-[var(--color-success)] shrink-0" aria-hidden="true" />
          <div>
            <span className="font-mono text-[11px] uppercase tracking-[0.07em] text-[var(--color-text-muted)]">
              JOGO #{lastMatch.index} ENCERRADO ·{" "}
              {formatMatchClock(Math.floor(lastMatch.durationMs / 1000))}
            </span>
            <p className="ginga-condensed text-2xl font-bold uppercase leading-tight text-[var(--color-text-primary)] tabular-nums">
              {lastHome?.name} {lastMatch.homeScore} × {lastMatch.awayScore} {lastAway?.name}
            </p>
          </div>
        </div>
        <Badge tone="neutral">{session.completedMatches.length} jogo(s) na pelada</Badge>
      </div>

      {/* Caso empate ainda sem desempate */}
      {plan.requiresTieBreak && (
        <div className="flex flex-col gap-3 border-l-2 border-[var(--color-warning)] bg-[var(--color-warning-soft)] p-4 rounded-[var(--radius-sm)]">
          <p className="text-sm font-semibold text-[var(--color-warning)]">
            Empate registrado — escolha qual equipe permanece em campo:
          </p>
          <div className="grid grid-cols-2 gap-2.5">
            {plan.tieBreakCandidateTeamIds.map((tid) => {
              const t = teamMap.get(tid);
              return (
                <Button
                  key={tid}
                  variant="primary"
                  size="md"
                  onClick={() => onChangeSession(selectTieBreakStayingTeam(session, tid))}
                >
                  Fica {t?.name ?? tid}
                </Button>
              );
            })}
          </div>
        </div>
      )}

      {/* Próxima partida pronta — composição editorial sem caixa pesada */}
      <section className="flex flex-col gap-5">
        <header className="flex flex-wrap items-end justify-between gap-2 border-b-2 border-[var(--color-text-primary)] pb-3">
          <div>
            <span className="ginga-section-label block">
              Próxima partida pronta
            </span>
            <h1 className="ginga-task-title mt-1">
              {nextHome?.name}{" "}
              <em
                className="not-italic text-[var(--color-primary-text)]"
                style={{
                  fontFamily: "var(--font-cover-editorial)",
                  fontStyle: "italic",
                  fontWeight: 400,
                }}
              >
                ×
              </em>{" "}
              {nextAway?.name}
            </h1>
          </div>
          <Badge tone="primary" dot>
            JOGO #{session.completedMatches.length + 1}
          </Badge>
        </header>

        {/* Lista de resumo humano (quem fica, quem entra, devoluções, empréstimos) */}
        <ul className="flex flex-col gap-2 border-l-2 border-[var(--color-primary-text)] pl-4 text-sm text-[var(--color-text-primary)]">
          {plan.summaryLines.map((line, i) => (
            <li key={i} className="flex items-start gap-2">
              <ArrowRight
                className="h-4 w-4 text-[var(--color-primary-text)] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <span>{line}</span>
            </li>
          ))}
        </ul>

        {/* Empréstimos planejados com opção de troca manual em 1 toque */}
        {plan.plannedLoans.length > 0 && (
          <div className="flex flex-col gap-2 border-t border-[var(--color-border-subtle)] pt-4">
            <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--color-text-muted)]">
              Empréstimos sugeridos (editáveis)
            </span>
            {plan.plannedLoans.map((loan) => {
              const p = playerMap.get(loan.playerId);
              const toTeam = teamMap.get(loan.toTeamId);
              const fromTeam = loan.fromTeamId ? teamMap.get(loan.fromTeamId) : null;
              return (
                <div
                  key={loan.playerId}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-[var(--color-accent-border)] bg-[var(--color-accent-soft)] px-3.5 py-2.5"
                >
                  <div className="text-xs text-[var(--color-text-primary)]">
                    <strong>{p?.name}</strong>{" "}
                    <span className="text-[var(--color-text-secondary)]">
                      ({fromTeam ? `origem: ${fromTeam.shortCode}` : "fila"} → completa{" "}
                      {toTeam?.name}
                      {loan.role === "goalkeeper" ? " no gol" : ""} · volta ao fim do jogo)
                    </span>
                  </div>
                  {loanReplacementCandidates.length > 0 && (
                    <Button
                      size="sm"
                      variant="secondary"
                      leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
                      onClick={() => setLoanToEditPlayerId(loan.playerId)}
                    >
                      Trocar
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Escalações lado a lado — anima mudança de posição/empréstimo por ID estável */}
        <LayoutGroup id="competicoes-between-lineups">
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 border-t border-[var(--color-border-subtle)] pt-4">
            {[
              {
                team: nextHome,
                ids: plan.homeLineupIds,
                gkId: plan.homeGoalkeeper.playerId,
              },
              {
                team: nextAway,
                ids: plan.awayLineupIds,
                gkId: plan.awayGoalkeeper.playerId,
              },
            ].map(({ team, ids, gkId }) => {
              if (!team) return null;
              const loanMap = new Map(
                plan.plannedLoans.map((l) => [l.playerId, l])
              );
              return (
                <div
                  key={team.id}
                  className="flex flex-col gap-2.5 border-t-2 border-[var(--color-border-default)] pt-3"
                >
                  <TeamIndicator
                    name={team.name}
                    shortName={team.shortCode}
                    color={team.colorHex}
                    playerCount={ids.length}
                  />
                  <ul className="flex flex-wrap gap-1.5">
                    {ids.map((pid) => {
                      const p = playerMap.get(pid);
                      if (!p) return null;
                      const isGk = gkId === pid;
                      const loan = loanMap.get(pid);
                      const isLoan = Boolean(loan);
                      const fromTeam = loan?.fromTeamId
                        ? teamMap.get(loan.fromTeamId)
                        : null;
                      return (
                        <motion.li
                          key={pid}
                          layout={reducedMotion ? false : "position"}
                          layoutId={
                            reducedMotion ? undefined : `between-player-${pid}`
                          }
                          transition={
                            reducedMotion
                              ? { duration: 0 }
                              : { duration: 0.22, ease: GINGA_EASE.coverSettle }
                          }
                          className={`inline-flex items-center gap-1 rounded-[var(--radius-sm)] border px-2.5 py-1 text-xs ${
                            isLoan
                              ? "border-[var(--color-accent-border)] bg-[var(--color-accent-soft)] text-[var(--color-text-primary)]"
                              : "border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] text-[var(--color-text-primary)]"
                          }`}
                        >
                          <span>{p.name}</span>
                          {isGk && (
                            <span className="font-mono text-[10px] text-[var(--color-error)]">
                              GOL
                            </span>
                          )}
                          {isLoan && (
                            <span
                              title={
                                fromTeam
                                  ? `Emprestado de ${fromTeam.name}`
                                  : "Emprestado da fila"
                              }
                              className="font-mono text-[10px] text-[var(--color-accent)]"
                            >
                              {fromTeam ? `EMP·${fromTeam.shortCode}` : "EMP·FILA"}
                            </span>
                          )}
                        </motion.li>
                      );
                    })}
                  </ul>
                </div>
              );
            })}
          </div>
        </LayoutGroup>

        {/* Ação principal: 1 toque para iniciar próxima partida */}
        <div className="flex flex-col gap-2.5 pt-2 sm:flex-row sm:items-center">
          <Button
            variant="primary"
            size="lg"
            fullWidth
            disabled={plan.requiresTieBreak}
            leftIcon={<Play className="h-5 w-5" />}
            onClick={onStartNextMatch}
          >
            Iniciar próxima partida
          </Button>
          <Button
            variant="ghost"
            size="md"
            className="sm:shrink-0"
            leftIcon={<Flag className="h-4 w-4" />}
            onClick={() => setConfirmEndSession(true)}
          >
            Encerrar pelada e ver resumo
          </Button>
        </div>
      </section>

      {/* BottomSheet: Substituir jogador emprestado */}
      <BottomSheet
        open={loanToEditPlayerId !== null}
        onClose={() => setLoanToEditPlayerId(null)}
        title="Escolher outro jogador para empréstimo"
      >
        <div className="flex flex-col gap-2">
          <p className="text-xs text-[var(--color-text-secondary)]">
            Candidatos disponíveis fora das equipes escaladas:
          </p>
          {loanReplacementCandidates.map((cand) => (
            <button
              key={cand.id}
              type="button"
              onClick={() => {
                if (loanToEditPlayerId) {
                  onChangeSession(
                    replacePlannedLoanPlayer(session, loanToEditPlayerId, cand.id)
                  );
                }
                setLoanToEditPlayerId(null);
              }}
              className="flex items-center justify-between min-h-[44px] rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-bg-canvas)] px-3.5 text-sm text-[var(--color-text-primary)] hover:border-[var(--color-primary)] cursor-pointer"
            >
              <span>{cand.name}</span>
              <span className="font-mono text-xs text-[var(--color-text-muted)] tabular-nums">
                {cand.stats.matchesPlayed} jogo(s)
              </span>
            </button>
          ))}
        </div>
      </BottomSheet>

      <Dialog
        open={confirmEndSession}
        onClose={() => setConfirmEndSession(false)}
        title="Encerrar esta pelada?"
        description="A sessão será salva no histórico deste dispositivo com o resumo completo de jogos, tempos e empréstimos."
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmEndSession(false)}>
              Voltar
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                setConfirmEndSession(false);
                onFinishSession();
              }}
            >
              Encerrar pelada
            </Button>
          </>
        }
      >
        <p className="text-xs text-[var(--color-text-secondary)]">
          Você poderá consultar o histórico e reutilizar a mesma lista de jogadores na próxima
          pelada.
        </p>
      </Dialog>
    </div>
  );
}
