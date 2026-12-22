"use client";

import * as React from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Copy,
  FlaskConical,
  GitCompare,
  Move,
  Orbit,
  Pause,
  Play,
  Plus,
  Redo2,
  RotateCcw,
  Route,
  Save,
  Send,
  SkipBack,
  SkipForward,
  Trash2,
  Undo2,
} from "lucide-react";
import type {
  MomentSpatialRevision,
  Point2D,
  SimulatedPass,
  VisionSimulationAction,
  VisionSimulationRecord,
} from "@ginga/contracts";
import {
  applySimulationActorMove,
  applySimulationPass,
  createUndoStack,
  createVisionSimulationFromRevision,
  evaluateSimulationAtTimeMs,
  getSimulationTotalDurationMs,
  pushUndoState,
  redoStackStep,
  undoStackStep,
  type UndoStack,
} from "@ginga/domain";
import { Badge, Button, SimulationBadge, Surface, useToast } from "@/design-system";
import { VisionFieldStage } from "./VisionFieldStage";
import type {
  TacticalFieldActorItem,
  TacticalFieldPassItem,
} from "./VisionField2DFallback";

type SimTool = "select" | "move_actor" | "add_waypoint" | "add_pass";
type CompareViewMode = "simulation" | "original" | "compare";

export interface VisionSimulationWorkspaceProps {
  activeRevision: MomentSpatialRevision | null;
  savedSimulations: readonly VisionSimulationRecord[];
  activeSimulation: VisionSimulationRecord | null;
  onSelectSimulation: (sim: VisionSimulationRecord) => void;
  onSaveSimulation: (sim: VisionSimulationRecord) => Promise<void>;
  onDeleteSimulation: (simulationId: string) => Promise<void>;
  onOpenField3D: () => void;
  onReturnToVideo: () => void;
}

const PASS_STYLE_LABELS: Record<SimulatedPass["style"], string> = {
  ground: "Passe rasteiro",
  lofted: "Lançamento",
  through_ball: "Passe em profundidade",
};

/**
 * Modo 03 — Simulação Independente de Hipóteses Táticas:
 * - Deriva cópia estritamente imutável da revisão espacial (`is_simulation=true`, `mutates_original_data=false`).
 * - Separa "Arrastar atleta" de "Girar câmera", inclui teclado, waypoints, 3 tipos de passe,
 *   sequência temporal editável (ações simultâneas), relógio determinístico, Comparar sob a mesma câmera,
 *   desfazer/refazer/reiniciar, salvar/duplicar/reabrir/excluir.
 * - Nunca inventa reação de adversários, probabilidades ou resultado esportivo.
 */
