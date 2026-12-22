"use client";

import * as React from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  ChevronDown,
  Flag,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
} from "lucide-react";
import type { PeladaSession } from "@ginga/contracts";
import {
  checkMatchLimits,
  computeElapsedMatchMs,
  correctScore,
  getPlayerMap,
  getTeamMap,
  pauseMatchTimer,
  recordGoal,
  resumeMatchTimer,
  undoLastGoal,
} from "@ginga/domain";
import {
  Button,
  Dialog,
  formatMatchClock,
  NumberDisplay,
} from "@/design-system";
import { TeamJerseyIcon } from "./TeamJerseyIcon";

export interface LiveMatchViewProps {
  session: PeladaSession;
  onChangeSession: (next: PeladaSession) => void;
  /** Mutação funcional sobre o estado mais recente (evita perda em cliques rápidos) */
  onMutateSession?: (updater: (current: PeladaSession) => PeladaSession) => void;
  onFinishMatch: (tieBreakStayingTeamId?: string | null) => void;
  onExitFocusToHub: () => void;
}

function getShortTeamLabel(name: string | undefined, fallback: string): string {
  if (!name) return fallback;
  const cleaned = name.replace(/^Time\s+/i, "").trim();
  return cleaned || name;
}

export function LiveMatchView({
  session,
  onChangeSession,
  onMutateSession,
  onFinishMatch,
  onExitFocusToHub,
}: LiveMatchViewProps) {
  const match = session.activeMatch!;
  const teamMap = React.useMemo(() => getTeamMap(session.teams), [session.teams]);
  const playerMap = React.useMemo(() => getPlayerMap(session.players), [session.players]);
  const homeTeam = teamMap.get(match.homeTeamId);
  const awayTeam = teamMap.get(match.awayTeamId);

  // Relógio baseado em timestamps — recalcula automaticamente ao voltar à aba ou recarregar
  const [nowMs, setNowMs] = React.useState(() => Date.now());
  const [finishDialogOpen, setFinishDialogOpen] = React.useState(false);
  const [mobileDetailsOpen, setMobileDetailsOpen] = React.useState(false);
  const [scoreFeedback, setScoreFeedback] = React.useState("");
  const lastNativeEventRef = React.useRef<Event | null>(null);

  const applyMutation = React.useCallback(
    (updater: (current: PeladaSession) => PeladaSession) => {
      if (onMutateSession) {
        onMutateSession(updater);
      } else {
        onChangeSession(updater(session));
      }
    },
    [onMutateSession, onChangeSession, session]
  );

  React.useEffect(() => {
    const syncNow = () => setNowMs(Date.now());
    syncNow();
    const id = window.setInterval(syncNow, 250);
    document.addEventListener("visibilitychange", syncNow);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", syncNow);
    };
  }, []);

  const elapsedMs = computeElapsedMatchMs(match.timer, nowMs);
  const elapsedSeconds = Math.floor(elapsedMs / 1000);
  const limits = checkMatchLimits(session, nowMs);
  const isRunning = match.timer.status === "running";
  const isDraw = match.homeScore === match.awayScore;
  const hasRecordedGoal = match.events.some(
    (ev) => ev.type === "goal" || ev.type === "score_correction"
  );

  // Salva imediatamente cada clique intencional, ignorando apenas disparo duplicado do mesmo evento DOM
  const handleQuickGoal = (
    teamId: string,
    teamName: string,
    ev: React.MouseEvent<HTMLButtonElement>
  ) => {
    if (ev.nativeEvent === lastNativeEventRef.current) return;
    lastNativeEventRef.current = ev.nativeEvent;
    const now = Date.now();
    const nextHome =
      teamId === match.homeTeamId ? match.homeScore + 1 : match.homeScore;
    const nextAway =
      teamId === match.awayTeamId ? match.awayScore + 1 : match.awayScore;
    applyMutation((current) => recordGoal(current, teamId, now));
    setScoreFeedback(
      `Gol registrado para ${teamName}. Placar: ${nextHome} a ${nextAway}.`
    );
  };

  const handleCorrectGoal = (teamId: string, teamName: string) => {
    const now = Date.now();
    applyMutation((current) => correctScore(current, teamId, -1, now));
    setScoreFeedback(`Um gol corrigido para ${teamName}.`);
  };

  const handleUndoGoal = () => {
    const now = Date.now();
    applyMutation((current) => undoLastGoal(current, now));
    setScoreFeedback("Último gol desfeito.");
  };

  const nextWaitingTeamId = session.teamQueueIds.find(
    (id) => id !== match.homeTeamId && id !== match.awayTeamId
  );
  const nextWaitingTeam = nextWaitingTeamId ? teamMap.get(nextWaitingTeamId) : null;

  const homeLabel = getShortTeamLabel(homeTeam?.name, homeTeam?.shortCode ?? "T1");
  const awayLabel = getShortTeamLabel(awayTeam?.name, awayTeam?.shortCode ?? "T2");
  const homeGkName =
    playerMap.get(match.homeGoalkeeper.playerId ?? "")?.name ?? "Não definido";
  const awayGkName =
    playerMap.get(match.awayGoalkeeper.playerId ?? "")?.name ?? "Não definido";
  const matchNumberPadded = String(match.index).padStart(2, "0");

  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-col px-4 pt-2 pb-4 sm:px-6 lg:px-12 lg:pt-6 lg:pb-10">
      {/* Anúncio acessível somente para mudanças de placar (nunca narra cada segundo do relógio) */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {scoreFeedback}
      </div>

      {/* Cabeçalho editorial único (compacto no celular, monumental no desktop) */}
      <header className="flex flex-col gap-1 border-b border-[var(--color-border-default)] pb-2.5 lg:flex-row lg:items-end lg:justify-between lg:gap-6 lg:border-b-2 lg:border-[var(--color-text-primary)] lg:pb-4">
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2 lg:block">
            <span className="ginga-section-label hidden lg:block">
              01 / Competições
            </span>
            <span className="inline-flex lg:hidden items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.07em] text-[var(--color-text-secondary)]">
              <span
                aria-hidden="true"
                className={`h-2 w-2 rounded-full ${
                  isRunning ? "bg-[var(--color-success)]" : "bg-[var(--color-warning)]"
                }`}
              />
              <span>
                JOGO {matchNumberPadded} · {isRunning ? "AO VIVO" : "PAUSADO"}
              </span>
            </span>
            <button
              type="button"
              onClick={onExitFocusToHub}
              className="lg:hidden min-h-[36px] px-1 text-xs font-semibold text-[var(--color-primary-text)] hover:underline cursor-pointer"
            >
              Painel
            </button>
          </div>

          <div className="mt-0.5 lg:mt-1 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 lg:justify-start">
            <h1 className="truncate ginga-condensed text-[1.85rem] sm:text-[2.25rem] lg:text-[clamp(2.4rem,3.6vw,3.5rem)] font-bold uppercase leading-[0.94] tracking-[-0.025em] text-[var(--color-text-primary)]">
              {session.name}
            </h1>
            <span
              className="hidden lg:inline text-[clamp(1.6rem,2.3vw,2.3rem)] leading-none text-[var(--color-primary-text)]"
              style={{
                fontFamily: "var(--font-cover-editorial)",
                fontStyle: "italic",
                letterSpacing: "-0.04em",
              }}
            >
              Jogo {matchNumberPadded}
            </span>
            {session.durationLimitMin && (
              <span className="lg:hidden shrink-0 font-mono text-[11px] text-[var(--color-text-muted)]">
                Meta {session.durationLimitMin} min
              </span>
            )}
          </div>
        </div>

        <Button
          variant="secondary"
          size="md"
          onClick={onExitFocusToHub}
          className="hidden lg:inline-flex shrink-0 bg-transparent"
        >
          Voltar ao painel
        </Button>
      </header>

      {/* Composição principal: 2/3 confronto + 1/3 fila/goleiros/empréstimos no desktop */}
      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Coluna principal (2/3 no desktop, tela inteira no celular) */}
        <section
          aria-label="Placar da partida"
          className="flex flex-col lg:col-span-8 lg:border-r lg:border-[var(--color-border-subtle)] lg:pr-10 lg:pt-5"
        >
          {/* Faixa de status + cronômetro (única no DOM) */}
          <div className="flex flex-col items-center justify-center pt-2.5 pb-0.5 lg:flex-row lg:items-center lg:justify-between lg:gap-4 lg:border-b lg:border-[var(--color-border-subtle)] lg:pt-0 lg:pb-3.5">
            <div className="hidden lg:flex items-center gap-2.5 text-sm">
              <span
                aria-hidden="true"
                className={`h-2.5 w-2.5 rounded-full ${
                  isRunning ? "bg-[var(--color-success)]" : "bg-[var(--color-warning)]"
                }`}
              />
              <span className="font-mono text-xs font-bold uppercase tracking-[0.08em] text-[var(--color-text-primary)]">
                JOGO #{match.index} · {isRunning ? "AO VIVO" : "PAUSADO"}
              </span>
              {session.durationLimitMin && (
                <>
                  <span className="text-[var(--color-border-strong)]" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-sm text-[var(--color-text-secondary)]">
                    Meta de {session.durationLimitMin} min
                  </span>
                </>
              )}
            </div>
            <span className="font-mono text-[2rem] lg:text-2xl font-bold leading-none tabular-nums tracking-tight text-[var(--color-text-primary)]">
              {formatMatchClock(elapsedSeconds)}
            </span>
          </div>

          {/* Confronto e placar monumental */}
          <div className="flex flex-col items-center py-2.5 sm:py-4 lg:py-8">
            <div className="grid w-full grid-cols-[minmax(0,1fr)_28px_minmax(0,1fr)] items-center gap-2">
              <div className="flex items-center justify-center gap-2 min-w-0">
                <TeamJerseyIcon
                  colorHex={homeTeam?.colorHex ?? "#124CF0"}
                  size={20}
                  className="shrink-0"
                />
                <span className="truncate ginga-condensed text-[1.45rem] sm:text-[1.75rem] lg:text-[2.1rem] font-bold uppercase leading-none tracking-[-0.015em] text-[var(--color-text-primary)]">
                  {homeLabel}
                </span>
              </div>
              <span aria-hidden="true" />
              <div className="flex items-center justify-center gap-2 min-w-0">
                <TeamJerseyIcon
                  colorHex={awayTeam?.colorHex ?? "#E2E8F0"}
                  size={20}
                  className="shrink-0"
                />
                <span className="truncate ginga-condensed text-[1.45rem] sm:text-[1.75rem] lg:text-[2.1rem] font-bold uppercase leading-none tracking-[-0.015em] text-[var(--color-text-primary)]">
                  {awayLabel}
                </span>
              </div>
            </div>

            {/* Placar gigante estável (9 -> 10 -> 9 nunca desloca botões abaixo) */}
            <div
              data-testid="live-scoreboard"
              className="mt-1 lg:mt-2 grid w-full grid-cols-[minmax(0,1fr)_28px_minmax(0,1fr)] items-center gap-2"
            >
              <div className="flex justify-center">
                <NumberDisplay
                  value={match.homeScore}
                  size="xl"
                  valueClassName="ginga-condensed !text-[4.85rem] sm:!text-[6.25rem] lg:!text-[8.75rem] !font-bold !leading-[0.9] !tracking-[-0.03em] !text-[var(--color-primary-text)]"
                />
              </div>
              <span
                aria-hidden="true"
                className="flex flex-col items-center justify-center gap-2.5 lg:gap-4"
              >
                <span className="h-2 w-2 lg:h-2.5 lg:w-2.5 rounded-full bg-[var(--color-border-strong)]" />
                <span className="h-2 w-2 lg:h-2.5 lg:w-2.5 rounded-full bg-[var(--color-border-strong)]" />
              </span>
              <div className="flex justify-center">
                <NumberDisplay
                  value={match.awayScore}
                  size="xl"
                  valueClassName="ginga-condensed !text-[4.85rem] sm:!text-[6.25rem] lg:!text-[8.75rem] !font-bold !leading-[0.9] !tracking-[-0.03em] !text-[var(--color-text-primary)]"
                />
              </div>
            </div>
          </div>

          {/* Botões gigantes de 1 toque para gol + correção logo abaixo de cada equipe */}
          <div className="grid w-full grid-cols-2 gap-3 lg:gap-4 pt-1 lg:pt-3">
            <div className="flex flex-col items-center gap-1">
              <button
                type="button"
                onClick={(ev) =>
                  handleQuickGoal(match.homeTeamId, homeTeam?.name ?? "Time 1", ev)
                }
                aria-label={`Gol para ${homeTeam?.name ?? "Time 1"}`}
                className="flex min-h-[56px] lg:min-h-[66px] w-full touch-manipulation select-none items-center justify-center gap-2 rounded-[var(--radius-md)] bg-[var(--color-primary)] px-3 text-[15px] lg:text-lg font-bold text-[var(--color-primary-foreground)] hover:bg-[var(--color-primary-hover)] active:scale-[0.985] transition-[background-color,transform] duration-[var(--duration-instant)] cursor-pointer"
              >
                <Plus className="h-5 w-5 shrink-0 stroke-[2.4]" aria-hidden="true" />
                <span className="truncate">Gol {homeLabel}</span>
              </button>
              <button
                type="button"
                aria-label={`Corrigir -1 gol de ${homeTeam?.name ?? "Time 1"}`}
                disabled={match.homeScore <= 0}
                onClick={() =>
                  handleCorrectGoal(match.homeTeamId, homeTeam?.name ?? "Time 1")
                }
                className="inline-flex min-h-[38px] items-center justify-center gap-1 px-2.5 text-xs font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] disabled:opacity-40 disabled:pointer-events-none cursor-pointer transition-colors"
              >
                <Minus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">Corrigir um gol</span>
                <span className="sm:hidden">Corrigir</span>
              </button>
            </div>

            <div className="flex flex-col items-center gap-1">
              <button
                type="button"
                onClick={(ev) =>
                  handleQuickGoal(match.awayTeamId, awayTeam?.name ?? "Time 2", ev)
                }
                aria-label={`Gol para ${awayTeam?.name ?? "Time 2"}`}
                className="flex min-h-[56px] lg:min-h-[66px] w-full touch-manipulation select-none items-center justify-center gap-2 rounded-[var(--radius-md)] bg-[var(--color-text-primary)] px-3 text-[15px] lg:text-lg font-bold text-[var(--color-bg-canvas)] hover:opacity-90 active:scale-[0.985] transition-[opacity,transform] duration-[var(--duration-instant)] cursor-pointer"
              >
                <Plus className="h-5 w-5 shrink-0 stroke-[2.4]" aria-hidden="true" />
                <span className="truncate">Gol {awayLabel}</span>
              </button>
              <button
                type="button"
                aria-label={`Corrigir -1 gol de ${awayTeam?.name ?? "Time 2"}`}
                disabled={match.awayScore <= 0}
                onClick={() =>
                  handleCorrectGoal(match.awayTeamId, awayTeam?.name ?? "Time 2")
                }
                className="inline-flex min-h-[38px] items-center justify-center gap-1 px-2.5 text-xs font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] disabled:opacity-40 disabled:pointer-events-none cursor-pointer transition-colors"
              >
                <Minus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">Corrigir um gol</span>
                <span className="sm:hidden">Corrigir</span>
              </button>
            </div>
          </div>

          {/* Controles secundários: Pausa, Desfazer e Encerrar (único no DOM) */}
          <div className="mt-2 lg:mt-6 flex flex-col gap-2 border-t border-[var(--color-border-subtle)] pt-3 lg:flex-row lg:items-center lg:justify-between lg:pt-5">
            <div className="grid grid-cols-2 gap-2.5 lg:flex lg:items-center lg:gap-3">
              <Button
                size="md"
                variant={isRunning ? "secondary" : "primary"}
                className="w-full lg:w-auto"
                leftIcon={
                  isRunning ? (
                    <Pause className="h-4 w-4" />
                  ) : (
                    <Play className="h-4 w-4" />
                  )
                }
                onClick={() =>
                  applyMutation((current) =>
                    current.activeMatch?.timer.status === "running"
                      ? pauseMatchTimer(current, Date.now())
                      : resumeMatchTimer(current, Date.now())
                  )
                }
              >
                {isRunning ? "Pausar tempo" : "Retomar tempo"}
              </Button>
              <Button
                size="md"
                variant="secondary"
                className="w-full lg:w-auto bg-transparent"
                disabled={!hasRecordedGoal}
                leftIcon={<RotateCcw className="h-4 w-4" />}
                onClick={handleUndoGoal}
              >
                Desfazer gol
              </Button>
            </div>

            <button
              type="button"
              onClick={() => setFinishDialogOpen(true)}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[var(--radius-md)] px-3 text-xs lg:text-sm font-semibold text-[var(--color-error)] hover:bg-[var(--color-error-soft)] transition-colors cursor-pointer"
            >
              <Flag className="h-3.5 w-3.5 lg:h-4 lg:w-4" aria-hidden="true" />
              <span>Encerrar partida</span>
            </button>
          </div>

          {/* Sinalização de limite atingido abaixo dos controles (nunca desloca os botões de gol) */}
          {(limits.timeLimitReached || limits.goalLimitReached) && (
            <div
              role="status"
              className="mt-3 flex items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--color-warning-border)] bg-[var(--color-warning-soft)] px-3.5 py-2.5 text-xs text-[var(--color-warning)]"
            >
              <span className="inline-flex items-center gap-2 font-medium">
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                {limits.goalLimitReached
                  ? `Limite de ${session.goalLimit} gols atingido.`
                  : `Tempo previsto (${session.durationLimitMin} min) atingido.`}
              </span>
              <Button
                size="sm"
                variant="primary"
                onClick={() => setFinishDialogOpen(true)}
              >
                Encerrar
              </Button>
            </div>
          )}
        </section>

        {/* Coluna lateral editorial (1/3 sempre visível no desktop; linha expansível compacta no celular) */}
        <aside
          aria-label="Fila, goleiros e empréstimos"
          className="mt-2 border-t border-[var(--color-border-subtle)] pt-2 lg:mt-0 lg:col-span-4 lg:border-t-0 lg:pl-10 lg:pt-5"
        >
          {/* Barra compacta expansível no celular */}
          <div className="flex lg:hidden items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.07em] text-[var(--color-text-muted)] shrink-0">
                PRÓXIMA EQUIPE
              </span>
              <span className="text-[var(--color-border-strong)]" aria-hidden="true">
                ·
              </span>
              {nextWaitingTeam ? (
                <span className="truncate font-semibold text-[var(--color-text-primary)]">
                  {nextWaitingTeam.name} · {nextWaitingTeam.playerIds.length} jogadores
                </span>
              ) : session.waitingQueueIds.length > 0 ? (
                <span className="truncate font-semibold text-[var(--color-text-primary)]">
                  {session.waitingQueueIds.length} na fila
                </span>
              ) : (
                <span className="truncate text-[var(--color-text-secondary)]">
                  Sem fila
                </span>
              )}
            </div>
            <button
              type="button"
              aria-expanded={mobileDetailsOpen}
              onClick={() => setMobileDetailsOpen((v) => !v)}
              className="inline-flex min-h-[40px] shrink-0 items-center gap-1 text-xs font-semibold text-[var(--color-primary-text)] cursor-pointer"
            >
              <span>Goleiros e empréstimos</span>
              {mobileDetailsOpen ? (
                <ChevronDown
                  className="h-3.5 w-3.5 rotate-180 transition-transform"
                  aria-hidden="true"
                />
              ) : (
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
          </div>

          {/* Detalhes estruturados (únicos no DOM: sempre abertos em lg+, expansíveis no mobile) */}
          <div
            className={`${
              mobileDetailsOpen ? "flex" : "hidden"
            } lg:flex flex-col mt-2 lg:mt-0 rounded-[var(--radius-md)] lg:rounded-none border lg:border-0 border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] lg:bg-transparent p-3.5 lg:p-0`}
          >
            {/* Próxima equipe (visível no desktop; no mobile já consta na linha resumo) */}
            <div className="hidden lg:block border-b border-[var(--color-border-subtle)] pb-6">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.09em] text-[var(--color-text-muted)]">
                Próxima equipe
              </span>
              {nextWaitingTeam ? (
                <div className="mt-3 flex flex-col gap-1">
                  <div className="flex items-center gap-2.5">
                    <TeamJerseyIcon
                      colorHex={nextWaitingTeam.colorHex}
                      size={20}
                      className="shrink-0"
                    />
                    <span className="ginga-condensed text-[1.75rem] font-bold uppercase leading-none tracking-[-0.015em] text-[var(--color-text-primary)]">
                      {nextWaitingTeam.name}
                    </span>
                  </div>
                  <p className="text-sm text-[var(--color-text-secondary)]">
                    {nextWaitingTeam.playerIds.length} jogadores na fila
                  </p>
                </div>
              ) : session.waitingQueueIds.length > 0 ? (
                <div className="mt-3 flex flex-col gap-1">
                  <span className="ginga-condensed text-[1.5rem] font-bold uppercase leading-none text-[var(--color-text-primary)]">
                    Fila de rodízio ({session.waitingQueueIds.length})
                  </span>
                  <p className="text-sm text-[var(--color-text-secondary)]">
                    {session.waitingQueueIds
                      .map((id) => playerMap.get(id)?.name)
                      .filter(Boolean)
                      .join(", ")}
                  </p>
                </div>
              ) : (
                <p className="mt-2.5 text-sm text-[var(--color-text-secondary)]">
                  Sem fila de espera nesta partida.
                </p>
              )}
            </div>

            {/* Goleiros */}
            <div className="border-b border-[var(--color-border-subtle)] pb-3.5 lg:py-6">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.09em] text-[var(--color-text-muted)]">
                Goleiros
              </span>
              <dl className="mt-2.5 lg:mt-3 flex flex-col gap-2 text-xs lg:text-sm">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-[var(--color-text-secondary)]">
                    {homeTeam?.name ?? "Time 1"}
                  </dt>
                  <dd className="font-semibold text-[var(--color-text-primary)]">
                    {homeGkName}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-[var(--color-text-secondary)]">
                    {awayTeam?.name ?? "Time 2"}
                  </dt>
                  <dd className="font-semibold text-[var(--color-text-primary)]">
                    {awayGkName}
                  </dd>
                </div>
              </dl>
            </div>

            {/* Empréstimos */}
            <div className="pt-3.5 lg:pt-6">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.09em] text-[var(--color-text-muted)]">
                Empréstimos
              </span>
              {match.loans.length > 0 ? (
                <ul className="mt-2.5 lg:mt-3 flex flex-col gap-2 text-xs lg:text-sm">
                  {match.loans.map((loan) => {
                    const fromTeam = loan.fromTeamId
                      ? teamMap.get(loan.fromTeamId)
                      : null;
                    return (
                      <li
                        key={loan.id}
                        className="flex flex-col gap-0.5 border-l-2 border-[var(--color-primary-text)] pl-3"
                      >
                        <span className="font-semibold text-[var(--color-text-primary)]">
                          Emprestado: {playerMap.get(loan.playerId)?.name} →{" "}
                          {teamMap.get(loan.toTeamId)?.shortCode}
                        </span>
                        <span className="text-xs text-[var(--color-text-secondary)]">
                          Origem: {fromTeam ? fromTeam.name : "Fila de rodízio"} · volta ao
                          fim da partida
                        </span>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="mt-2 text-xs lg:text-sm text-[var(--color-text-secondary)]">
                  Sem empréstimos ativos nesta partida.
                </p>
              )}
            </div>
          </div>
        </aside>
      </div>

      {/* Confirmação explícita de encerramento */}
      <Dialog
        open={finishDialogOpen}
        onClose={() => setFinishDialogOpen(false)}
        title={`Encerrar Jogo #${match.index}?`}
        description={`Placar atual: ${homeTeam?.name} ${match.homeScore} × ${match.awayScore} ${awayTeam?.name} (${formatMatchClock(elapsedSeconds)}).`}
      >
        {isDraw && session.continuityMode === "winner_stays" ? (
          <div className="flex flex-col gap-3">
            <p className="text-xs text-[var(--color-text-secondary)]">
              A partida terminou empatada. Selecione em 1 toque qual equipe permanece em campo:
            </p>
            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="primary"
                size="md"
                onClick={() => {
                  setFinishDialogOpen(false);
                  onFinishMatch(match.homeTeamId);
                }}
              >
                Fica {homeTeam?.shortCode}
              </Button>
              <Button
                variant="secondary"
                size="md"
                onClick={() => {
                  setFinishDialogOpen(false);
                  onFinishMatch(match.awayTeamId);
                }}
              >
                Fica {awayTeam?.shortCode}
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-end gap-2">
            <Button variant="ghost" onClick={() => setFinishDialogOpen(false)}>
              Continuar jogando
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                setFinishDialogOpen(false);
                onFinishMatch(null);
              }}
            >
              Confirmar encerramento
            </Button>
          </div>
        )}
      </Dialog>
    </div>
  );
}
