"use client";

import * as React from "react";
import {
  ArrowLeft,
  ClipboardList,
  Pencil,
  Plus,
  Shield,
  Shuffle,
  SlidersHorizontal,
  Trash2,
  UserPlus,
} from "lucide-react";
import type {
  ContinuityMode,
  PeladaFormat,
  PeladaSession,
} from "@ginga/contracts";
import {
  addPlayersBulkToSession,
  addPlayerToSession,
  getMinimumPlayersToStart,
  getTeamCapacity,
  removePlayerFromSession,
  updatePlayerInSession,
  updateSessionConfig,
} from "@ginga/domain";
import {
  Badge,
  BottomSheet,
  Button,
  IconButton,
  Input,
  SegmentedControl,
} from "@/design-system";
import type { ReusablePlayerPreset } from "@/lib/competicoes/sessionRepository";

export interface PeladaSetupViewProps {
  session: PeladaSession;
  reusablePlayers: ReusablePlayerPreset[];
  onChangeSession: (next: PeladaSession) => void;
  onDrawTeams: () => void;
  onBackToHub: () => void;
}

export function PeladaSetupView({
  session,
  reusablePlayers,
  onChangeSession,
  onDrawTeams,
  onBackToHub,
}: PeladaSetupViewProps) {
  const inputRef = React.useRef<HTMLInputElement | null>(null);
  const [playerName, setPlayerName] = React.useState("");
  const [newIsFixedGk, setNewIsFixedGk] = React.useState(false);
  const [bulkSheetOpen, setBulkSheetOpen] = React.useState(false);
  const [bulkText, setBulkText] = React.useState("");
  const [optionsOpen, setOptionsOpen] = React.useState(false);
  const [editingPlayerId, setEditingPlayerId] = React.useState<string | null>(null);
  const [editingName, setEditingName] = React.useState("");

  const availableCount = session.players.filter((p) => p.available).length;
  const minPlayers = getMinimumPlayersToStart(session.format);
  const teamCap = getTeamCapacity(session.format);
  const missingCount = Math.max(0, minPlayers - availableCount);
  const canSwitchTo5v5 =
    session.format === "6+1" && availableCount >= 12 && availableCount < 14;

  const existingNamesLower = React.useMemo(
    () => new Set(session.players.map((p) => p.name.trim().toLowerCase())),
    [session.players]
  );

  const unusedReusable = React.useMemo(
    () =>
      reusablePlayers.filter(
        (preset) => !existingNamesLower.has(preset.name.trim().toLowerCase())
      ),
    [reusablePlayers, existingNamesLower]
  );

  const handleAddSingle = (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = playerName.trim();
    if (!trimmed) return;
    const next = addPlayerToSession(session, {
      name: trimmed,
      isFixedGoalkeeper: newIsFixedGk,
    });
    onChangeSession(next);
    setPlayerName("");
    setNewIsFixedGk(false);
    inputRef.current?.focus();
  };

  const handleBulkSubmit = () => {
    if (!bulkText.trim()) return;
    const next = addPlayersBulkToSession(session, bulkText);
    onChangeSession(next);
    setBulkText("");
    setBulkSheetOpen(false);
  };

  const handleFormatChange = (format: PeladaFormat) => {
    onChangeSession(updateSessionConfig(session, { format }));
  };

  const handleContinuityChange = (continuityMode: ContinuityMode) => {
    onChangeSession(updateSessionConfig(session, { continuityMode }));
  };

  const saveInlineEdit = (playerId: string) => {
    if (editingName.trim()) {
      onChangeSession(
        updatePlayerInSession(session, playerId, { name: editingName.trim() })
      );
    }
    setEditingPlayerId(null);
    setEditingName("");
  };

  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-5 px-4 pt-4 pb-8 sm:px-6 lg:px-12 lg:pt-6">
      {/* Topo compacto */}
      <div className="flex items-center justify-between gap-2">
        <Button
          variant="ghost"
          size="sm"
          leftIcon={<ArrowLeft className="h-4 w-4" />}
          onClick={onBackToHub}
        >
          Peladas
        </Button>
        <Button
          variant="secondary"
          size="sm"
          leftIcon={<SlidersHorizontal className="h-3.5 w-3.5" />}
          onClick={() => setOptionsOpen(true)}
        >
          Regras ({session.durationLimitMin ? `${session.durationLimitMin} min` : "Livre"})
        </Button>
      </div>

      {/* Cabeçalho editorial e seletor rápido de formato */}
      <div className="flex flex-col gap-3 border-b-2 border-[var(--color-text-primary)] pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <span className="ginga-section-label block">
            01 / Competições · {session.name}
          </span>
          <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h1 className="ginga-task-title">Quem vai pro jogo?</h1>
            <span
              className="text-xl sm:text-2xl text-[var(--color-primary-text)]"
              style={{
                fontFamily: "var(--font-cover-editorial)",
                fontStyle: "italic",
                letterSpacing: "-0.03em",
              }}
            >
              {session.format}
            </span>
          </div>
        </div>
        <SegmentedControl
          ariaLabel="Formato da pelada"
          value={session.format}
          onChange={handleFormatChange}
          options={[
            { value: "5+1", label: "5+1 (6/time)" },
            { value: "6+1", label: "6+1 (7/time)" },
          ]}
        />
      </div>

      {/* Painel unificado: cadastro + colar nomes + contagem + goleiros + próxima ação válida */}
      <div className="grid grid-cols-1 gap-5 border-b border-[var(--color-border-subtle)] pb-5 lg:grid-cols-12 lg:items-start">
        <div className="flex flex-col gap-3 lg:col-span-7 lg:border-r lg:border-[var(--color-border-subtle)] lg:pr-8">
          <form onSubmit={handleAddSingle} className="flex flex-col gap-2.5 sm:flex-row">
            <div className="flex-1">
              <Input
                ref={inputRef}
                aria-label="Nome ou apelido do jogador"
                placeholder="Nome ou apelido (ex.: João, Rafinha...)"
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
              />
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-pressed={newIsFixedGk}
                onClick={() => setNewIsFixedGk((v) => !v)}
                className={`inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-[var(--radius-md)] border text-xs font-medium cursor-pointer transition-colors ${
                  newIsFixedGk
                    ? "border-[var(--color-error-border)] bg-[var(--color-error-soft)] text-[var(--color-error)]"
                    : "border-[var(--color-border-default)] bg-[var(--color-bg-surface)] text-[var(--color-text-secondary)]"
                }`}
              >
                <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Goleiro</span>
              </button>
              <Button
                type="submit"
                variant={missingCount > 0 && playerName.trim() ? "primary" : "secondary"}
                size="md"
                leftIcon={<Plus className="h-4 w-4" />}
                disabled={!playerName.trim()}
              >
                Adicionar
              </Button>
            </div>
          </form>

          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <Button
              variant={missingCount > 0 ? "primary" : "secondary"}
              size="sm"
              leftIcon={<ClipboardList className="h-3.5 w-3.5" />}
              onClick={() => setBulkSheetOpen(true)}
            >
              Colar lista de nomes
            </Button>
            <div className="flex flex-wrap items-center gap-3 font-mono text-xs text-[var(--color-text-secondary)] tabular-nums">
              <span>
                <strong className="text-[var(--color-text-primary)]">{availableCount}</strong>{" "}
                {availableCount === 1 ? "disponível" : "disponíveis"}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <strong className="text-[var(--color-text-primary)]">
                  {session.players.filter((p) => p.isFixedGoalkeeper).length}
                </strong>{" "}
                goleiro(s) fixo(s)
              </span>
            </div>
          </div>

          {/* Reutilização em 1 toque de sessões anteriores */}
          {unusedReusable.length > 0 && (
            <div className="flex flex-col gap-1.5 border-t border-[var(--color-border-subtle)] pt-3">
              <span className="font-mono text-[10px] uppercase tracking-[var(--tracking-wide)] text-[var(--color-text-muted)]">
                Reutilizar de peladas anteriores (1 toque)
              </span>
              <div className="flex flex-wrap gap-1.5">
                {unusedReusable.slice(0, 14).map((preset) => (
                  <button
                    key={preset.name}
                    type="button"
                    onClick={() =>
                      onChangeSession(
                        addPlayerToSession(session, {
                          name: preset.name,
                          isFixedGoalkeeper: preset.isFixedGoalkeeper,
                          canPlayGoalkeeper: preset.canPlayGoalkeeper,
                        })
                      )
                    }
                    className="inline-flex items-center gap-1 min-h-[36px] px-2.5 rounded-[var(--radius-sm)] border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] text-xs text-[var(--color-text-primary)] hover:border-[var(--color-primary-border)] cursor-pointer"
                  >
                    <UserPlus
                      className="h-3 w-3 text-[var(--color-primary-text)]"
                      aria-hidden="true"
                    />
                    <span>{preset.name}</span>
                    {preset.isFixedGoalkeeper && (
                      <span className="font-mono text-[10px] text-[var(--color-error)]">
                        GOL
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Status de capacidade e próxima ação dominante */}
        <div className="flex flex-col justify-between gap-4 lg:col-span-5 lg:pl-2">
          <div className="flex flex-col gap-1">
            {missingCount > 0 ? (
              <>
                <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--color-warning)]">
                  Faltam {missingCount} {missingCount === 1 ? "jogador" : "jogadores"} para iniciar
                </span>
                <p className="text-sm text-[var(--color-text-secondary)]">
                  Formato {session.format} exige no mínimo {minPlayers} atletas ({teamCap} por equipe).
                </p>
              </>
            ) : (
              <>
                <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--color-success)]">
                  Pronto para sortear ({availableCount} atletas)
                </span>
                <p className="text-sm text-[var(--color-text-secondary)]">
                  {Math.floor(availableCount / teamCap)} equipe(s) completa(s) de {teamCap}
                  {availableCount % teamCap > 0
                    ? ` + ${availableCount % teamCap} em rodízio/próxima equipe`
                    : " · sem reservas"}
                  .
                </p>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {canSwitchTo5v5 && (
              <Button
                variant="secondary"
                size="md"
                onClick={() => handleFormatChange("5+1")}
              >
                Mudar para 5+1
              </Button>
            )}
            <Button
              variant="primary"
              size="lg"
              fullWidth={!canSwitchTo5v5}
              leftIcon={<Shuffle className="h-4 w-4" />}
              disabled={missingCount > 0}
              onClick={onDrawTeams}
            >
              Sortear equipes
            </Button>
          </div>
        </div>
      </div>

      {/* Lista de jogadores adicionados */}
      {session.players.length > 0 && (
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <h2 className="font-mono text-xs uppercase tracking-[var(--tracking-widest)] text-[var(--color-text-muted)]">
              Lista da pelada ({session.players.length})
            </h2>
            <span className="font-mono text-[11px] text-[var(--color-text-muted)]">
              Toque em GOL / Pode gol para ajustar goleiros
            </span>
          </div>

          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {session.players.map((player, idx) => {
              const isEditing = editingPlayerId === player.id;
              return (
                <li
                  key={player.id}
                  className="flex items-center justify-between gap-2 rounded-[var(--radius-md)] bg-[var(--color-bg-surface)] px-3 py-2.5 border border-[var(--color-border-subtle)]"
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <span className="font-mono text-xs text-[var(--color-text-muted)] w-5 tabular-nums shrink-0">
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    {isEditing ? (
                      <form
                        className="flex items-center gap-1.5 flex-1"
                        onSubmit={(e) => {
                          e.preventDefault();
                          saveInlineEdit(player.id);
                        }}
                      >
                        <input
                          aria-label="Editar nome do jogador"
                          value={editingName}
                          onChange={(e) => setEditingName(e.target.value)}
                          autoFocus
                          onBlur={() => saveInlineEdit(player.id)}
                          className="w-full min-h-[34px] rounded-[var(--radius-sm)] bg-[var(--color-bg-canvas)] border border-[var(--color-primary)] px-2 text-sm text-[var(--color-text-primary)]"
                        />
                      </form>
                    ) : (
                      <span className="truncate text-sm font-medium text-[var(--color-text-primary)]">
                        {player.name}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      aria-pressed={player.isFixedGoalkeeper}
                      onClick={() =>
                        onChangeSession(
                          updatePlayerInSession(session, player.id, {
                            isFixedGoalkeeper: !player.isFixedGoalkeeper,
                          })
                        )
                      }
                      className={`min-h-[34px] px-2 rounded-[var(--radius-sm)] border font-mono text-[10px] font-semibold cursor-pointer ${
                        player.isFixedGoalkeeper
                          ? "border-[var(--color-error-border)] bg-[var(--color-error-soft)] text-[var(--color-error)]"
                          : "border-[var(--color-border-subtle)] bg-[var(--color-bg-canvas)] text-[var(--color-text-muted)]"
                      }`}
                    >
                      GOL
                    </button>
                    {!player.isFixedGoalkeeper && (
                      <button
                        type="button"
                        aria-pressed={player.canPlayGoalkeeper}
                        onClick={() =>
                          onChangeSession(
                            updatePlayerInSession(session, player.id, {
                              canPlayGoalkeeper: !player.canPlayGoalkeeper,
                            })
                          )
                        }
                        className={`min-h-[34px] px-2 rounded-[var(--radius-sm)] border font-mono text-[10px] cursor-pointer ${
                          player.canPlayGoalkeeper
                            ? "border-[var(--color-warning-border)] bg-[var(--color-warning-soft)] text-[var(--color-warning)]"
                            : "border-[var(--color-border-subtle)] bg-[var(--color-bg-canvas)] text-[var(--color-text-muted)]"
                        }`}
                      >
                        Pode gol
                      </button>
                    )}
                    <IconButton
                      size="sm"
                      variant="ghost"
                      label={`Editar ${player.name}`}
                      icon={<Pencil className="h-3.5 w-3.5" />}
                      onClick={() => {
                        setEditingPlayerId(player.id);
                        setEditingName(player.name);
                      }}
                    />
                    <IconButton
                      size="sm"
                      variant="ghost"
                      label={`Remover ${player.name}`}
                      icon={<Trash2 className="h-3.5 w-3.5 text-[var(--color-error)]" />}
                      onClick={() =>
                        onChangeSession(removePlayerFromSession(session, player.id))
                      }
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {/* BottomSheet: Colar vários nomes */}
      <BottomSheet
        open={bulkSheetOpen}
        onClose={() => setBulkSheetOpen(false)}
        title="Adicionar vários jogadores"
      >
        <div className="flex flex-col gap-3">
          <p className="text-xs text-[var(--color-text-secondary)]">
            Cole a lista do WhatsApp separada por quebras de linha ou vírgulas. Nomes repetidos
            recebem identificadores próprios.
          </p>
          <textarea
            aria-label="Lista de nomes para adicionar em lote"
            rows={6}
            value={bulkText}
            onChange={(e) => setBulkText(e.target.value)}
            placeholder={"João\nPedro\nLucas, Mateus\nGabriel"}
            className="w-full rounded-[var(--radius-md)] bg-[var(--color-bg-canvas)] border border-[var(--color-border-default)] p-3 text-sm text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] focus:border-[var(--color-primary)] outline-none"
          />
          <Button
            variant="primary"
            size="lg"
            fullWidth
            disabled={!bulkText.trim()}
            onClick={handleBulkSubmit}
          >
            Adicionar jogadores
          </Button>
        </div>
      </BottomSheet>

      {/* BottomSheet: Configurações opcionais da pelada */}
      <BottomSheet
        open={optionsOpen}
        onClose={() => setOptionsOpen(false)}
        title="Configurações da pelada"
      >
        <div className="flex flex-col gap-4">
          <Input
            label="Nome da pelada (opcional)"
            value={session.name}
            onChange={(e) =>
              onChangeSession(updateSessionConfig(session, { name: e.target.value }))
            }
          />

          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-[var(--color-text-secondary)]">
              Continuidade entre partidas
            </span>
            <SegmentedControl
              ariaLabel="Regra de continuidade das equipes"
              fullWidth
              value={session.continuityMode}
              onChange={handleContinuityChange}
              options={[
                { value: "winner_stays", label: "Vencedor permanece" },
                { value: "balanced_rotation", label: "Rodízio equilibrado" },
              ]}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-[var(--color-text-secondary)]">
              Duração prevista por partida
            </span>
            <div className="flex flex-wrap gap-2">
              {[7, 10, 12, null].map((min) => {
                const active = session.durationLimitMin === min;
                return (
                  <button
                    key={String(min)}
                    type="button"
                    onClick={() =>
                      onChangeSession(updateSessionConfig(session, { durationLimitMin: min }))
                    }
                    className={`min-h-[40px] px-3.5 rounded-[var(--radius-md)] border text-xs font-mono cursor-pointer ${
                      active
                        ? "border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-text-primary)]"
                        : "border-[var(--color-border-default)] bg-[var(--color-bg-canvas)] text-[var(--color-text-secondary)]"
                    }`}
                  >
                    {min === null ? "Livre" : `${min} min`}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-[var(--color-text-secondary)]">
              Limite opcional de gols
            </span>
            <div className="flex flex-wrap gap-2">
              {[null, 2, 3, 5].map((goals) => {
                const active = session.goalLimit === goals;
                return (
                  <button
                    key={String(goals)}
                    type="button"
                    onClick={() =>
                      onChangeSession(updateSessionConfig(session, { goalLimit: goals }))
                    }
                    className={`min-h-[40px] px-3.5 rounded-[var(--radius-md)] border text-xs font-mono cursor-pointer ${
                      active
                        ? "border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-text-primary)]"
                        : "border-[var(--color-border-default)] bg-[var(--color-bg-canvas)] text-[var(--color-text-secondary)]"
                    }`}
                  >
                    {goals === null ? "Sem limite" : `${goals} gols`}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-1">
            <Badge tone="neutral">
              Configurações salvas automaticamente neste dispositivo
            </Badge>
          </div>
        </div>
      </BottomSheet>
    </div>
  );
}
