"use client";

import * as React from "react";
import { LayoutGroup, motion } from "motion/react";
import {
  ArrowLeftRight,
  Play,
  Shield,
  Shuffle,
  UserMinus,
  UserPlus,
} from "lucide-react";
import type { PeladaSession } from "@ginga/contracts";
import {
  addPlayerToSession,
  getPlayerMap,
  getTeamCapacity,
  resolveMatchGoalkeepers,
  setPlayerAvailability,
  setTeamManualGoalkeeper,
  swapTwoPlayers,
} from "@ginga/domain";
import {
  Badge,
  BottomSheet,
  Button,
  GINGA_EASE,
  Input,
  Surface,
  TeamIndicator,
  useToast,
} from "@/design-system";
import { useMotionPreference } from "@/lib/motionPreference";

export interface TeamsLineupViewProps {
  session: PeladaSession;
  onChangeSession: (next: PeladaSession) => void;
  onReshuffle: () => void;
  onStartMatch: () => void;
  onBackToSetup: () => void;
}

export function TeamsLineupView({
  session,
  onChangeSession,
  onReshuffle,
  onStartMatch,
  onBackToSetup,
}: TeamsLineupViewProps) {
  const { pushToast } = useToast();
  const { reducedMotion } = useMotionPreference();
  const [selectedPlayerId, setSelectedPlayerId] = React.useState<string | null>(null);
  const [manageSheetOpen, setManageSheetOpen] = React.useState(false);
  const [latePlayerName, setLatePlayerName] = React.useState("");
  const [drawRevealSeq, setDrawRevealSeq] = React.useState(0);

  const playerMap = React.useMemo(() => getPlayerMap(session.players), [session.players]);
  const cap = getTeamCapacity(session.format);

  const orderedTeams = React.useMemo(() => {
    const map = new Map(session.teams.map((t) => [t.id, t]));
    const list = session.teamQueueIds
      .map((id) => map.get(id))
      .filter((t): t is NonNullable<typeof t> => Boolean(t));
    for (const t of session.teams) {
      if (!list.some((x) => x.id === t.id)) list.push(t);
    }
    return list;
  }, [session.teams, session.teamQueueIds]);

  const homeTeam = orderedTeams[0];
  const awayTeam = orderedTeams[1];

  const matchGks = React.useMemo(() => {
    if (!homeTeam || !awayTeam) return null;
    return resolveMatchGoalkeepers({
      homeTeamId: homeTeam.id,
      awayTeamId: awayTeam.id,
      homeLineupIds: homeTeam.playerIds,
      awayLineupIds: awayTeam.playerIds,
      playerMap,
      homePreferredId: homeTeam.goalkeeperId,
      awayPreferredId: awayTeam.goalkeeperId,
    });
  }, [homeTeam, awayTeam, playerMap]);

  const handlePlayerTap = (playerId: string) => {
    if (!selectedPlayerId) {
      setSelectedPlayerId(playerId);
      return;
    }
    if (selectedPlayerId === playerId) {
      setSelectedPlayerId(null);
      return;
    }
    const nameA = playerMap.get(selectedPlayerId)?.name ?? "Jogador";
    const nameB = playerMap.get(playerId)?.name ?? "Jogador";
    onChangeSession(swapTwoPlayers(session, selectedPlayerId, playerId));
    setSelectedPlayerId(null);
    pushToast({
      title: "Troca realizada",
      description: `${nameA} ↔ ${nameB}`,
      tone: "success",
    });
  };

  const handleAddLatePlayer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!latePlayerName.trim()) return;
    onChangeSession(addPlayerToSession(session, { name: latePlayerName.trim() }));
    setLatePlayerName("");
    pushToast({ title: "Jogador adicionado à pelada", tone: "success" });
  };

  return (
    <div className="mx-auto flex w-full max-w-[var(--container-lg)] flex-col gap-5 px-4 pt-4 pb-10 sm:px-6 sm:pt-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="font-mono text-[11px] uppercase tracking-[var(--tracking-widest)] text-[var(--color-primary-text)]">
            {session.name} · {session.format} · {session.players.filter((p) => p.available).length} atletas
          </span>
          <h1 className="mt-0.5 font-display text-2xl sm:text-3xl font-bold text-[var(--color-text-primary)]">
            Equipes sorteadas
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {session.completedMatches.length === 0 && (
            <>
              <Button variant="ghost" size="sm" onClick={onBackToSetup}>
                Editar lista
              </Button>
              <Button
                variant="secondary"
                size="sm"
                leftIcon={<Shuffle className="h-3.5 w-3.5" />}
                onClick={() => {
                  setSelectedPlayerId(null);
                  setDrawRevealSeq((n) => n + 1);
                  onReshuffle();
                }}
              >
                Sortear novamente
              </Button>
            </>
          )}
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<UserPlus className="h-3.5 w-3.5" />}
            onClick={() => setManageSheetOpen(true)}
          >
            Entradas / saídas
          </Button>
        </div>
      </div>

      {/* Instrução clara para troca com 2 toques (mobile-first sem drag pequeno) */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] px-3.5 py-2.5 text-xs text-[var(--color-text-secondary)]">
        <span className="inline-flex items-center gap-2">
          <ArrowLeftRight className="h-3.5 w-3.5 text-[var(--color-primary-text)] shrink-0" aria-hidden="true" />
          {selectedPlayerId ? (
            <strong className="text-[var(--color-text-primary)]">
              Selecionado: {playerMap.get(selectedPlayerId)?.name}. Toque em outro jogador para
              trocar.
            </strong>
          ) : (
            <span>Toque em dois jogadores para trocá-los de equipe ou fila.</span>
          )}
        </span>
        {selectedPlayerId && (
          <button
            type="button"
            onClick={() => setSelectedPlayerId(null)}
            className="font-mono text-[11px] text-[var(--color-primary-text)] underline cursor-pointer"
          >
            Cancelar
          </button>
        )}
      </div>

      {/* Times em campo (indices 0 e 1) e próxima equipe — deslocamento curto por ID estável */}
      <LayoutGroup id="competicoes-teams-lineup">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {orderedTeams.map((team, idx) => {
          const isPlayingNow = idx < 2;
          const gkAssignment =
            idx === 0
              ? matchGks?.homeGoalkeeper
              : idx === 1
                ? matchGks?.awayGoalkeeper
                : null;
          const activeGkId = gkAssignment?.playerId ?? team.goalkeeperId;

          return (
            <Surface
              key={team.id}
              elevation={isPlayingNow ? "surface" : "base"}
              padding="md"
              className="flex flex-col gap-3"
            >
              <div className="flex items-center justify-between gap-2">
                <TeamIndicator
                  name={team.name}
                  shortName={team.shortCode}
                  color={team.colorHex}
                  playerCount={team.playerIds.length}
                />
                <div className="flex items-center gap-1.5">
                  {idx < 2 ? (
                    <Badge tone="primary" dot>
                      EM CAMPO
                    </Badge>
                  ) : idx === 2 ? (
                    <Badge tone="accent">PRÓXIMA EQUIPE</Badge>
                  ) : (
                    <Badge tone="neutral">FILA #{idx - 1}</Badge>
                  )}
                  {team.playerIds.length < cap && (
                    <Badge tone="warning">
                      +{cap - team.playerIds.length} empréstimo(s)
                    </Badge>
                  )}
                </div>
              </div>

              {gkAssignment && !gkAssignment.confirmedByOrganizer && (
                <div className="rounded-[var(--radius-sm)] bg-[var(--color-warning-soft)] border border-[var(--color-warning-border)] px-2.5 py-1.5 text-[11px] text-[#FDE68A]">
                  Goleiro sugerido por {gkAssignment.source === "volunteer" ? "disponibilidade" : "rodízio"}:{" "}
                  <strong>{playerMap.get(activeGkId ?? "")?.name ?? "Definir"}</strong>. Toque em
                  GOL para trocar.
                </div>
              )}

              <ul className="flex flex-col gap-1.5">
                {team.playerIds.map((pid, playerIdx) => {
                  const player = playerMap.get(pid);
                  if (!player) return null;
                  const isSelected = selectedPlayerId === pid;
                  const isGk = activeGkId === pid;
                  return (
                    <motion.li
                      key={pid}
                      layout={reducedMotion ? false : "position"}
                      layoutId={reducedMotion ? undefined : `pelada-player-${pid}`}
                      initial={
                        reducedMotion
                          ? false
                          : { opacity: 0.55, y: drawRevealSeq > 0 ? 6 : 4 }
                      }
                      animate={{ opacity: 1, y: 0 }}
                      transition={
                        reducedMotion
                          ? { duration: 0 }
                          : {
                              duration: 0.22,
                              delay: Math.min(playerIdx * 0.018, 0.11),
                              ease: GINGA_EASE.coverSettle,
                            }
                      }
                      className="flex items-center gap-1.5"
                    >
                      <button
                        type="button"
                        onClick={() => handlePlayerTap(pid)}
                        className={`flex flex-1 items-center justify-between min-h-[44px] rounded-[var(--radius-md)] border px-3 text-left text-sm transition-colors cursor-pointer ${
                          isSelected
                            ? "border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-white"
                            : "border-[var(--color-border-subtle)] bg-[var(--color-bg-canvas)] text-[var(--color-text-primary)] hover:border-[var(--color-border-strong)]"
                        }`}
                      >
                        <span className="truncate font-medium">{player.name}</span>
                        <span className="flex items-center gap-1.5 shrink-0">
                          {isGk && (
                            <span className="rounded bg-[var(--color-error-soft)] border border-[var(--color-error-border)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#FECACA]">
                              GOL
                            </span>
                          )}
                        </span>
                      </button>

                      {!isGk && (
                        <button
                          type="button"
                          title={`Definir ${player.name} como goleiro de ${team.name}`}
                          aria-label={`Definir ${player.name} como goleiro`}
                          onClick={() =>
                            onChangeSession(setTeamManualGoalkeeper(session, team.id, pid))
                          }
                          className="inline-flex h-[44px] w-11 shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-bg-canvas)] text-[var(--color-text-muted)] hover:text-[#FECACA] hover:border-[var(--color-error-border)] cursor-pointer"
                        >
                          <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </motion.li>
                  );
                })}
              </ul>
            </Surface>
          );
        })}
      </div>

      {/* Fila de reservas (< ceil(N/2)) */}
      {session.waitingQueueIds.length > 0 && (
        <Surface elevation="base" padding="md" className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[var(--color-text-primary)]">
              Fila de rodízio ({session.waitingQueueIds.length})
            </h2>
            <Badge tone="accent">Prioridade na próxima entrada</Badge>
          </div>
          <div className="flex flex-wrap gap-2">
            {session.waitingQueueIds.map((pid) => {
              const player = playerMap.get(pid);
              if (!player) return null;
              const isSelected = selectedPlayerId === pid;
              return (
                <motion.button
                  key={pid}
                  layout={reducedMotion ? false : "position"}
                  layoutId={reducedMotion ? undefined : `pelada-player-${pid}`}
                  transition={
                    reducedMotion
                      ? { duration: 0 }
                      : { duration: 0.22, ease: GINGA_EASE.coverSettle }
                  }
                  type="button"
                  onClick={() => handlePlayerTap(pid)}
                  className={`min-h-[44px] px-3.5 rounded-[var(--radius-md)] border text-sm font-medium cursor-pointer ${
                    isSelected
                      ? "border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-white"
                      : "border-[var(--color-border-default)] bg-[var(--color-bg-surface)] text-[var(--color-text-primary)]"
                  }`}
                >
                  {player.name}
                </motion.button>
              );
            })}
          </div>
        </Surface>
      )}
      </LayoutGroup>

      {/* Ação principal na zona do polegar */}
      <div className="pt-2">
        <Button
          variant="primary"
          size="lg"
          fullWidth
          leftIcon={<Play className="h-5 w-5" />}
          onClick={onStartMatch}
        >
          Iniciar partida ({homeTeam?.name} × {awayTeam?.name})
        </Button>
      </div>

      {/* BottomSheet de entrada tardia e saída antecipada */}
      <BottomSheet
        open={manageSheetOpen}
        onClose={() => setManageSheetOpen(false)}
        title="Entradas tardias e saídas"
      >
        <div className="flex flex-col gap-4 max-h-[65dvh] overflow-y-auto">
          <form onSubmit={handleAddLatePlayer} className="flex items-center gap-2">
            <Input
              aria-label="Nome de jogador que chegou agora"
              placeholder="Adicionar quem chegou agora..."
              value={latePlayerName}
              onChange={(e) => setLatePlayerName(e.target.value)}
            />
            <Button type="submit" variant="primary" size="md" disabled={!latePlayerName.trim()}>
              Entrar
            </Button>
          </form>

          <div className="flex flex-col gap-1.5">
            <span className="font-mono text-[11px] uppercase text-[var(--color-text-muted)]">
              Disponibilidade na sessão
            </span>
            {session.players.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between gap-2 rounded-[var(--radius-md)] bg-[var(--color-bg-canvas)] px-3 py-2 border border-[var(--color-border-subtle)]"
              >
                <span
                  className={`text-sm ${
                    p.available
                      ? "text-[var(--color-text-primary)]"
                      : "line-through text-[var(--color-text-muted)]"
                  }`}
                >
                  {p.name}
                </span>
                <Button
                  size="sm"
                  variant={p.available ? "ghost" : "subtle"}
                  leftIcon={<UserMinus className="h-3.5 w-3.5" />}
                  onClick={() =>
                    onChangeSession(setPlayerAvailability(session, p.id, !p.available))
                  }
                >
                  {p.available ? "Saiu" : "Voltou"}
                </Button>
              </div>
            ))}
          </div>
        </div>
      </BottomSheet>
    </div>
  );
}
