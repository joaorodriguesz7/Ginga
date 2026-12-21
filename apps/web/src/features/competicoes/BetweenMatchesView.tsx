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
  Surface,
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
    <div className="mx-auto flex w-full max-w-[var(--container-md)] flex-col gap-5 px-4 pt-4 pb-10 sm:px-6 sm:pt-6">
      {/* Resultado compacto do jogo recém-encerrado */}
      <Surface elevation="base" padding="md" className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <CheckCircle2 className="h-5 w-5 text-[var(--color-success)] shrink-0" aria-hidden="true" />
          <div>
            <span className="font-mono text-[11px] text-[var(--color-text-muted)]">
              JOGO #{lastMatch.index} ENCERRADO · {formatMatchClock(Math.floor(lastMatch.durationMs / 1000))}
            </span>
            <p className="text-base font-bold text-[var(--color-text-primary)] tabular-nums">
              {lastHome?.name} {lastMatch.homeScore} × {lastMatch.awayScore} {lastAway?.name}
            </p>
          </div>
        </div>
        <Badge tone="neutral">{session.completedMatches.length} jogo(s) na pelada</Badge>
      </Surface>

      {/* Caso empate ainda sem desempate */}
      {plan.requiresTieBreak && (
        <Surface elevation="elevated" padding="md" className="flex flex-col gap-3 border-[var(--color-warning-border)]">
          <p className="text-sm font-semibold text-[#FDE68A]">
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
        </Surface>
      )}

      {/* Resumo compacto da próxima escalação automática */}
      <Surface elevation="surface" padding="md" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="font-mono text-[11px] uppercase tracking-[var(--tracking-widest)] text-[var(--color-primary-text)]">
              Próxima partida pronta
            </span>
            <h1 className="mt-0.5 font-display text-2xl font-bold text-[var(--color-text-primary)]">
              {nextHome?.name} × {nextAway?.name}
            </h1>
          </div>
          <Badge tone="primary" dot>
            JOGO #{session.completedMatches.length + 1}
          </Badge>
        </div>

        {/* Lista de resumo humano (quem fica, quem entra, substituições, empréstimos) */}
        <ul className="flex flex-col gap-1.5 rounded-[var(--radius-md)] bg-[var(--color-bg-canvas)] border border-[var(--color-border-subtle)] p-3.5 text-sm text-[var(--color-text-primary)]">
          {plan.summaryLines.map((line, i) => (
            <li key={i} className="flex items-start gap-2">
              <ArrowRight className="h-4 w-4 text-[var(--color-accent)] shrink-0 mt-0.5" aria-hidden="true" />
              <span>{line}</span>
            </li>
          ))}
        </ul>

        {/* Empréstimos planejados com opção de troca manual em 1 toque */}
        {plan.plannedLoans.length > 0 && (
          <div className="flex flex-col gap-2">
            <span className="font-mono text-[11px] uppercase tracking-[var(--tracking-wide)] text-[var(--color-text-muted)]">
              Empréstimos sugeridos (editáveis)
            </span>
            {plan.plannedLoans.map((loan) => {
              const p = playerMap.get(loan.playerId);
              const toTeam = teamMap.get(loan.toTeamId);
              const fromTeam = loan.fromTeamId ? teamMap.get(loan.fromTeamId) : null;
              return (
                <div
                  key={loan.playerId}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-accent-border)] bg-[var(--color-accent-soft)] px-3 py-2"
                >
                  <div className="text-xs text-[var(--color-text-primary)]">
                    <strong>{p?.name}</strong>{" "}
                    <span className="text-[var(--color-text-secondary)]">
                      ({fromTeam ? `origem: ${fromTeam.shortCode}` : "fila"} → completa{" "}
                      {toTeam?.name}
                      {loan.role === "goalkeeper" ? " no gol" : ""})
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
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
                  className="rounded-[var(--radius-md)] bg-[var(--color-bg-canvas)] border border-[var(--color-border-subtle)] p-3"
                >
                  <TeamIndicator
                    name={team.name}
                    shortName={team.shortCode}
                    color={team.colorHex}
                    playerCount={ids.length}
                  />
                  <ul className="mt-2.5 flex flex-wrap gap-1.5">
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
                          className={`inline-flex items-center gap-1 rounded-[var(--radius-sm)] border px-2 py-1 text-xs ${
                            isLoan
                              ? "border-[var(--color-accent-border)] bg-[var(--color-accent-soft)] text-[var(--color-text-primary)]"
                              : "border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] text-[var(--color-text-primary)]"
                          }`}
                        >
                          <span>{p.name}</span>
                          {isGk && (
                            <span className="font-mono text-[10px] text-[#FCA5A5]">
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
                              className="font-mono text-[10px] text-[#67E8F9]"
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
      </Surface>

      <Button
        variant="ghost"
        size="md"
        fullWidth
        leftIcon={<Flag className="h-4 w-4" />}
        onClick={() => setConfirmEndSession(true)}
      >
        Encerrar pelada e ver resumo
      </Button>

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