export function VisionSimulationWorkspace({
  activeRevision,
  savedSimulations,
  activeSimulation,
  onSelectSimulation,
  onSaveSimulation,
  onDeleteSimulation,
  onOpenField3D,
  onReturnToVideo,
}: VisionSimulationWorkspaceProps) {
  const { pushToast } = useToast();

  const [simStack, setSimStack] = React.useState<
    UndoStack<VisionSimulationRecord | null>
  >(() => createUndoStack<VisionSimulationRecord | null>(activeSimulation));
  const [selectedActorId, setSelectedActorId] = React.useState<string | null>(
    activeSimulation?.scenario.actors[0]?.actor_id ?? null
  );
  const [tool, setTool] = React.useState<SimTool>("select");
  const [passStyle, setPassStyle] =
    React.useState<SimulatedPass["style"]>("through_ball");
  const [compareMode, setCompareMode] =
    React.useState<CompareViewMode>("simulation");
  const [showOriginsInSim, setShowOriginsInSim] = React.useState(true);

  const [title, setTitle] = React.useState(
    activeSimulation?.scenario.title ?? ""
  );
  const [note, setNote] = React.useState(
    activeSimulation?.scenario.hypothesis_note ?? ""
  );

  // Relógio determinístico da simulação
  const [simTimeMs, setSimTimeMs] = React.useState(0);
  const [isPlaying, setIsPlaying] = React.useState(false);

  const lastExternalSimIdRef = React.useRef<string | null>(
    activeSimulation?.simulation_id ?? null
  );

  React.useEffect(() => {
    if (!activeSimulation) {
      if (lastExternalSimIdRef.current !== null) {
        lastExternalSimIdRef.current = null;
        setSimStack(createUndoStack<VisionSimulationRecord | null>(null));
      }
      return;
    }
    if (lastExternalSimIdRef.current !== activeSimulation.simulation_id) {
      lastExternalSimIdRef.current = activeSimulation.simulation_id;
      setSimStack(createUndoStack<VisionSimulationRecord | null>(activeSimulation));
      setTitle(activeSimulation.scenario.title);
      setNote(activeSimulation.scenario.hypothesis_note);
      setSelectedActorId(activeSimulation.scenario.actors[0]?.actor_id ?? null);
      setSimTimeMs(0);
      setIsPlaying(false);
    }
  }, [activeSimulation]);

  const currentSim = simStack.present;

  const commitSim = React.useCallback((next: VisionSimulationRecord) => {
    setSimStack((prev) => pushUndoState(prev, next));
  }, []);

  const totalDurationMs = React.useMemo(
    () => (currentSim ? getSimulationTotalDurationMs(currentSim) : 3000),
    [currentSim]
  );

  // Relógio determinístico (pausa ao chegar no fim ou quando aba ficar oculta)
  React.useEffect(() => {
    if (!isPlaying || !currentSim) return;
    let rafId = 0;
    let lastTs = performance.now();

    const step = (now: number) => {
      if (document.visibilityState !== "visible") {
        setIsPlaying(false);
        return;
      }
      const dt = Math.min(80, Math.max(0, now - lastTs));
      lastTs = now;
      setSimTimeMs((prev) => {
        const next = prev + dt;
        if (next >= totalDurationMs) {
          setIsPlaying(false);
          return totalDurationMs;
        }
        return next;
      });
      rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, currentSim, totalDurationMs]);

  const handleMoveActor = React.useCallback(
    (actorId: string, targetPitchM: Point2D, appendWaypoint = false) => {
      if (!currentSim) return;
      const actor = currentSim.scenario.actors.find(
        (a) => a.actor_id === actorId
      );
      if (!actor) return;

      let waypoints: Point2D[] | undefined;
      if (appendWaypoint) {
        const base =
          actor.path_waypoints_m.length >= 2
            ? actor.path_waypoints_m
            : [{ ...actor.origin_pitch_m }];
        waypoints = [...base, targetPitchM];
      }

      try {
        const next = applySimulationActorMove({
          record: currentSim,
          actorId,
          targetPitchM,
          waypoints,
        });
        commitSim(next);
        setSimTimeMs(getSimulationTotalDurationMs(next));
      } catch (err) {
        pushToast({
          title: "Movimento fora dos limites",
          description:
            err instanceof Error ? err.message : "Ponto fora do campo 105×68 m.",
          tone: "error",
        });
      }
    },
    [commitSim, currentSim, pushToast]
  );

  // Atalhos de teclado: setas movem atleta selecionado (ignorados em inputs/textareas!)
  React.useEffect(() => {
    if (!currentSim || !selectedActorId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      const actor = currentSim.scenario.actors.find(
        (a) => a.actor_id === selectedActorId
      );
      if (!actor) return;

      const stepM = 1.5;
      let dx = 0;
      let dy = 0;
      if (e.key === "ArrowRight") dx = stepM;
      else if (e.key === "ArrowLeft") dx = -stepM;
      else if (e.key === "ArrowDown") dy = stepM;
      else if (e.key === "ArrowUp") dy = -stepM;
      else return;

      e.preventDefault();
      const nx = Math.max(0, Math.min(105, actor.simulated_pitch_m.x + dx));
      const ny = Math.max(0, Math.min(68, actor.simulated_pitch_m.y + dy));
      handleMoveActor(selectedActorId, { x: nx, y: ny }, false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [currentSim, handleMoveActor, selectedActorId]);

  const handleCreateFromActiveRevision = () => {
    if (!activeRevision) return;
    try {
      const simId = `sim_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      const created = createVisionSimulationFromRevision({
        revision: activeRevision,
        simulationId: simId,
        title: `Alternativa ${savedSimulations.length + 1}`,
        hypothesisNote: "",
      });
      lastExternalSimIdRef.current = created.simulation_id;
      setSimStack(createUndoStack<VisionSimulationRecord | null>(created));
      setTitle(created.scenario.title);
      setNote(created.scenario.hypothesis_note);
      setSelectedActorId(created.scenario.actors[0]?.actor_id ?? null);
      setSimTimeMs(0);
      setIsPlaying(false);
      onSelectSimulation(created);
    } catch (err) {
      pushToast({
        title: "Não foi possível iniciar simulação",
        description:
          err instanceof Error
            ? err.message
            : "Calibre o momento e confirme ao menos um atleta projetável.",
        tone: "info",
      });
    }
  };

  const handlePitchClick = (pt: Point2D) => {
    if (!currentSim || !selectedActorId) return;
    if (tool === "move_actor") {
      handleMoveActor(selectedActorId, pt, false);
    } else if (tool === "add_waypoint") {
      handleMoveActor(selectedActorId, pt, true);
    } else if (tool === "add_pass") {
      try {
        const next = applySimulationPass({
          record: currentSim,
          passId: `pass_${Date.now().toString(36)}_${currentSim.actions.length + 1}`,
          fromActorId: selectedActorId,
          toPitchM: pt,
          style: passStyle,
          startMs: Math.min(simTimeMs, 800),
          durationMs: 1400,
        });
        commitSim(next);
        setSimTimeMs(getSimulationTotalDurationMs(next));
      } catch (err) {
        pushToast({
          title: "Passe inválido",
          description:
            err instanceof Error ? err.message : "Destino fora do gramado.",
          tone: "error",
        });
      }
    }
  };

  const handleUpdateActionTiming = (
    actionId: string,
    patch: Partial<Pick<VisionSimulationAction, "start_ms" | "duration_ms">>
  ) => {
    if (!currentSim) return;
    const next: VisionSimulationRecord = {
      ...currentSim,
      updated_at_utc: new Date().toISOString(),
      actions: currentSim.actions.map((a) =>
        a.action_id === actionId
          ? {
              ...a,
              start_ms: Math.max(0, patch.start_ms ?? a.start_ms),
              duration_ms: Math.max(250, patch.duration_ms ?? a.duration_ms),
            }
          : a
      ),
    };
    commitSim(next);
  };

  const handleRemoveAction = (actionId: string) => {
    if (!currentSim) return;
    const target = currentSim.actions.find((a) => a.action_id === actionId);
    if (!target) return;

    const nextActions = currentSim.actions
      .filter((a) => a.action_id !== actionId)
      .map((a, idx) => ({ ...a, order: idx }));

    let nextScenario = {
      ...currentSim.scenario,
      actors: currentSim.scenario.actors.map((a) => ({ ...a })),
      passes: currentSim.scenario.passes.map((p) => ({ ...p })),
    };

    if (target.kind === "pass") {
      nextScenario = {
        ...nextScenario,
        passes: nextScenario.passes.filter((p) => p.pass_id !== actionId),
      };
    } else if (target.kind === "move") {
      nextScenario = {
        ...nextScenario,
        actors: nextScenario.actors.map((a) =>
          a.actor_id === target.actor_id
            ? {
                ...a,
                simulated_pitch_m: { ...a.origin_pitch_m },
                path_waypoints_m: [],
              }
            : a
        ),
      };
    }

    commitSim({
      ...currentSim,
      updated_at_utc: new Date().toISOString(),
      scenario: nextScenario,
      actions: nextActions,
    });
  };

  const handleResetScenario = () => {
    if (!currentSim) return;
    const reset: VisionSimulationRecord = {
      ...currentSim,
      updated_at_utc: new Date().toISOString(),
      scenario: {
        ...currentSim.scenario,
        actors: currentSim.scenario.actors.map((a) => ({
          ...a,
          simulated_pitch_m: { ...a.origin_pitch_m },
          path_waypoints_m: [],
        })),
        passes: [],
      },
      actions: [],
    };
    commitSim(reset);
    setSimTimeMs(0);
    setIsPlaying(false);
  };

  const handleSave = async () => {
    if (!currentSim) return;
    const payload: VisionSimulationRecord = {
      ...currentSim,
      updated_at_utc: new Date().toISOString(),
      scenario: {
        ...currentSim.scenario,
        title: title.trim() || "Hipótese alternativa",
        hypothesis_note: note.trim(),
      },
    };
    commitSim(payload);
    await onSaveSimulation(payload);
    pushToast({
      title: "Cenário simulado salvo localmente",
      description: `"${payload.scenario.title}" preservado sem alterar o momento original.`,
      tone: "success",
    });
  };

  const handleDuplicate = async () => {
    if (!currentSim) return;
    const dupId = `sim_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const nowIso = new Date().toISOString();
    const copy: VisionSimulationRecord = {
      ...currentSim,
      simulation_id: dupId,
      updated_at_utc: nowIso,
      scenario: {
        ...currentSim.scenario,
        scenario_id: dupId,
        title: `${title.trim() || currentSim.scenario.title} (cópia)`,
        hypothesis_note: note.trim(),
        created_at_utc: nowIso,
        actors: currentSim.scenario.actors.map((a) => ({
          ...a,
          origin_pitch_m: { ...a.origin_pitch_m },
          simulated_pitch_m: { ...a.simulated_pitch_m },
          path_waypoints_m: a.path_waypoints_m.map((p) => ({ ...p })),
        })),
        passes: currentSim.scenario.passes.map((p) => ({
          ...p,
          to_pitch_m: { ...p.to_pitch_m },
        })),
      },
      actions: currentSim.actions.map((a) => ({
        ...a,
        waypoints_m: a.waypoints_m.map((p) => ({ ...p })),
        to_pitch_m: a.to_pitch_m ? { ...a.to_pitch_m } : null,
      })),
    };
    await onSaveSimulation(copy);
    lastExternalSimIdRef.current = copy.simulation_id;
    setSimStack(createUndoStack<VisionSimulationRecord | null>(copy));
    setTitle(copy.scenario.title);
    setNote(copy.scenario.hypothesis_note);
    onSelectSimulation(copy);
    pushToast({
      title: "Cenário duplicado",
      description: `Cópia "${copy.scenario.title}" criada de forma independente.`,
      tone: "info",
    });
  };

  if (!currentSim) {
    return (
      <Surface
        elevation="surface"
        padding="lg"
        className="flex flex-col items-center justify-center gap-4 text-center min-h-[340px]"
      >
        <SimulationBadge />
        <div className="max-w-lg space-y-1.5">
          <h2 className="font-display text-lg font-bold text-[var(--color-text-primary)]">
            Simulação independente de decisões alternativas
          </h2>
          <p className="text-xs leading-relaxed text-[var(--color-text-secondary)]">
            Toda simulação cria uma cópia imutável de uma revisão espacial do
            Campo 3D (<code>is_simulation=true</code>,{" "}
            <code>mutates_original_data=false</code>) e nunca altera o momento
            original nem inventa probabilidades de gol.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2">
          {activeRevision && activeRevision.status !== "unavailable" ? (
            <Button
              variant="primary"
              size="lg"
              leftIcon={<FlaskConical className="h-4 w-4" />}
              onClick={handleCreateFromActiveRevision}
            >
              Simular alternativa a partir da revisão ativa
            </Button>
          ) : (
            <Button variant="primary" size="md" onClick={onOpenField3D}>
              Calibrar momento no Modo 02 · Campo 3D
            </Button>
          )}
          <Button variant="ghost" size="md" onClick={onReturnToVideo}>
            Voltar ao Modo Vídeo
          </Button>
        </div>

        {savedSimulations.length > 0 && (
          <div className="w-full max-w-md border-t border-[var(--color-border-subtle)] pt-3 text-left">
            <p className="font-mono text-[10px] uppercase text-[var(--color-text-muted)] mb-1.5">
              Cenários salvos neste clipe ({savedSimulations.length})
            </p>
            <ul className="space-y-1.5">
              {savedSimulations.map((sim) => (
                <li
                  key={sim.simulation_id}
                  className="flex items-center justify-between gap-2 rounded border border-[var(--color-border-subtle)] bg-[var(--color-bg-canvas)] px-3 py-2"
                >
                  <button
                    type="button"
                    onClick={() => onSelectSimulation(sim)}
                    className="min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <p className="truncate text-xs font-semibold text-[var(--color-text-primary)]">
                      {sim.scenario.title}
                    </p>
                    <p className="font-mono text-[10px] text-[var(--color-text-muted)]">
                      Rev. {sim.base_revision_id.slice(0, 10)} ·{" "}
                      {sim.actions.length} ação(ões)
                    </p>
                  </button>
                  <button
                    type="button"
                    aria-label={`Excluir cenário ${sim.scenario.title}`}
                    onClick={() => void onDeleteSimulation(sim.simulation_id)}
                    className="text-[var(--color-text-muted)] hover:text-[var(--color-error)] p-1 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Surface>
    );
  }

  const evaluated = evaluateSimulationAtTimeMs(currentSim, simTimeMs);
  const revisionDiverged =
    activeRevision !== null &&
    activeRevision.revision_id !== currentSim.base_revision_id;

  // Monta atores conforme a vista ativa sob a MESMA câmera (Original vs Simulação vs Comparar)
  const stageActors: TacticalFieldActorItem[] = evaluated.actors.map((a) => ({
    id: a.actor_id,
    label: a.label,
    team_id: a.team_id,
    position_pitch_m:
      compareMode === "original" ? a.origin_pitch_m : a.current_pitch_m,
    origin_pitch_m: a.origin_pitch_m,
    path_waypoints_m:
      compareMode === "original" ? [] : a.path_waypoints_m,
    is_hypothesis: compareMode !== "original",
  }));

  const stagePasses: TacticalFieldPassItem[] =
    compareMode === "original"
      ? []
      : currentSim.actions
          .filter((a) => a.kind === "pass" && a.to_pitch_m !== null)
          .map((pass) => {
            const originActor = currentSim.scenario.actors.find(
              (ac) => ac.actor_id === pass.actor_id
            );
            return {
              pass_id: pass.action_id,
              from_pitch_m: originActor?.origin_pitch_m ?? { x: 52.5, y: 34 },
              to_pitch_m: pass.to_pitch_m!,
              style: pass.pass_style ?? "ground",
            };
          });

  return (
    <div className="flex flex-col gap-3">
      {/* Cabeçalho com SimulationBadge permanente + Alternador Comparar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-lg)] border border-[var(--color-warning-border)] bg-[var(--color-bg-surface)] px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <SimulationBadge />
          {compareMode === "original" ? (
            <Badge tone="accent">Visualizando: Momento original (base)</Badge>
          ) : compareMode === "compare" ? (
            <Badge tone="warning">
              Comparação: Original (fantasma) × Hipótese
            </Badge>
          ) : (
            <Badge tone="neutral">Hipótese independente (não altera original)</Badge>
          )}
          {!currentSim.metric_measurements_allowed && (
            <Badge tone="warning">
              Base estimada · Medições métricas bloqueadas
            </Badge>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div
            role="group"
            aria-label="Modo de comparação"
            className="inline-flex rounded-[var(--radius-sm)] border border-[var(--color-border-subtle)] bg-[var(--color-bg-canvas)] p-0.5"
          >
            {(
              [
                { id: "simulation", label: "Simulação" },
                { id: "original", label: "Original" },
                { id: "compare", label: "Comparar" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={compareMode === opt.id}
                onClick={() => setCompareMode(opt.id)}
                className={`inline-flex min-h-[34px] items-center gap-1 rounded px-2.5 text-xs font-semibold cursor-pointer ${
                  compareMode === opt.id
                    ? "bg-[var(--color-primary)] text-white"
                    : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
                }`}
              >
                {opt.id === "compare" && <GitCompare className="h-3.5 w-3.5" />}
                <span>{opt.label}</span>
              </button>
            ))}
          </div>

          <Button
            variant="ghost"
            size="sm"
            leftIcon={<ArrowLeft className="h-3.5 w-3.5" />}
            onClick={onReturnToVideo}
          >
            Vídeo
          </Button>
        </div>
      </div>

      {/* Aviso quando o momento original foi recalibrado em outra revisão */}
      {revisionDiverged && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-[var(--radius-md)] border border-[var(--color-warning-border)] bg-[var(--color-warning-soft)] px-3.5 py-2 text-xs text-[var(--color-warning)]"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>
            Este cenário permanece vinculado à revisão espacial original{" "}
            <strong className="font-mono">{currentSim.base_revision_id}</strong>{" "}
            (sem remapeamento silencioso para a recalibração{" "}
            <strong className="font-mono">{activeRevision.revision_id}</strong>).
          </span>
        </div>
      )}

      {/* Barra de ferramentas (separa estritamente Girar câmera de Arrastar atleta) */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] px-3 py-2">
        <div
          role="toolbar"
          aria-label="Ferramentas da simulação"
          className="flex flex-wrap items-center gap-1"
        >
          {(
            [
              { id: "select", label: "Girar câmera / Selecionar", icon: <Orbit className="h-3.5 w-3.5" /> },
              { id: "move_actor", label: "Mover atleta", icon: <Move className="h-3.5 w-3.5" /> },
              { id: "add_waypoint", label: "Trajetória (+ ponto)", icon: <Route className="h-3.5 w-3.5" /> },
              { id: "add_pass", label: "Desenhar passe", icon: <Send className="h-3.5 w-3.5" /> },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={tool === item.id}
              onClick={() => setTool(item.id)}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded border px-2.5 text-xs font-medium cursor-pointer ${
                tool === item.id
                  ? "border-[var(--color-primary-text)] bg-[var(--color-primary-soft)] text-[var(--color-text-primary)]"
                  : "border-transparent text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-subtle)] hover:text-[var(--color-text-primary)]"
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}

          {tool === "add_pass" && (
            <select
              aria-label="Tipo de passe simulado"
              value={passStyle}
              onChange={(e) =>
                setPassStyle(e.target.value as SimulatedPass["style"])
              }
              className="min-h-[36px] rounded border border-[var(--color-border-subtle)] bg-[var(--color-bg-canvas)] px-2 text-xs text-[var(--color-text-primary)]"
            >
              <option value="ground">Passe rasteiro</option>
              <option value="lofted">Lançamento</option>
              <option value="through_ball">Passe em profundidade</option>
            </select>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1">
          <label className="inline-flex items-center gap-1.5 text-[11px] text-[var(--color-text-secondary)] pr-2 cursor-pointer">
            <input
              type="checkbox"
              checked={showOriginsInSim}
              onChange={(e) => setShowOriginsInSim(e.target.checked)}
              className="accent-[#2F6BFF]"
            />
            <span>Origens e deslocamentos</span>
          </label>
          <button
            type="button"
            aria-label="Desfazer ação simulada"
            disabled={simStack.past.length === 0}
            onClick={() => setSimStack((prev) => undoStackStep(prev))}
            className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded border border-[var(--color-border-subtle)] bg-[var(--color-bg-canvas)] text-[var(--color-text-secondary)] disabled:opacity-40 cursor-pointer"
          >
            <Undo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Refazer ação simulada"
            disabled={simStack.future.length === 0}
            onClick={() => setSimStack((prev) => redoStackStep(prev))}
            className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded border border-[var(--color-border-subtle)] bg-[var(--color-bg-canvas)] text-[var(--color-text-secondary)] disabled:opacity-40 cursor-pointer"
          >
            <Redo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleResetScenario}
            className="inline-flex min-h-[36px] items-center gap-1 rounded border border-[var(--color-border-subtle)] bg-[var(--color-bg-canvas)] px-2 text-xs text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reiniciar</span>
          </button>
        </div>
      </div>

      {/* Palco 3D/2D + Painel lateral da sequência e cenários */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        <div className="lg:col-span-8 flex flex-col gap-2">
          <VisionFieldStage
            actors={stageActors}
            passes={stagePasses}
            activeBall={compareMode === "original" ? null : evaluated.active_ball}
            selectedActorId={selectedActorId}
            onSelectActor={setSelectedActorId}
            interactionMode={compareMode === "original" ? "select" : tool}
            onPitchClick={handlePitchClick}
            onDragActor={(id, pt) => handleMoveActor(id, pt, false)}
            supportBoundsM={currentSim.base_support_bounds_m}
            calibrationStatus={currentSim.base_calibration_status}
            leftGoalLabel={currentSim.left_goal_label}
            rightGoalLabel={currentSim.right_goal_label}
            compareShowOrigins={
              compareMode === "compare" ||
              (compareMode === "simulation" && showOriginsInSim)
            }
            isSimulation={compareMode !== "original"}
          />

          {/* Relógio determinístico da simulação */}
          <div className="flex flex-col gap-2 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] px-3.5 py-2.5">
            <input
              type="range"
              aria-label="Linha do tempo da simulação hipotética"
              min={0}
              max={totalDurationMs}
              step={50}
              value={Math.min(simTimeMs, totalDurationMs)}
              onChange={(e) => {
                setIsPlaying(false);
                setSimTimeMs(Number(e.target.value));
              }}
              className="w-full accent-[#F59E0B] cursor-pointer"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <Button
                  variant={isPlaying ? "secondary" : "primary"}
                  size="sm"
                  leftIcon={
                    isPlaying ? (
                      <Pause className="h-3.5 w-3.5" />
                    ) : (
                      <Play className="h-3.5 w-3.5" />
                    )
                  }
                  onClick={() => {
                    if (!isPlaying && simTimeMs >= totalDurationMs) {
                      setSimTimeMs(0);
                    }
                    setIsPlaying((v) => !v);
                  }}
                >
                  {isPlaying ? "Pausar" : "Reproduzir"}
                </Button>
                <button
                  type="button"
                  aria-label="Voltar simulação ao início"
                  onClick={() => {
                    setIsPlaying(false);
                    setSimTimeMs(0);
                  }}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded border border-[var(--color-border-subtle)] bg-[var(--color-bg-canvas)] px-2 text-xs text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] cursor-pointer"
                >
                  <SkipBack className="h-3.5 w-3.5" />
                  <span>Início</span>
                </button>
                <button
                  type="button"
                  aria-label="Avançar simulação meio segundo"
                  onClick={() => {
                    setIsPlaying(false);
                    setSimTimeMs((prev) =>
                      Math.min(totalDurationMs, prev + 500)
                    );
                  }}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded border border-[var(--color-border-subtle)] bg-[var(--color-bg-canvas)] px-2 text-xs text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] cursor-pointer"
                >
                  <SkipForward className="h-3.5 w-3.5" />
                  <span>+0,5s</span>
                </button>
              </div>
              <span className="font-mono text-xs text-[var(--color-text-secondary)]">
                {(simTimeMs / 1000).toFixed(1)}s /{" "}
                {(totalDurationMs / 1000).toFixed(1)}s · Apenas ações do usuário
              </span>
            </div>
          </div>
        </div>

        {/* Painel direito: Atletas, Sequência de ações e Persistência */}
        <div className="lg:col-span-4 flex flex-col gap-3 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] p-3">
          {/* Seleção de atleta (teclado e toque) */}
          <div className="space-y-1.5">
            <span className="font-mono text-[10px] uppercase text-[var(--color-text-muted)]">
              Atletas na hipótese (setas do teclado movem selecionado)
            </span>
            <div className="flex flex-wrap gap-1 max-h-[84px] overflow-y-auto">
              {currentSim.scenario.actors.map((a) => (
                <button
                  key={a.actor_id}
                  type="button"
                  aria-pressed={selectedActorId === a.actor_id}
                  onClick={() => setSelectedActorId(a.actor_id)}
                  className={`min-h-[32px] rounded border px-2 text-xs font-mono cursor-pointer ${
                    selectedActorId === a.actor_id
                      ? "border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-text-primary)]"
                      : "border-[var(--color-border-subtle)] bg-[var(--color-bg-canvas)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
                  }`}
                >
                  {a.label}
                </button>
              ))}
            </div>
          </div>

          {/* Sequência editável de ações (permite ações simultâneas) */}
          <div className="space-y-1.5 border-t border-[var(--color-border-subtle)] pt-2">
            <span className="font-mono text-[10px] uppercase text-[var(--color-text-muted)]">
              Sequência de ações ({currentSim.actions.length})
            </span>
            {currentSim.actions.length === 0 ? (
              <p className="rounded border border-dashed border-[var(--color-border-subtle)] p-2.5 text-[11px] text-[var(--color-text-secondary)]">
                Selecione um atleta acima, escolha <strong>Mover atleta</strong>{" "}
                ou <strong>Desenhar passe</strong> e clique no campo.
              </p>
            ) : (
              <ul className="max-h-[160px] overflow-y-auto space-y-1.5">
                {currentSim.actions.map((act) => (
                  <li
                    key={act.action_id}
                    className="rounded border border-[var(--color-border-subtle)] bg-[var(--color-bg-canvas)] p-2 text-[11px] space-y-1"
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="truncate font-semibold text-[var(--color-text-primary)]">
                        {act.label ||
                          (act.kind === "pass" && act.pass_style
                            ? PASS_STYLE_LABELS[act.pass_style]
                            : "Deslocamento")}
                      </span>
                      <button
                        type="button"
                        aria-label={`Remover ação ${act.label}`}
                        onClick={() => handleRemoveAction(act.action_id)}
                        className="text-[var(--color-text-muted)] hover:text-[var(--color-error)] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 font-mono text-[10px]">
                      <label className="flex items-center gap-1 text-[var(--color-text-muted)]">
                        <span>Início(s)</span>
                        <input
                          type="number"
                          step={0.2}
                          min={0}
                          max={20}
                          aria-label={`Início em segundos de ${act.label}`}
                          value={Number((act.start_ms / 1000).toFixed(1))}
                          onChange={(e) =>
                            handleUpdateActionTiming(act.action_id, {
                              start_ms: Math.max(0, Number(e.target.value) * 1000),
                            })
                          }
                          className="w-14 rounded border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] px-1 py-0.5 text-[var(--color-text-primary)]"
                        />
                      </label>
                      <label className="flex items-center gap-1 text-[var(--color-text-muted)]">
                        <span>Dur(s)</span>
                        <input
                          type="number"
                          step={0.2}
                          min={0.3}
                          max={15}
                          aria-label={`Duração em segundos de ${act.label}`}
                          value={Number((act.duration_ms / 1000).toFixed(1))}
                          onChange={(e) =>
                            handleUpdateActionTiming(act.action_id, {
                              duration_ms: Math.max(
                                300,
                                Number(e.target.value) * 1000
                              ),
                            })
                          }
                          className="w-14 rounded border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] px-1 py-0.5 text-[var(--color-text-primary)]"
                        />
                      </label>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Salvar, duplicar, novo e listar cenários */}
          <div className="space-y-2 border-t border-[var(--color-border-subtle)] pt-2">
            <input
              type="text"
              aria-label="Nome do cenário simulado"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Nome da hipótese (ex.: Infiltração do ponta)..."
              className="min-h-[38px] w-full rounded border border-[var(--color-border-subtle)] bg-[var(--color-bg-canvas)] px-2.5 text-xs text-[var(--color-text-primary)]"
            />
            <textarea
              rows={2}
              aria-label="Nota tática da simulação"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Explique a decisão alternativa testada..."
              className="w-full rounded border border-[var(--color-border-subtle)] bg-[var(--color-bg-canvas)] px-2.5 py-1.5 text-xs text-[var(--color-text-primary)]"
            />
            <div className="flex flex-wrap gap-1.5">
              <Button
                variant="primary"
                size="sm"
                className="flex-1"
                leftIcon={<Save className="h-3.5 w-3.5" />}
                onClick={() => void handleSave()}
              >
                Salvar cenário
              </Button>
              <Button
                variant="secondary"
                size="sm"
                leftIcon={<Copy className="h-3.5 w-3.5" />}
                onClick={() => void handleDuplicate()}
              >
                Duplicar
              </Button>
              {activeRevision && activeRevision.status !== "unavailable" && (
                <button
                  type="button"
                  aria-label="Criar novo cenário a partir da revisão ativa"
                  onClick={handleCreateFromActiveRevision}
                  className="inline-flex min-h-[36px] items-center justify-center rounded border border-[var(--color-border-subtle)] bg-[var(--color-bg-canvas)] px-2 text-xs text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {savedSimulations.length > 0 && (
            <div className="border-t border-[var(--color-border-subtle)] pt-2 space-y-1">
              <span className="font-mono text-[10px] uppercase text-[var(--color-text-muted)]">
                Cenários salvos ({savedSimulations.length})
              </span>
              <ul className="max-h-[110px] overflow-y-auto space-y-1">
                {savedSimulations.map((sim) => (
                  <li
                    key={sim.simulation_id}
                    className="flex items-center justify-between gap-1 rounded border border-[var(--color-border-subtle)] bg-[var(--color-bg-canvas)] px-2 py-1"
                  >
                    <button
                      type="button"
                      onClick={() => onSelectSimulation(sim)}
                      className={`truncate text-left text-[11px] flex-1 cursor-pointer ${
                        sim.simulation_id === currentSim.simulation_id
                          ? "font-semibold text-[var(--color-primary-text)]"
                          : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
                      }`}
                    >
                      {sim.scenario.title}
                    </button>
                    <button
                      type="button"
                      aria-label={`Excluir cenário ${sim.scenario.title}`}
                      onClick={() => void onDeleteSimulation(sim.simulation_id)}
                      className="text-[var(--color-text-muted)] hover:text-[var(--color-error)] cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
