"use client";

import * as React from "react";
import {
  AlertTriangle,
  Flag,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Users,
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
  Badge,
  Button,
  Dialog,
  formatMatchClock,
  IconButton,
  NumberDisplay,
  Surface,
} from "@/design-system";

export interface LiveMatchViewProps {
  session: PeladaSession;
  onChangeSession: (next: PeladaSession) => void;
  /** Mutação funcional sobre o estado mais recente (evita perda em cliques rápidos) */
  onMutateSession?: (updater: (current: PeladaSession) => PeladaSession) => void;
  onFinishMatch: (tieBreakStayingTeamId?: string | null) => void;
  onExitFocusToHub: () => void;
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
    applyMutation((current) => recordGoal(current, teamId, now));
    setScoreFeedback(`Gol registrado para ${teamName}.`);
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

  return (
    <div className="mx-auto flex w-full max-w-[var(--container-md)] flex-col gap-4 px-4 pt-3 pb-8 sm:px-6 sm:pt-5">
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {scoreFeedback}
      </div>

      {/* Barra compacta de modo foco à beira do campo (altura estável: nunca desloca o placar) */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Badge tone={isRunning ? "success" : "warning"} dot>
            JOGO #{match.index} · {isRunning ? "AO VIVO" : "PAUSADO"}
          </Badge>
          {session.durationLimitMin && (
            <span className="font-mono text-xs text-[var(--color-text-muted)]">
              Meta {session.durationLimitMin} min
            </span>
          )}
        </div>
        <Button variant="ghost" size="sm" onClick={onExitFocusToHub}>
          Painel
        </Button>
      </div>

      {/* Placar principal de alto contraste — posição fixa sob o polegar durante toda a partida */}
      <Surface elevation="surface" padding="lg" className="flex flex-col items-center gap-5">
        {/* Cronômetro central grande */}
        <div className="flex flex-col items-center gap-1">
          <span className="font-mono text-4xl sm:text-5xl font-bold tabular-nums tracking-tight text-[var(--color-text-primary)]">
            {formatMatchClock(elapsedSeconds)}
          </span>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant={isRunning ? "secondary" : "primary"}
              leftIcon={
                isRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />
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
              size="sm"
              variant="ghost"
              disabled={!hasRecordedGoal}
              leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
              onClick={handleUndoGoal}
            >
              Desfazer gol
            </Button>
          </div>
        </div>

        {/* Placar simétrico gigante */}
        <div className="grid w-full grid-cols-[1fr_auto_1fr] items-center gap-3">
          <div className="flex flex-col items-center gap-1 text-center min-w-0">
            <span
              className="h-3.5 w-10 rounded-full border border-white/25"
              style={{ backgroundColor: homeTeam?.colorHex ?? "#2F6BFF" }}
            />
            <span className="font-mono text-[11px] uppercase text-[var(--color-text-muted)]">
              {homeTeam?.shortCode ?? "T1"}
            </span>
            <span className="truncate max-w-full text-sm sm:text-base font-semibold text-[var(--color-text-primary)]">
              {homeTeam?.name ?? "Time 1"}
            </span>
          </div>

          <div
            data-testid="live-scoreboard"
            className="flex items-center gap-3 rounded-[var(--radius-lg)] bg-[var(--color-bg-canvas)] border border-[var(--color-border-default)] px-4 py-2.5"
          >
            <NumberDisplay value={match.homeScore} size="xl" />
            <span className="font-mono text-2xl text-[var(--color-text-muted)]">:</span>
            <NumberDisplay value={match.awayScore} size="xl" />
          </div>

          <div className="flex flex-col items-center gap-1 text-center min-w-0">
            <span
              className="h-3.5 w-10 rounded-full border border-white/25"
              style={{ backgroundColor: awayTeam?.colorHex ?? "#E2E8F0" }}
            />
            <span className="font-mono text-[11px] uppercase text-[var(--color-text-muted)]">
              {awayTeam?.shortCode ?? "T2"}
            </span>
            <span className="truncate max-w-full text-sm sm:text-base font-semibold text-[var(--color-text-primary)]">
              {awayTeam?.name ?? "Time 2"}
            </span>
          </div>
        </div>

        {/* Botões gigantes de 1 toque para adicionar gol (zona estável do polegar, >= 60px) */}
        <div className="grid w-full grid-cols-2 gap-3">
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={(ev) =>
                handleQuickGoal(match.homeTeamId, homeTeam?.name ?? "Time 1", ev)
              }
              aria-label={`Gol para ${homeTeam?.name ?? "Time 1"}`}
              className="flex min-h-[60px] w-full touch-manipulation select-none items-center justify-center gap-2 rounded-[var(--radius-lg)] bg-[var(--color-primary)] text-base font-bold text-white shadow-[0_8px_22px_rgba(47,107,255,0.32)] hover:bg-[var(--color-primary-hover)] active:scale-[0.98] transition-[background-color,transform] duration-[var(--duration-instant)] cursor-pointer"
            >
              <Plus className="h-5 w-5" aria-hidden="true" />
              <span>Gol {homeTeam?.shortCode}</span>
            </button>
            <div className="flex justify-center">
              <IconButton
                size="sm"
                variant="ghost"
                label={`Corrigir -1 gol de ${homeTeam?.name}`}
                icon={<Minus className="h-3.5 w-3.5" />}
                disabled={match.homeScore <= 0}
                onClick={() =>
                  applyMutation((current) =>
                    correctScore(current, match.homeTeamId, -1, Date.now())
                  )
                }
              />
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={(ev) =>
                handleQuickGoal(match.awayTeamId, awayTeam?.name ?? "Time 2", ev)
              }
              aria-label={`Gol para ${awayTeam?.name ?? "Time 2"}`}
              className="flex min-h-[60px] w-full touch-manipulation select-none items-center justify-center gap-2 rounded-[var(--radius-lg)] bg-[var(--color-bg-surface-elevated)] border border-[var(--color-border-strong)] text-base font-bold text-[var(--color-text-primary)] hover:bg-[var(--color-bg-surface-hover)] active:scale-[0.98] transition-[background-color,transform] duration-[var(--duration-instant)] cursor-pointer"
            >
              <Plus className="h-5 w-5" aria-hidden="true" />
              <span>Gol {awayTeam?.shortCode}</span>
            </button>
            <div className="flex justify-center">
              <IconButton
                size="sm"
                variant="ghost"
                label={`Corrigir -1 gol de ${awayTeam?.name}`}
                icon={<Minus className="h-3.5 w-3.5" />}
                disabled={match.awayScore <= 0}
                onClick={() =>
                  applyMutation((current) =>
                    correctScore(current, match.awayTeamId, -1, Date.now())
                  )
                }
              />
            </div>
          </div>
        </div>
      </Surface>

      {/* Sinalização de limite atingido posicionada ABAIXO do placar para nunca mover os botões de gol sob o polegar */}
      {(limits.timeLimitReached || limits.goalLimitReached) && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--color-warning-border)] bg-[var(--color-warning-soft)] px-3.5 py-2.5 text-xs text-[#FDE68A]"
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

      {/* Empréstimos ativos e próxima equipe aguardando */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Surface elevation="base" padding="sm" className="flex flex-col gap-1.5">
          <span className="font-mono text-[10px] uppercase tracking-[var(--tracking-wide)] text-[var(--color-text-muted)]">
            Goleiros & Empréstimos ativos
          </span>
          <p className="text-xs text-[var(--color-text-secondary)]">
            Gol {homeTeam?.shortCode}:{" "}
            <strong className="text-[var(--color-text-primary)]">
              {playerMap.get(match.homeGoalkeeper.playerId ?? "")?.name ?? "Não definido"}
            </strong>
            {" · "}Gol {awayTeam?.shortCode}:{" "}
            <strong className="text-[var(--color-text-primary)]">
              {playerMap.get(match.awayGoalkeeper.playerId ?? "")?.name ?? "Não definido"}
            </strong>
          </p>
          {match.loans.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {match.loans.map((loan) => (
                <Badge key={loan.id} tone="accent">
                  Emprestado: {playerMap.get(loan.playerId)?.name} →{" "}
                  {teamMap.get(loan.toTeamId)?.shortCode}
                </Badge>
              ))}
            </div>
          )}
        </Surface>

        <Surface elevation="base" padding="sm" className="flex flex-col gap-1">
          <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[var(--tracking-wide)] text-[var(--color-text-muted)]">
            <Users className="h-3 w-3" aria-hidden="true" />
            <span>Aguardando próximo jogo</span>
          </span>
          {nextWaitingTeam ? (
            <p className="text-xs text-[var(--color-text-primary)]">
              <strong>{nextWaitingTeam.name}</strong> ({nextWaitingTeam.playerIds.length} jogadores)
            </p>
          ) : session.waitingQueueIds.length > 0 ? (
            <p className="text-xs text-[var(--color-text-primary)]">
              {session.waitingQueueIds
                .map((id) => playerMap.get(id)?.name)
                .filter(Boolean)
                .join(", ")}
            </p>
          ) : (
            <p className="text-xs text-[var(--color-text-secondary)]">
              Sem fila de espera nesta partida.
            </p>
          )}
        </Surface>
      </div>

      {/* Encerramento com confirmação explícita */}
      <Button
        variant="danger"
        size="lg"
        fullWidth
        leftIcon={<Flag className="h-4 w-4" />}
        onClick={() => setFinishDialogOpen(true)}
      >
        Encerrar partida
      </Button>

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
