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
    <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-6 px-4 pt-4 pb-10 sm:px-6 lg:px-12 lg:pt-6">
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

      <header className="flex flex-col gap-3 border-b-2 border-[var(--color-text-primary)] pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="ginga-section-label block">
            01 / Competições · Resumo da sessão · {session.format}
          </span>
          <h1 className="ginga-task-title mt-1">{session.name}</h1>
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

      {/* Números essenciais em grade editorial com filetes finos */}
      <div className="grid grid-cols-2 gap-4 border-b border-[var(--color-border-subtle)] pb-6 sm:grid-cols-4">
        <div className="border-l-2 border-[var(--color-primary)] pl-3">
          <NumberDisplay
            value={summary.totalMatches}
            label="PARTIDAS"
            size="lg"
            valueClassName="ginga-condensed !text-4xl !font-bold"
          />
        </div>
        <div className="border-l border-[var(--color-border-subtle)] pl-3">
          <NumberDisplay
            value={formatMatchClock(Math.floor(summary.totalDurationMs / 1000))}
            label="TEMPO EM JOGO"
            size="lg"
            valueClassName="ginga-condensed !text-4xl !font-bold"
          />
        </div>
        <div className="border-l border-[var(--color-border-subtle)] pl-3">
          <NumberDisplay
            value={summary.participantsCount}
            label="ATLETAS"
            size="lg"
            valueClassName="ginga-condensed !text-4xl !font-bold"
          />
        </div>
        <div className="border-l border-[var(--color-border-subtle)] pl-3">
          <NumberDisplay
            value={summary.totalLoans}
            label="EMPRÉSTIMOS"
            size="lg"
            valueClassName="ginga-condensed !text-4xl !font-bold"
          />
        </div>
      </div>

      {/* Desempenho das equipes */}
      {summary.teamStandings.length > 0 && (
        <section className="flex flex-col gap-3 border-b border-[var(--color-border-subtle)] pb-6">
          <div className="flex items-center gap-2">
            <Trophy className="h-4 w-4 text-[var(--color-primary-text)]" aria-hidden="true" />
            <h2 className="font-mono text-xs font-semibold uppercase tracking-[0.09em] text-[var(--color-text-secondary)]">
              Equipes na sessão
            </h2>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {summary.teamStandings.map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between border-t border-[var(--color-border-default)] bg-[var(--color-bg-surface)] px-3.5 py-3"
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
        </section>
      )}

      {/* Resultados das partidas */}
      <section className="flex flex-col gap-3 border-b border-[var(--color-border-subtle)] pb-6">
        <h2 className="font-mono text-xs font-semibold uppercase tracking-[0.09em] text-[var(--color-text-secondary)]">
          Resultados ({session.completedMatches.length})
        </h2>
        {session.completedMatches.length === 0 ? (
          <p className="text-xs text-[var(--color-text-secondary)]">
            Nenhuma partida foi concluída nesta sessão.
          </p>
        ) : (
          <ul className="divide-y divide-[var(--color-border-subtle)] border-y border-[var(--color-border-subtle)]">
            {session.completedMatches.map((m) => (
              <li
                key={m.id}
                className="flex flex-wrap items-center justify-between gap-2 px-1 py-3 text-sm"
              >
                <span className="font-mono text-xs text-[var(--color-text-muted)]">
                  #{String(m.index).padStart(2, "0")}
                </span>
                <span className="font-medium text-[var(--color-text-primary)] tabular-nums">
                  {teamMap.get(m.homeTeamId)?.name}{" "}
                  <strong className="ginga-condensed text-lg">
                    {m.homeScore}
                  </strong>{" "}
                  ×{" "}
                  <strong className="ginga-condensed text-lg">
                    {m.awayScore}
                  </strong>{" "}
                  {teamMap.get(m.awayTeamId)?.name}
                </span>
                <span className="font-mono text-xs text-[var(--color-text-muted)] tabular-nums">
                  {formatMatchClock(Math.floor(m.durationMs / 1000))}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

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
