"use client";

import * as React from "react";
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Trash2,
  Trophy,
} from "lucide-react";
import type { PeladaSession } from "@ginga/contracts";
import { buildSessionSummary, getPlayerMap, getTeamMap } from "@ginga/domain";
import {
  Badge,
  Button,
  Dialog,
  formatMatchClock,
  NumberDisplay,
  Surface,
  TeamIndicator,
} from "@/design-system";

export interface SessionSummaryViewProps {
  session: PeladaSession;
  onBackToHub: () => void;
  onReusePlayersForNewSession: (session: PeladaSession) => void;
  onDeleteSession: (sessionId: string) => void;
}

export function SessionSummaryView({
  session,
  onBackToHub,
  onReusePlayersForNewSession,
  onDeleteSession,
}: SessionSummaryViewProps) {
  const [showIndividual, setShowIndividual] = React.useState(false);
  const [showLoans, setShowLoans] = React.useState(false);
  const [confirmDelete, setConfirmDelete] = React.useState(false);

  const summary = React.useMemo(() => buildSessionSummary(session), [session]);
  const teamMap = React.useMemo(() => getTeamMap(session.teams), [session.teams]);
  const playerMap = React.useMemo(() => getPlayerMap(session.players), [session.players]);

  return (
    <div className="mx-auto flex w-full max-w-[var(--container-lg)] flex-col gap-6 px-4 pt-4 pb-10 sm:px-6 sm:pt-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button
          variant="ghost"
          size="sm"
          leftIcon={<ArrowLeft className="h-4 w-4" />}
          onClick={onBackToHub}
        >
          Voltar para Competições
        </Button>
        <Badge tone="success" dot>
          PELADA CONCLUÍDA
        </Badge>
      </div>

      <header className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="font-mono text-[11px] uppercase tracking-[var(--tracking-widest)] text-[var(--color-primary-text)]">
            Resumo da sessão · {session.format}
          </span>
          <h1 className="mt-1 font-display text-3xl font-bold text-[var(--color-text-primary)]">
            {session.name}
          </h1>
        </div>
        <Button
          variant="primary"
          size="md"
          leftIcon={<RotateCcw className="h-4 w-4" />}
          onClick={() => onReusePlayersForNewSession(session)}
        >
          Nova pelada com este grupo
        </Button>
      </header>

      {/* Números essenciais da sessão */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Surface elevation="surface" padding="sm">
          <NumberDisplay value={summary.totalMatches} label="PARTIDAS" size="lg" />
        </Surface>
        <Surface elevation="surface" padding="sm">
          <NumberDisplay
            value={formatMatchClock(Math.floor(summary.totalDurationMs / 1000))}
            label="TEMPO EM JOGO"
            size="lg"
          />
        </Surface>
        <Surface elevation="surface" padding="sm">
          <NumberDisplay value={summary.participantsCount} label="ATLETAS" size="lg" />
        </Surface>
        <Surface elevation="surface" padding="sm">
          <NumberDisplay value={summary.totalLoans} label="EMPRÉSTIMOS" size="lg" />
        </Surface>
      </div>

      {/* Desempenho das equipes */}
      {summary.teamStandings.length > 0 && (
        <Surface elevation="surface" padding="md" className="flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <Trophy className="h-4 w-4 text-[var(--color-primary-text)]" aria-hidden="true" />
            <h2 className="text-base font-semibold text-[var(--color-text-primary)]">
              Equipes na sessão
            </h2>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {summary.teamStandings.map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between rounded-[var(--radius-md)] bg-[var(--color-bg-canvas)] border border-[var(--color-border-subtle)] p-3"
              >
                <TeamIndicator name={t.name} shortName={t.shortCode} color={t.colorHex} />
                <div className="text-right font-mono text-xs tabular-nums">
                  <span className="block font-semibold text-[var(--color-text-primary)]">
                    {t.wins}V · {t.draws}E · {t.losses}D
                  </span>
                  <span className="text-[var(--color-text-muted)]">
                    {t.goalsFor}:{t.goalsAgainst} gols
                  </span>
                </div>
              </div>
            ))}
          </div>
        </Surface>
      )}

      {/* Resultados das partidas */}
      <Surface elevation="surface" padding="md" className="flex flex-col gap-3">
        <h2 className="text-base font-semibold text-[var(--color-text-primary)]">
          Resultados ({session.completedMatches.length})
        </h2>
        {session.completedMatches.length === 0 ? (
          <p className="text-xs text-[var(--color-text-secondary)]">
            Nenhuma partida foi concluída nesta sessão.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {session.completedMatches.map((m) => (
              <li
                key={m.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-md)] bg-[var(--color-bg-canvas)] border border-[var(--color-border-subtle)] px-3.5 py-2.5 text-sm"
              >
                <span className="font-mono text-xs text-[var(--color-text-muted)]">
                  #{m.index}
                </span>
                <span className="font-medium text-[var(--color-text-primary)] tabular-nums">
                  {teamMap.get(m.homeTeamId)?.name} <strong>{m.homeScore}</strong> ×{" "}
                  <strong>{m.awayScore}</strong> {teamMap.get(m.awayTeamId)?.name}
                </span>
                <span className="font-mono text-xs text-[var(--color-text-muted)] tabular-nums">
                  {formatMatchClock(Math.floor(m.durationMs / 1000))}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Surface>

      {/* Detalhes expansíveis: Participação individual e empréstimos */}
      <div className="flex flex-col gap-3">
        <button
          type="button"
          onClick={() => setShowIndividual((v) => !v)}
          className="flex items-center justify-between min-h-[48px] rounded-[var(--radius-lg)] bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)] px-4 text-sm font-semibold text-[var(--color-text-primary)] cursor-pointer"
        >
          <span>Participação individual ({summary.playerParticipation.length} atletas)</span>
          {showIndividual ? (
            <ChevronUp className="h-4 w-4" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4" aria-hidden="true" />
          )}
        </button>

        {showIndividual && (
          <Surface elevation="base" padding="sm">
            <ul className="divide-y divide-[var(--color-border-subtle)]">
              {summary.playerParticipation.map((p) => (
                <li
                  key={p.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5 px-2 text-xs"
                >
                  <span className="font-medium text-sm text-[var(--color-text-primary)]">
                    {p.name}
                  </span>
                  <span className="font-mono text-[var(--color-text-secondary)] tabular-nums">
                    {p.stats.matchesPlayed} jogos ·{" "}
                    {formatMatchClock(Math.floor(p.stats.playTimeMs / 1000))} campo
                    {p.stats.goalkeeperTimeMs > 0
                      ? ` · ${formatMatchClock(Math.floor(p.stats.goalkeeperTimeMs / 1000))} gol`
                      : ""}
                    {p.stats.loansCount > 0 ? ` · ${p.stats.loansCount} emp.` : ""}
                  </span>
                </li>
              ))}
            </ul>
          </Surface>
        )}

        {session.loanHistory.length > 0 && (
          <>
            <button
              type="button"
              onClick={() => setShowLoans((v) => !v)}
              className="flex items-center justify-between min-h-[48px] rounded-[var(--radius-lg)] bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)] px-4 text-sm font-semibold text-[var(--color-text-primary)] cursor-pointer"
            >
              <span>Histórico de empréstimos ({session.loanHistory.length})</span>
              {showLoans ? (
                <ChevronUp className="h-4 w-4" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            {showLoans && (
              <Surface elevation="base" padding="sm">
                <ul className="flex flex-col gap-1.5 text-xs text-[var(--color-text-secondary)]">
                  {session.loanHistory.map((loan) => (
                    <li key={loan.id} className="px-2 py-1">
                      <strong className="text-[var(--color-text-primary)]">
                        {playerMap.get(loan.playerId)?.name ?? loan.playerId}
                      </strong>{" "}
                      completou {teamMap.get(loan.toTeamId)?.name ?? loan.toTeamId}
                      {loan.role === "goalkeeper" ? " como goleiro" : " na linha"}.
                    </li>
                  ))}
                </ul>
              </Surface>
            )}
          </>
        )}
      </div>

      <div className="flex justify-end pt-2">
        <Button
          variant="danger"
          size="sm"
          leftIcon={<Trash2 className="h-3.5 w-3.5" />}
          onClick={() => setConfirmDelete(true)}
        >
          Excluir sessão do histórico
        </Button>
      </div>

      <Dialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Excluir esta sessão?"
        description="Esta ação remove definitivamente a pelada salva neste dispositivo."
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmDelete(false)}>
              Cancelar
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                setConfirmDelete(false);
                onDeleteSession(session.id);
              }}
            >
              Excluir definitivamente
            </Button>
          </>
        }
      >
        <p className="text-xs text-[var(--color-text-secondary)]">
          Os dados permanecem somente neste navegador e não poderão ser recuperados após a
          exclusão.
        </p>
      </Dialog>
    </div>
  );
}
