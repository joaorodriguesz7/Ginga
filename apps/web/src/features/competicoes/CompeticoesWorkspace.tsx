"use client";

import * as React from "react";
import {
  ArrowRight,
  Clock,
  HardDrive,
  Play,
  Plus,
  RotateCcw,
} from "lucide-react";
import type { PeladaFormat, PeladaSession } from "@ginga/contracts";
import {
  addPlayerToSession,
  getTeamCapacity,
  getMinimumPlayersToStart,
  createPeladaSession,
  drawTeamsForSession,
  finishActiveMatch,
  finishPeladaSession,
  startNextMatch,
} from "@ginga/domain";
import {
  Badge,
  Button,
  SegmentedControl,
  Surface,
  useToast,
} from "@/design-system";
import {
  deletePeladaSession,
  extractReusablePlayers,
  loadPeladaSessions,
  savePeladaSession,
  subscribeCrossTabSync,
} from "@/lib/competicoes/sessionRepository";
import { BetweenMatchesView } from "./BetweenMatchesView";
import { LiveMatchView } from "./LiveMatchView";
import { MatchFormatPreview } from "./MatchFormatPreview";
import { PeladaSetupView } from "./PeladaSetupView";
import { SessionSummaryView } from "./SessionSummaryView";
import { TeamsLineupView } from "./TeamsLineupView";

type WorkspaceView = "hub" | "session";

export function CompeticoesWorkspace() {
  const { pushToast } = useToast();
  const [format, setFormat] = React.useState<PeladaFormat>("6+1");
  const [loaded, setLoaded] = React.useState(false);
  const [sessions, setSessions] = React.useState<PeladaSession[]>([]);
  const [storageMode, setStorageMode] = React.useState<
    "indexeddb" | "localstorage" | "memory"
  >("indexeddb");
  const [corruptedWarning, setCorruptedWarning] = React.useState(0);
  const [view, setView] = React.useState<WorkspaceView>("hub");
  const [activeSessionId, setActiveSessionId] = React.useState<string | null>(null);

  const sessionsRef = React.useRef<PeladaSession[]>([]);
  const activeSessionIdRef = React.useRef<string | null>(null);
  const saveChainRef = React.useRef<Promise<void>>(Promise.resolve());
  const inFlightSavesRef = React.useRef(0);
  const autoResumedRef = React.useRef(false);

  const selectSession = React.useCallback((id: string | null) => {
    activeSessionIdRef.current = id;
    setActiveSessionId(id);
  }, []);

  const refreshSessions = React.useCallback(async () => {
    const res = await loadPeladaSessions();
    const mergedSessions =
      inFlightSavesRef.current > 0
        ? res.sessions.map((loadedItem) => {
            const localItem = sessionsRef.current.find((s) => s.id === loadedItem.id);
            return localItem && localItem.revision > loadedItem.revision
              ? localItem
              : loadedItem;
          })
        : res.sessions;
    sessionsRef.current = mergedSessions;
    setSessions(mergedSessions);
    setStorageMode(res.storageMode);
    setCorruptedWarning(res.corruptedCount);
    setLoaded(true);

    // Retomada direta a partir do link "Retomar" da Home (`/competicoes?retomar=1`)
    if (!autoResumedRef.current && typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("retomar") === "1") {
        autoResumedRef.current = true;
        const ongoing = res.sessions.find((s) => s.status !== "finished");
        if (ongoing) {
          activeSessionIdRef.current = ongoing.id;
          setActiveSessionId(ongoing.id);
          setView("session");
        }
        try {
          window.history.replaceState(null, "", "/competicoes");
        } catch {
          // ignora se history indisponível
        }
      }
    }
  }, []);

  React.useEffect(() => {
    void refreshSessions();
    const unsub = subscribeCrossTabSync(() => {
      void refreshSessions();
    });
    return unsub;
  }, [refreshSessions]);

  const activeSession = React.useMemo(
    () => sessions.find((s) => s.id === activeSessionId) ?? null,
    [sessions, activeSessionId]
  );

  const reusablePlayers = React.useMemo(
    () => extractReusablePlayers(sessions),
    [sessions]
  );

  const persistSession = React.useCallback(
    async (next: PeladaSession) => {
      // Atualização otimista síncrona em ref + estado para nunca perder cliques rápidos
      sessionsRef.current = [
        next,
        ...sessionsRef.current.filter((s) => s.id !== next.id),
      ];
      setSessions(sessionsRef.current);

      // Fila sequencial de gravação evita conflitos artificiais de revisão em cliques rápidos
      inFlightSavesRef.current += 1;
      saveChainRef.current = saveChainRef.current.then(async () => {
        try {
          const res = await savePeladaSession(next);
          if (res.conflict && res.latestSession) {
            sessionsRef.current = [
              res.latestSession,
              ...sessionsRef.current.filter((s) => s.id !== res.latestSession!.id),
            ];
            setSessions(sessionsRef.current);
            pushToast({
              title: "Sessão atualizada em outra aba",
              description:
                "Recarregamos a versão mais recente para evitar perda de dados.",
              tone: "info",
            });
          } else if (!res.ok) {
            pushToast({
              title: "Armazenamento local indisponível",
              description:
                res.error ?? "Alterações mantidas temporariamente em memória.",
              tone: "error",
            });
          }
        } finally {
          inFlightSavesRef.current = Math.max(0, inFlightSavesRef.current - 1);
        }
      });

      await saveChainRef.current;
    },
    [pushToast]
  );

  const mutateActiveSession = React.useCallback(
    (updater: (current: PeladaSession) => PeladaSession) => {
      const currentId = activeSessionIdRef.current;
      if (!currentId) return;
      const current = sessionsRef.current.find((s) => s.id === currentId);
      if (!current) return;
      const next = updater(current);
      if (next === current) return;
      void persistSession(next);
    },
    [persistSession]
  );

  const handleCreatePelada = (seedFrom?: PeladaSession) => {
    let created = createPeladaSession({
      format: seedFrom?.format ?? format,
      continuityMode: seedFrom?.continuityMode ?? "winner_stays",
      durationLimitMin: seedFrom?.durationLimitMin ?? 10,
      goalLimit: seedFrom?.goalLimit ?? null,
    });
    if (seedFrom) {
      seedFrom.players.forEach((p, idx) => {
        created = addPlayerToSession(
          created,
          {
            name: p.name,
            isFixedGoalkeeper: p.isFixedGoalkeeper,
            canPlayGoalkeeper: p.canPlayGoalkeeper,
          },
          Date.now() + idx
        );
      });
    }
    selectSession(created.id);
    setView("session");
    void persistSession(created);
  };

  const handleDrawTeams = () => {
    if (!activeSession) return;
    const draw = drawTeamsForSession(activeSession);
    if (!draw.ok) {
      pushToast({
        title: "Jogadores insuficientes",
        description: draw.errorMessage ?? "Adicione mais participantes para sortear.",
        tone: "error",
      });
      return;
    }
    void persistSession(draw.session);
  };

  const handleStartMatch = () => {
    if (!activeSession) return;
    try {
      const next = startNextMatch(activeSession);
      void persistSession(next);
    } catch (err) {
      pushToast({
        title: "Não foi possível iniciar a partida",
        description: err instanceof Error ? err.message : "Verifique os jogadores disponíveis.",
        tone: "error",
      });
    }
  };

  const handleFinishMatch = (tieBreakStayingTeamId?: string | null) => {
    if (!activeSession) return;
    try {
      const next = finishActiveMatch(activeSession, {
        tieBreakStayingTeamId: tieBreakStayingTeamId ?? null,
      });
      void persistSession(next);
    } catch (err) {
      pushToast({
        title: "Partida já encerrada",
        description: err instanceof Error ? err.message : "Nenhuma ação duplicada aplicada.",
        tone: "info",
      });
    }
  };

  const handleFinishSession = () => {
    if (!activeSession) return;
    const next = finishPeladaSession(activeSession);
    void persistSession(next);
  };

  const handleDeleteSession = async (sessionId: string) => {
    await deletePeladaSession(sessionId);
    sessionsRef.current = sessionsRef.current.filter((s) => s.id !== sessionId);
    setSessions(sessionsRef.current);
    if (activeSessionIdRef.current === sessionId) {
      selectSession(null);
      setView("hub");
    }
    pushToast({ title: "Sessão removida deste dispositivo", tone: "info" });
  };

  // Visualização ativa da sessão conforme o estágio real do ciclo de vida
  if (loaded && view === "session" && activeSession) {
    if (activeSession.status === "setup") {
      return (
        <PeladaSetupView
          session={activeSession}
          reusablePlayers={reusablePlayers}
          onChangeSession={(next) => void persistSession(next)}
          onDrawTeams={handleDrawTeams}
          onBackToHub={() => setView("hub")}
        />
      );
    }
    if (activeSession.status === "ready") {
      return (
        <TeamsLineupView
          session={activeSession}
          onChangeSession={(next) => void persistSession(next)}
          onReshuffle={handleDrawTeams}
          onStartMatch={handleStartMatch}
          onBackToSetup={() =>
            void persistSession({
              ...activeSession,
              status: "setup",
              revision: activeSession.revision + 1,
            })
          }
        />
      );
    }
    if (activeSession.status === "live" && activeSession.activeMatch) {
      return (
        <LiveMatchView
          session={activeSession}
          onChangeSession={(next) => void persistSession(next)}
          onMutateSession={mutateActiveSession}
          onFinishMatch={handleFinishMatch}
          onExitFocusToHub={() => setView("hub")}
        />
      );
    }
    if (activeSession.status === "between_matches") {
      return (
        <BetweenMatchesView
          session={activeSession}
          onChangeSession={(next) => void persistSession(next)}
          onStartNextMatch={handleStartMatch}
          onFinishSession={handleFinishSession}
        />
      );
    }
    return (
      <SessionSummaryView
        session={activeSession}
        onBackToHub={() => setView("hub")}
        onReusePlayersForNewSession={(src) => handleCreatePelada(src)}
        onDeleteSession={(id) => void handleDeleteSession(id)}
      />
    );
  }

  // Tela Principal de Competições (Hub mobile-first)
  const ongoingSessions = sessions.filter((s) => s.status !== "finished");
  const completedSessions = sessions.filter((s) => s.status === "finished");

  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-7 px-4 pt-5 pb-10 sm:px-6 lg:px-12 lg:pt-8">
      <header className="ginga-pelada" data-active={ongoingSessions.length > 0}>
        <div className="ginga-pelada-copy">
          <span className="ginga-section-label">01 / Competições</span>
          <h1>Pelada <em>rápida</em></h1>
          <div className="ginga-format">
            <SegmentedControl<PeladaFormat>
              ariaLabel="Atletas de linha e goleiro por equipe"
              value={format}
              onChange={setFormat}
              options={[
                { value: "5+1", label: "5 + 1" },
                { value: "6+1", label: "6 + 1" },
              ]}
            />
            <p aria-live="polite" aria-atomic="true">
              {getTeamCapacity(format)} por time · mínimo de {getMinimumPlayersToStart(format)} jogadores
            </p>
          </div>
          <Button
            variant="primary"
            size="lg"
            leftIcon={<Plus className="h-5 w-5" />}
            onClick={() => handleCreatePelada()}
          >
            {sessions.length === 0 ? "Criar primeira pelada" : "Criar pelada"}
          </Button>
        </div>
        {ongoingSessions.length === 0 && <MatchFormatPreview format={format} />}
      </header>

      {corruptedWarning > 0 && (
        <div
          role="status"
          className="rounded-[var(--radius-md)] border border-[var(--color-warning-border)] bg-[var(--color-warning-soft)] px-4 py-2.5 text-xs text-[var(--color-warning)]"
        >
          {corruptedWarning} registro(s) local(is) inválido(s) foram ignorados com segurança sem
          alterar suas peladas válidas.
        </div>
      )}

      {/* Retomar pelada ativa */}
      {ongoingSessions.length > 0 && (
        <section aria-labelledby="ongoing-heading" className="flex flex-col gap-3">
          <h2
            id="ongoing-heading"
            className="font-mono text-xs uppercase tracking-[var(--tracking-widest)] text-[var(--color-primary-text)]"
          >
            Retomar pelada ativa
          </h2>
          <div className="grid grid-cols-1 gap-3">
            {ongoingSessions.map((s) => (
              <Surface
                key={s.id}
                elevation="elevated"
                padding="md"
                className="flex flex-wrap items-center justify-between gap-4 border-[var(--color-primary-border)]"
              >
                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-2">
                    <Badge tone={s.status === "live" ? "success" : "primary"} dot>
                      {s.status === "live"
                        ? "AO VIVO"
                        : s.status === "between_matches"
                          ? "ENTRE PARTIDAS"
                          : s.status === "ready"
                            ? "TIMES PRONTOS"
                            : "CADASTRO"}
                    </Badge>
                    <span className="font-mono text-xs text-[var(--color-text-muted)]">
                      {s.format}
                    </span>
                  </div>
                  <p className="text-lg font-bold text-[var(--color-text-primary)]">{s.name}</p>
                  <p className="text-xs text-[var(--color-text-secondary)]">
                    {s.players.filter((p) => p.available).length} atletas ·{" "}
                    {s.completedMatches.length} partida(s) concluída(s)
                  </p>
                </div>

                <Button
                  variant="primary"
                  size="lg"
                  leftIcon={<Play className="h-4 w-4" />}
                  onClick={() => {
                    selectSession(s.id);
                    setView("session");
                  }}
                >
                  Retomar pelada
                </Button>
              </Surface>
            ))}
          </div>
        </section>
      )}

      {/* Histórico de sessões anteriores */}
      {completedSessions.length > 0 && (
        <section aria-labelledby="history-heading" className="flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-[var(--color-text-muted)]" aria-hidden="true" />
            <h2
              id="history-heading"
              className="font-mono text-xs uppercase tracking-[var(--tracking-widest)] text-[var(--color-text-muted)]"
            >
              Sessões anteriores ({completedSessions.length})
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {completedSessions.map((s) => (
              <Surface
                key={s.id}
                elevation="surface"
                padding="md"
                className="flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs text-[var(--color-text-muted)]">
                      {s.format} ·{" "}
                      {new Intl.DateTimeFormat("pt-BR", {
                        day: "2-digit",
                        month: "short",
                      }).format(new Date(s.createdAtIso))}
                    </span>
                    <Badge tone="neutral">{s.completedMatches.length} jogo(s)</Badge>
                  </div>
                  <h3 className="mt-1 text-base font-semibold text-[var(--color-text-primary)]">
                    {s.name}
                  </h3>
                  <p className="mt-0.5 text-xs text-[var(--color-text-secondary)]">
                    {s.players.length} participantes · {s.loanHistory.length} empréstimo(s)
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
                    onClick={() => {
                      setActiveSessionId(s.id);
                      setView("session");
                    }}
                  >
                    Ver resumo
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                    onClick={() => handleCreatePelada(s)}
                  >
                    Repetir grupo
                  </Button>
                </div>
              </Surface>
            ))}
          </div>
        </section>
      )}

      {/* Transparência de armazenamento local */}
      <footer className="flex items-center gap-2 text-xs text-[var(--color-text-muted)] pt-2">
        <HardDrive className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>
          Dados salvos somente neste dispositivo (
          {storageMode === "indexeddb"
            ? "IndexedDB"
            : storageMode === "localstorage"
              ? "Armazenamento local"
              : "Memória da sessão"}
          ). Funciona sem conta e sem serviços pagos.
        </span>
      </footer>
    </div>
  );
}
