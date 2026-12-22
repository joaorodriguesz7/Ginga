"use client";

import * as React from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Box,
  CheckCircle2,
  FlaskConical,
  Ruler,
  Snowflake,
  Trash2,
  UserPlus,
} from "lucide-react";
import type {
  AssistedDetection2D,
  EntityRole,
  FrameTimingPrecision,
  MissingObservation,
  MomentSpatialPlayer,
  MomentSpatialRevision,
  PitchReferenceCorrespondence,
  TeamId,
} from "@ginga/contracts";
import {
  assertSpatialScopeMatches,
  buildSpatialPlayerInputsFrom2D,
  computeUsefulVideoRect,
  correctSpatialPlayer,
  DEFAULT_REFERENCE_PITCH,
  measureSpatialPlayersDistance,
  pointToNormalizedVideo,
  projectSpatialPlayers,
  solveAndEvaluateMomentHomography,
  type SpatialPlayerInput,
  type SpatialScopeCheckTarget,
} from "@ginga/domain";
import { Badge, Button, Surface, useToast } from "@/design-system";
import { VisionCalibrationStep } from "./VisionCalibrationStep";
import { VisionFieldStage } from "./VisionFieldStage";
import type { TacticalFieldActorItem } from "./VisionField2DFallback";
import type { LoadedLocalClip } from "./VisionWorkspace";

type Field3DStep = "references" | "players" | "field";

export interface FrozenMomentSnapshot {
  momentId: string;
  cameraShotId: string;
  presentedTimeMs: number;
  frameIndex: number | null;
  timingPrecision: FrameTimingPrecision;
  frameIdentityHash: string | null;
  frameObjectUrl: string | null;
  reopenedWithoutConfirmation: boolean;
}

export interface VisionField3DWorkspaceProps {
  clip: LoadedLocalClip;
  frozenSnapshot: FrozenMomentSnapshot | null;
  assistedReviewed: readonly AssistedDetection2D[];
  missingObservations: readonly MissingObservation[];
  savedRevisions: readonly MomentSpatialRevision[];
  activeRevision: MomentSpatialRevision | null;
  onFreezeCurrentMoment: () => Promise<void>;
  onConfirmReopenedSnapshot: () => void;
  onSaveRevision: (revision: MomentSpatialRevision) => Promise<void>;
  onSelectRevision: (revision: MomentSpatialRevision) => void;
  onStartSimulationFromRevision: (revision: MomentSpatialRevision) => void;
  onReturnToVideo: () => void;
}

const TEAM_LABELS: Record<TeamId, string> = {
  team_a: "Time A",
  team_b: "Time B",
  goalkeeper: "Goleiro",
  referee: "Árbitro",
  unknown: "Desconhecida",
};

const TEAM_COLORS: Record<TeamId, string> = {
  team_a: "#2F6BFF",
  team_b: "#F59E0B",
  goalkeeper: "#10B981",
  referee: "#E2E8F0",
  unknown: "#94A3B8",
};

function formatTimecode(ms: number): string {
  const safe = Math.max(0, ms);
  const totalSec = Math.floor(safe / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  const tenths = Math.floor((safe % 1000) / 100);
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}.${tenths}`;
}

/**
 * Modo 02 — Campo 3D por momento:
 * Sequência curta "1. Referências → 2. Jogadores → 3. Campo" totalmente local (sem Python),
 * com revalidação de escopo, separação rigorosa entre ajuste e controle independente,
 * revisão dos pés/equipe/função e transição imutável para "Simular alternativa".
 */
export function VisionField3DWorkspace({
  clip,
  frozenSnapshot,
  assistedReviewed,
  missingObservations,
  savedRevisions,
  activeRevision,
  onFreezeCurrentMoment,
  onConfirmReopenedSnapshot,
  onSaveRevision,
  onSelectRevision,
  onStartSimulationFromRevision,
  onReturnToVideo,
}: VisionField3DWorkspaceProps) {
  const { pushToast } = useToast();

  const [step, setStep] = React.useState<Field3DStep>("references");
  const [correspondences, setCorrespondences] = React.useState<
    PitchReferenceCorrespondence[]
  >(() => activeRevision?.correspondences ?? []);
  const [leftGoalLabel, setLeftGoalLabel] = React.useState(
    activeRevision?.left_goal_label ?? "Gol esquerdo (x = 0 m)"
  );
  const [rightGoalLabel, setRightGoalLabel] = React.useState(
    activeRevision?.right_goal_label ?? "Gol direito (x = 105 m)"
  );
  const [scaleConfirmed, setScaleConfirmed] = React.useState(
    activeRevision?.quality.scale_confirmed_by_user ?? false
  );
  const [visualConfirmed, setVisualConfirmed] = React.useState(
    activeRevision?.quality.visual_overlay_confirmed ?? false
  );

  // Jogadores aceitos/manuais em revisão no passo 2
  const [playerInputs, setPlayerInputs] = React.useState<SpatialPlayerInput[]>(
    []
  );
  const [manualTeam, setManualTeam] = React.useState<TeamId>("team_a");
  const [manualRole, setManualRole] = React.useState<EntityRole>("player");
  const [adjustingFootKey, setAdjustingFootKey] = React.useState<string | null>(
    null
  );
  const [selectedPlayerKey, setSelectedPlayerKey] = React.useState<
    string | null
  >(null);
  const [secondaryPlayerKey, setSecondaryPlayerKey] = React.useState<
    string | null
  >(null);
  const [measureMode, setMeasureMode] = React.useState(false);
  const [fieldEntryNonce, setFieldEntryNonce] = React.useState(0);

  const openFieldStep = React.useCallback(() => {
    setFieldEntryNonce((n) => n + 1);
    setStep("field");
  }, []);

  const playersFrameRef = React.useRef<HTMLDivElement | null>(null);
  const syncedRevisionIdRef = React.useRef<string | null>(null);

  // Sincroniza quando uma revisão salva é selecionada ou alterada
  React.useEffect(() => {
    if (!activeRevision) return;
    if (syncedRevisionIdRef.current === activeRevision.revision_id) return;
    syncedRevisionIdRef.current = activeRevision.revision_id;

    setCorrespondences(activeRevision.correspondences);
    setLeftGoalLabel(activeRevision.left_goal_label);
    setRightGoalLabel(activeRevision.right_goal_label);
    setScaleConfirmed(activeRevision.quality.scale_confirmed_by_user);
    setVisualConfirmed(activeRevision.quality.visual_overlay_confirmed);
    setPlayerInputs(
      activeRevision.players.map((p) => ({
        local_player_key: p.local_player_key,
        source_detection_id: p.source_detection_id,
        source_track_id: p.source_track_id,
        team_id: p.team_id,
        role: p.role,
        label: p.label,
        origin: p.origin,
        foot_point_px: { ...p.foot_point_px },
        bbox_px: p.bbox_px ? { ...p.bbox_px } : null,
      }))
    );
  }, [activeRevision]);

  // Inicializa candidatos a partir das detecções 2D aceitas/corrigidas quando ainda não há lista
  React.useEffect(() => {
    if (!frozenSnapshot) return;
    if (playerInputs.length > 0) return;
    const from2d = buildSpatialPlayerInputsFrom2D({
      momentId: frozenSnapshot.momentId,
      detections2D: assistedReviewed,
    });
    if (from2d.length > 0) {
      setPlayerInputs(from2d);
    }
  }, [assistedReviewed, frozenSnapshot, playerInputs.length]);

  const solved = React.useMemo(
    () =>
      solveAndEvaluateMomentHomography({
        correspondences,
        scaleConfirmedByUser: scaleConfirmed,
        visualOverlayConfirmed: visualConfirmed,
        pitch: DEFAULT_REFERENCE_PITCH,
      }),
    [correspondences, scaleConfirmed, visualConfirmed]
  );

  // Escopo atual do momento congelado para checagem fail-closed
  const currentScopeTarget: SpatialScopeCheckTarget | null = React.useMemo(
    () =>
      frozenSnapshot
        ? {
            clip_id: clip.clipId,
            clip_fingerprint_hex: clip.fingerprint.sha256_prefix_hex,
            camera_shot_id: frozenSnapshot.cameraShotId,
            moment_id: frozenSnapshot.momentId,
            frame_index: frozenSnapshot.frameIndex,
            presented_time_ms: frozenSnapshot.presentedTimeMs,
            timing_precision: frozenSnapshot.timingPrecision,
            frame_identity_hash: frozenSnapshot.frameIdentityHash,
            reopenedWithoutConfirmation:
              frozenSnapshot.reopenedWithoutConfirmation,
          }
        : null,
    [clip.clipId, clip.fingerprint.sha256_prefix_hex, frozenSnapshot]
  );

  const activeRevisionScopeCheck = React.useMemo(() => {
    if (!activeRevision || !currentScopeTarget) return null;
    return assertSpatialScopeMatches(activeRevision.scope, currentScopeTarget);
  }, [activeRevision, currentScopeTarget]);

  const projectedPlayers: MomentSpatialPlayer[] = React.useMemo(
    () =>
      projectSpatialPlayers({
        inputs: playerInputs,
        revision: {
          status: solved.status,
          homography_img_to_pitch: solved.homographyImgToPitch,
          pitch: DEFAULT_REFERENCE_PITCH,
          quality: solved.quality,
        },
      }),
    [playerInputs, solved]
  );

  // Revisão atual em construção (ou salva) usada no Passo 3
  const draftRevision: MomentSpatialRevision | null = React.useMemo(() => {
    if (!frozenSnapshot) return null;
    const nowIso = new Date().toISOString();
    const revId =
      activeRevision &&
      activeRevisionScopeCheck?.compatible &&
      activeRevision.correspondences.length === correspondences.length
        ? activeRevision.revision_id
        : `rev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

    return {
      schema_version: "1.3.0",
      revision_id: revId,
      created_at_utc: activeRevision?.created_at_utc ?? nowIso,
      updated_at_utc: nowIso,
      scope: {
        clip_id: clip.clipId,
        clip_fingerprint_hex: clip.fingerprint.sha256_prefix_hex,
        camera_shot_id: frozenSnapshot.cameraShotId,
        moment_id: frozenSnapshot.momentId,
        revision_id: revId,
        frame_index: frozenSnapshot.frameIndex,
        presented_time_ms: frozenSnapshot.presentedTimeMs,
        timing_precision: frozenSnapshot.timingPrecision,
        frame_identity_hash: frozenSnapshot.frameIdentityHash,
        requires_reconfirmation_on_reopen:
          frozenSnapshot.frameIndex === null ||
          frozenSnapshot.timingPrecision === "approximate",
      },
      pitch: DEFAULT_REFERENCE_PITCH,
      left_goal_label: leftGoalLabel,
      right_goal_label: rightGoalLabel,
      status: solved.status,
      homography_img_to_pitch: solved.homographyImgToPitch,
      homography_pitch_to_img: solved.homographyPitchToImg,
      correspondences,
      quality: solved.quality,
      players: projectedPlayers,
      missing_observations: [...missingObservations],
      spatial_correction_history:
        activeRevision?.spatial_correction_history ?? [],
      invalidated_reason: solved.failureReason,
    };
  }, [
    activeRevision,
    activeRevisionScopeCheck?.compatible,
    clip.clipId,
    clip.fingerprint.sha256_prefix_hex,
    correspondences,
    frozenSnapshot,
    leftGoalLabel,
    missingObservations,
    projectedPlayers,
    rightGoalLabel,
    solved,
  ]);

  const persistCurrentRevision = async (
    forceNewRevisionId = false
  ): Promise<MomentSpatialRevision | null> => {
    if (!draftRevision) return null;
    const revId = forceNewRevisionId
      ? `rev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`
      : draftRevision.revision_id;

    const toSave: MomentSpatialRevision = {
      ...draftRevision,
      revision_id: revId,
      scope: {
        ...draftRevision.scope,
        revision_id: revId,
      },
    };
    syncedRevisionIdRef.current = revId;
    await onSaveRevision(toSave);
    return toSave;
  };

  const handleClickPlayersFrame = (e: React.PointerEvent<SVGSVGElement>) => {
    const el = playersFrameRef.current;
    if (!el || !frozenSnapshot) return;
    const box = el.getBoundingClientRect();
    const rect = computeUsefulVideoRect(
      box.width,
      box.height,
      clip.width,
      clip.height
    );
    const norm = pointToNormalizedVideo(
      e.clientX - box.left,
      e.clientY - box.top,
      rect,
      false
    );
    if (!norm) return;

    const footPx = {
      x: Number((norm.x * clip.width).toFixed(1)),
      y: Number((norm.y * clip.height).toFixed(1)),
    };

    if (adjustingFootKey) {
      // Ajusta contato dos pés de um atleta existente
      setPlayerInputs((prev) =>
        prev.map((p) =>
          p.local_player_key === adjustingFootKey
            ? { ...p, foot_point_px: footPx, origin: "corrected_detection" }
            : p
        )
      );
      if (activeRevision && activeRevision.players.some((p) => p.local_player_key === adjustingFootKey)) {
        const updated = correctSpatialPlayer({
          revision: activeRevision,
          localPlayerKey: adjustingFootKey,
          newFootPointPx: footPx,
          reason: "Contato com o chão (pés) corrigido manualmente no quadro",
          correctionId: `scorr_${Date.now().toString(36)}`,
        });
        void onSaveRevision(updated);
      }
      setAdjustingFootKey(null);
      return;
    }

    // Marcação manual explícita de atleta visível sobre o gramado
    const nextNum = playerInputs.length + 1;
    const key = `man_${frozenSnapshot.momentId}_${Date.now().toString(36)}_${nextNum}`;
    const newItem: SpatialPlayerInput = {
      local_player_key: key,
      source_detection_id: null,
      source_track_id: null,
      team_id: manualTeam,
      role: manualRole,
      label: `M${nextNum}`,
      origin: "manual_placement",
      foot_point_px: footPx,
      bbox_px: null,
    };
    setPlayerInputs((prev) => [...prev, newItem]);
    setSelectedPlayerKey(key);
  };

  const handleImportAccepted2D = () => {
    if (!frozenSnapshot) return;
    const imported = buildSpatialPlayerInputsFrom2D({
      momentId: frozenSnapshot.momentId,
      detections2D: assistedReviewed,
      existingManualPlayers: playerInputs.filter(
        (p) => p.origin === "manual_placement"
      ),
    });
    setPlayerInputs(imported);
    pushToast({
      title: "Sugestões aceitas sincronizadas",
      description: `${imported.length} atleta(s) pronto(s) para revisão espacial.`,
      tone: "info",
    });
  };

  const projectableActors: TacticalFieldActorItem[] = React.useMemo(
    () =>
      projectedPlayers
        .filter(
          (p): p is MomentSpatialPlayer & { position_pitch_m: NonNullable<MomentSpatialPlayer["position_pitch_m"]> } =>
            p.position_source !== "unavailable" && p.position_pitch_m !== null
        )
        .map((p) => ({
          id: p.local_player_key,
          label: p.label,
          team_id: p.team_id,
          position_pitch_m: p.position_pitch_m,
          position_source: p.position_source,
          in_supported_area: p.in_supported_area,
        })),
    [projectedPlayers]
  );

  const metricDistance = React.useMemo(() => {
    if (!measureMode || !draftRevision || !selectedPlayerKey || !secondaryPlayerKey) {
      return null;
    }
    return measureSpatialPlayersDistance({
      revision: draftRevision,
      fromLocalKey: selectedPlayerKey,
      toLocalKey: secondaryPlayerKey,
      currentScope: currentScopeTarget ?? undefined,
    });
  }, [
    currentScopeTarget,
    draftRevision,
    measureMode,
    secondaryPlayerKey,
    selectedPlayerKey,
  ]);

  // Caso ainda não haja momento congelado, oferece congelamento direto
  if (!frozenSnapshot) {
    return (
      <Surface
        elevation="surface"
        padding="lg"
        className="flex flex-col items-center justify-center gap-4 text-center min-h-[340px]"
      >
        <div className="flex h-12 w-12 items-center justify-center rounded-full border border-[var(--color-primary-text)]/40 bg-[var(--color-primary-soft)] text-[var(--color-primary-text)]">
          <Box className="h-6 w-6" />
        </div>
        <div className="max-w-lg space-y-1.5">
          <h2 className="font-display text-lg font-bold text-[var(--color-text-primary)]">
            Campo 3D assistido por momento
          </h2>
          <p className="text-xs leading-relaxed text-[var(--color-text-secondary)]">
            Congele o instante atual de <strong>{clip.displayName}</strong> para
            marcar referências do gramado (105 × 68 m), revisar os atletas
            visíveis e explorar a projeção tática 2,5D no campo — 100% local,
            inclusive com o motor Python desligado.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <Button
            variant="primary"
            size="lg"
            leftIcon={<Snowflake className="h-4 w-4" />}
            onClick={() => void onFreezeCurrentMoment()}
          >
            Congelar este instante
          </Button>
          <Button variant="ghost" size="md" onClick={onReturnToVideo}>
            Voltar ao Modo Vídeo
          </Button>
        </div>
      </Surface>
    );
  }

  const vbW = 1000;
  const vbH = Math.max(
    100,
    Math.round(1000 * (clip.height / Math.max(1, clip.width)))
  );

  return (
    <div className="flex flex-col gap-3">
      {/* Cabeçalho da sequência curta: Referências → Jogadores → Campo */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="accent">Momento original</Badge>
          <span className="font-mono text-xs text-[var(--color-text-primary)]">
            {formatTimecode(frozenSnapshot.presentedTimeMs)}
          </span>
          <span className="font-mono text-[10px] text-[var(--color-text-muted)]">
            ·{" "}
            {frozenSnapshot.frameIndex !== null
              ? `Quadro #${frozenSnapshot.frameIndex}`
              : "Sem índice confirmado (tempo aproximado)"}
            {" · "}
            {frozenSnapshot.cameraShotId}
          </span>
        </div>

        <nav
          aria-label="Etapas do Campo 3D"
          className="inline-flex flex-wrap items-center gap-1 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-bg-canvas)] p-0.5"
        >
          {(
            [
              { id: "references", label: "1. Referências" },
              {
                id: "players",
                label: `2. Jogadores (${playerInputs.length})`,
                disabled: solved.status === "unavailable" || !visualConfirmed,
              },
              {
                id: "field",
                label: "3. Campo",
                disabled: solved.status === "unavailable" || !visualConfirmed,
              },
            ] as const
          ).map((item) => {
            const active = step === item.id;
            const disabled = "disabled" in item ? Boolean(item.disabled) : false;
            return (
              <button
                key={item.id}
                type="button"
                disabled={disabled}
                aria-current={active ? "step" : undefined}
                onClick={() => {
                  if (item.id === "field") {
                    openFieldStep();
                  } else {
                    setStep(item.id);
                  }
                }}
                className={`min-h-[36px] rounded-[6px] px-2.5 text-xs font-semibold transition-colors ${
                  disabled
                    ? "cursor-not-allowed opacity-40 text-[var(--color-text-muted)]"
                    : active
                      ? "cursor-pointer bg-[var(--color-primary)] text-white"
                      : "cursor-pointer text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <Button
          variant="ghost"
          size="sm"
          leftIcon={<ArrowLeft className="h-3.5 w-3.5" />}
          onClick={onReturnToVideo}
        >
          Vídeo
        </Button>
      </div>

      {/* Aviso de reconfirmação obrigatória (tempo aproximado reaberto) ou escopo incompatível */}
      {activeRevisionScopeCheck && !activeRevisionScopeCheck.compatible && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-warning-border)] bg-[var(--color-warning-soft)] px-3.5 py-2.5 text-xs text-[var(--color-warning)]"
        >
          <div className="flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{activeRevisionScopeCheck.reason}</span>
          </div>
          {activeRevisionScopeCheck.requiresReconfirmation && (
            <Button
              variant="secondary"
              size="sm"
              onClick={onConfirmReopenedSnapshot}
            >
              Reconfirmar este quadro
            </Button>
          )}
        </div>
      )}

      {/* Passo 1: Referências do gramado */}
      {step === "references" && (
        <VisionCalibrationStep
          frozenFrameUrl={frozenSnapshot.frameObjectUrl}
          videoWidth={clip.width}
          videoHeight={clip.height}
          correspondences={correspondences}
          solved={solved}
          leftGoalLabel={leftGoalLabel}
          rightGoalLabel={rightGoalLabel}
          scaleConfirmedByUser={scaleConfirmed}
          visualOverlayConfirmed={visualConfirmed}
          onChangeGoalLabels={(l, r) => {
            setLeftGoalLabel(l);
            setRightGoalLabel(r);
          }}
          onChangeCorrespondences={setCorrespondences}
          onToggleScaleConfirmed={setScaleConfirmed}
          onToggleVisualOverlayConfirmed={setVisualConfirmed}
          onProceedToPlayers={() => {
            void persistCurrentRevision(false);
            setStep("players");
          }}
          onBackToVideo={onReturnToVideo}
        />
      )}

      {/* Passo 2: Revisar jogadores visíveis (contato com o chão, equipe e função) */}
      {step === "players" && (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
          <div className="lg:col-span-7 flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] px-3 py-2 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[var(--color-text-secondary)]">
                  {adjustingFootKey
                    ? "Clique nos PÉS do atleta selecionado para ajustar:"
                    : "Clique nos pés de um atleta visível para adicionar:"}
                </span>
                <select
                  aria-label="Equipe da próxima marcação manual"
                  value={manualTeam}
                  onChange={(e) => setManualTeam(e.target.value as TeamId)}
                  className="min-h-[34px] rounded border border-[var(--color-border-subtle)] bg-[var(--color-bg-canvas)] px-2 text-xs text-[var(--color-text-primary)]"
                >
                  <option value="team_a">Time A</option>
                  <option value="team_b">Time B</option>
                  <option value="goalkeeper">Goleiro</option>
                  <option value="referee">Árbitro</option>
                  <option value="unknown">Desconhecida</option>
                </select>
                <select
                  aria-label="Função da próxima marcação manual"
                  value={manualRole}
                  onChange={(e) => setManualRole(e.target.value as EntityRole)}
                  className="min-h-[34px] rounded border border-[var(--color-border-subtle)] bg-[var(--color-bg-canvas)] px-2 text-xs text-[var(--color-text-primary)]"
                >
                  <option value="player">Linha</option>
                  <option value="goalkeeper">Goleiro</option>
                  <option value="referee">Árbitro</option>
                  <option value="unknown">Indefinida</option>
                </select>
              </div>
              {assistedReviewed.length > 0 && (
                <Button
                  variant="secondary"
                  size="sm"
                  leftIcon={<UserPlus className="h-3.5 w-3.5" />}
                  onClick={handleImportAccepted2D}
                >
                  Sincronizar aceitos 2D
                </Button>
              )}
            </div>

            <div
              ref={playersFrameRef}
              className="relative aspect-video overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-black"
            >
              {frozenSnapshot.frameObjectUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={frozenSnapshot.frameObjectUrl}
                  alt="Quadro congelado para revisão de atletas"
                  className="h-full w-full object-contain pointer-events-none select-none"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-xs text-[var(--color-text-muted)]">
                  Clique sobre o quadro para posicionar os pés dos atletas
                  visíveis ({clip.width}×{clip.height}).
                </div>
              )}

              <svg
                data-vision-players-svg="frame"
                viewBox={`0 0 ${vbW} ${vbH}`}
                preserveAspectRatio="none"
                onPointerDown={handleClickPlayersFrame}
                className="absolute inset-0 h-full w-full cursor-crosshair touch-none"
                role="application"
                aria-label="Marcar ou corrigir pés dos atletas sobre o quadro congelado"
              >
                {projectedPlayers.map((p) => {
                  const cx = (p.foot_point_px.x / clip.width) * vbW;
                  const cy = (p.foot_point_px.y / clip.height) * vbH;
                  const isSel = p.local_player_key === selectedPlayerKey;
                  const unavailable = p.position_source === "unavailable";
                  return (
                    <g
                      key={p.local_player_key}
                      onPointerDown={(ev) => {
                        ev.stopPropagation();
                        setSelectedPlayerKey(p.local_player_key);
                      }}
                      className="cursor-pointer"
                    >
                      <circle
                        cx={cx}
                        cy={cy}
                        r={isSel ? 9 : 6.5}
                        fill={unavailable ? "#EF4444" : TEAM_COLORS[p.team_id]}
                        stroke={isSel ? "#00D1FF" : "#FFFFFF"}
                        strokeWidth={isSel ? 2.5 : 1.5}
                      />
                      <text
                        x={cx + 9}
                        y={cy + 4}
                        fill="#F8FAFC"
                        fontSize={11}
                        fontFamily="monospace"
                        fontWeight={700}
                        paintOrder="stroke"
                        stroke="#0B0E14"
                        strokeWidth={3}
                      >
                        {p.label}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-col gap-2.5 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--color-primary-text)]">
                Atletas revisados ({projectedPlayers.length} ·{" "}
                {projectableActors.length} projetáveis)
              </span>
              <span className="font-mono text-[10px] text-[var(--color-text-muted)]">
                Sem completar 22 jogadores
              </span>
            </div>

            {projectedPlayers.length === 0 ? (
              <p className="rounded border border-dashed border-[var(--color-border-subtle)] p-3 text-xs text-[var(--color-text-secondary)]">
                Clique nos pés de cada atleta visível sobre o quadro (ou aceite
                sugestões na aba Assistência IA). Nunca inventamos atletas
                ausentes nem projetamos bola aérea no chão.
              </p>
            ) : (
              <ul className="max-h-[340px] overflow-y-auto space-y-1.5">
                {projectedPlayers.map((p) => {
                  const sel = p.local_player_key === selectedPlayerKey;
                  return (
                    <li
                      key={p.local_player_key}
                      className={`flex flex-col gap-1.5 rounded border p-2 text-xs ${
                        sel
                          ? "border-[var(--color-accent)] bg-[var(--color-accent-soft)]"
                          : "border-[var(--color-border-subtle)] bg-[var(--color-bg-canvas)]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSelectedPlayerKey(p.local_player_key)}
                          className="inline-flex items-center gap-1.5 font-semibold text-[var(--color-text-primary)] cursor-pointer"
                        >
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: TEAM_COLORS[p.team_id] }}
                          />
                          <span>{p.label}</span>
                          {!p.source_track_id && (
                            <span className="font-mono text-[10px] text-[var(--color-text-muted)]">
                              (local)
                            </span>
                          )}
                        </button>
                        <span className="font-mono text-[10px] text-[var(--color-text-secondary)]">
                          {p.position_pitch_m
                            ? `${p.position_pitch_m.x.toFixed(1)} m, ${p.position_pitch_m.y.toFixed(1)} m`
                            : "Indisponível"}
                        </span>
                      </div>

                      {p.uncertainty_reason && (
                        <p className="text-[10px] text-[var(--color-warning)]">
                          {p.uncertainty_reason}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-1">
                        <select
                          aria-label={`Equipe espacial de ${p.label}`}
                          value={p.team_id}
                          onChange={(e) =>
                            setPlayerInputs((prev) =>
                              prev.map((item) =>
                                item.local_player_key === p.local_player_key
                                  ? {
                                      ...item,
                                      team_id: e.target.value as TeamId,
                                    }
                                  : item
                              )
                            )
                          }
                          className="min-h-[30px] rounded border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] px-1.5 text-[11px] text-[var(--color-text-primary)]"
                        >
                          <option value="team_a">Time A</option>
                          <option value="team_b">Time B</option>
                          <option value="goalkeeper">Goleiro</option>
                          <option value="referee">Árbitro</option>
                          <option value="unknown">Desconhecida</option>
                        </select>
                        <button
                          type="button"
                          onClick={() =>
                            setAdjustingFootKey(
                              adjustingFootKey === p.local_player_key
                                ? null
                                : p.local_player_key
                            )
                          }
                          className={`min-h-[30px] rounded border px-2 text-[10px] cursor-pointer ${
                            adjustingFootKey === p.local_player_key
                              ? "border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-text-primary)]"
                              : "border-[var(--color-border-subtle)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
                          }`}
                        >
                          {adjustingFootKey === p.local_player_key
                            ? "Clique nos pés..."
                            : "Corrigir pés"}
                        </button>
                        <button
                          type="button"
                          aria-label={`Omitir atleta ${p.label}`}
                          onClick={() =>
                            setPlayerInputs((prev) =>
                              prev.filter(
                                (item) =>
                                  item.local_player_key !== p.local_player_key
                              )
                            )
                          }
                          className="inline-flex min-h-[30px] items-center gap-1 rounded border border-[var(--color-error-border)] bg-[var(--color-error-soft)] px-2 text-[10px] text-[var(--color-error)] cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" />
                          Omitir
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}

            {missingObservations.length > 0 && (
              <p className="text-[10px] text-[var(--color-text-muted)]">
                Observações ausentes preservadas: {missingObservations.length}{" "}
                (nunca convertidas em coordenadas).
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-1 mt-auto">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setStep("references")}
              >
                ← Referências
              </Button>
              <Button
                variant="primary"
                size="md"
                className="flex-1"
                leftIcon={<ArrowRight className="h-4 w-4" />}
                onClick={async () => {
                  await persistCurrentRevision(false);
                  openFieldStep();
                }}
              >
                Abrir Campo 3D ({projectableActors.length})
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Passo 3: Cena 3D / Fallback 2D, Medição condicionada e Simular alternativa */}
      {step === "field" && draftRevision && (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
          <div className="lg:col-span-8 flex flex-col gap-2">
            {/* Identificação permanente de Momento original + aviso se degradado */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] px-3 py-2 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="accent">Momento original</Badge>
                {draftRevision.status === "degraded" ? (
                  <Badge tone="warning">
                    Posição estimada · Medições em metros bloqueadas
                  </Badge>
                ) : (
                  <Badge tone="success">
                    Geometria + escala + controle validados
                  </Badge>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  aria-pressed={measureMode}
                  onClick={() => {
                    setMeasureMode((v) => !v);
                    setSecondaryPlayerKey(null);
                  }}
                  className={`inline-flex min-h-[34px] items-center gap-1 rounded border px-2.5 text-xs font-medium cursor-pointer ${
                    measureMode
                      ? "border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-text-primary)]"
                      : "border-[var(--color-border-subtle)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
                  }`}
                >
                  <Ruler className="h-3.5 w-3.5" />
                  <span>Medir distância</span>
                </button>
                <Button
                  variant="primary"
                  size="sm"
                  disabled={projectableActors.length < 1}
                  leftIcon={<FlaskConical className="h-3.5 w-3.5" />}
                  onClick={async () => {
                    const saved = await persistCurrentRevision(false);
                    if (saved) onStartSimulationFromRevision(saved);
                  }}
                >
                  Simular alternativa
                </Button>
              </div>
            </div>

            {measureMode && (
              <div
                role="status"
                className={`rounded-[var(--radius-md)] border px-3 py-2 text-xs ${
                  metricDistance?.allowed
                    ? "border-[var(--color-success-border)] bg-[var(--color-success-soft)] text-[var(--color-success)]"
                    : "border-[var(--color-warning-border)] bg-[var(--color-warning-soft)] text-[var(--color-warning)]"
                }`}
              >
                {metricDistance ? (
                  metricDistance.allowed && metricDistance.distance_m !== null ? (
                    <span>
                      Distância estimada no plano (105 × 68 m):{" "}
                      <strong className="font-mono">
                        {metricDistance.distance_m.toFixed(2)} m
                      </strong>
                    </span>
                  ) : (
                    <span>{metricDistance.reason}</span>
                  )
                ) : (
                  <span>
                    Selecione dois atletas no campo ou na lista lateral para
                    verificar a medição de distância.
                  </span>
                )}
              </div>
            )}

            <VisionFieldStage
              actors={projectableActors}
              selectedActorId={selectedPlayerKey}
              secondaryActorId={measureMode ? secondaryPlayerKey : null}
              onSelectActor={(id) => {
                if (measureMode && selectedPlayerKey && selectedPlayerKey !== id) {
                  setSecondaryPlayerKey(id);
                } else {
                  setSelectedPlayerKey(id);
                }
              }}
              supportBoundsM={draftRevision.quality.support_bounds_m}
              calibrationStatus={draftRevision.status}
              leftGoalLabel={draftRevision.left_goal_label}
              rightGoalLabel={draftRevision.right_goal_label}
              measuredDistanceM={
                metricDistance?.allowed ? metricDistance.distance_m : null
              }
              entryTransition={{
                nonce: fieldEntryNonce,
                frozenFrameUrl: frozenSnapshot.frameObjectUrl,
                videoWidth: clip.width,
                videoHeight: clip.height,
                correspondences: draftRevision.correspondences,
                homographyPitchToImg: draftRevision.homography_pitch_to_img,
              }}
            />
          </div>

          {/* Painel direito: seleção vinculada, miniatura do vídeo e revisões salvas */}
          <div className="lg:col-span-4 flex flex-col gap-2.5 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] p-3">
            {frozenSnapshot.frameObjectUrl && (
              <div className="relative aspect-video overflow-hidden rounded border border-[var(--color-border-subtle)] bg-black">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={frozenSnapshot.frameObjectUrl}
                  alt="Referência do vídeo vinculada ao Campo 3D"
                  className="h-full w-full object-contain"
                />
                {selectedPlayerKey &&
                  (() => {
                    const sp = projectedPlayers.find(
                      (p) => p.local_player_key === selectedPlayerKey
                    );
                    if (!sp) return null;
                    return (
                      <div
                        style={{
                          left: `${(sp.foot_point_px.x / clip.width) * 100}%`,
                          top: `${(sp.foot_point_px.y / clip.height) * 100}%`,
                        }}
                        className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 h-4 w-4 rounded-full border-2 border-[var(--color-accent)] bg-[#00D1FF]/30"
                      />
                    );
                  })()}
              </div>
            )}

            <div className="flex items-center justify-between text-xs">
              <span className="font-mono text-[10px] uppercase text-[var(--color-text-muted)]">
                Atletas no campo ({projectableActors.length})
              </span>
              <button
                type="button"
                onClick={() => setStep("players")}
                className="text-[11px] text-[var(--color-primary-text)] hover:underline cursor-pointer"
              >
                Editar atletas
              </button>
            </div>

            <ul className="max-h-[180px] overflow-y-auto space-y-1">
              {projectedPlayers.map((p) => {
                const isPrimary = p.local_player_key === selectedPlayerKey;
                const isSecond =
                  measureMode && p.local_player_key === secondaryPlayerKey;
                return (
                  <li key={p.local_player_key}>
                    <button
                      type="button"
                      onClick={() => {
                        if (
                          measureMode &&
                          selectedPlayerKey &&
                          selectedPlayerKey !== p.local_player_key
                        ) {
                          setSecondaryPlayerKey(p.local_player_key);
                        } else {
                          setSelectedPlayerKey(p.local_player_key);
                        }
                      }}
                      className={`flex w-full items-center justify-between rounded border px-2 py-1.5 text-xs cursor-pointer ${
                        isPrimary || isSecond
                          ? "border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-text-primary)]"
                          : "border-[var(--color-border-subtle)] bg-[var(--color-bg-canvas)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: TEAM_COLORS[p.team_id] }}
                        />
                        <strong>{p.label}</strong>
                        <span className="text-[10px] text-[var(--color-text-muted)]">
                          {TEAM_LABELS[p.team_id]}
                        </span>
                      </span>
                      <span className="font-mono text-[10px]">
                        {p.position_source === "unavailable"
                          ? "Fora/Indisp."
                          : p.position_source === "estimated"
                            ? "Estimado"
                            : "Confirmado"}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>

            <div className="flex flex-wrap gap-1.5 border-t border-[var(--color-border-subtle)] pt-2">
              <Button
                variant="secondary"
                size="sm"
                fullWidth
                leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                onClick={async () => {
                  const saved = await persistCurrentRevision(true);
                  if (saved) {
                    pushToast({
                      title: "Nova revisão espacial salva",
                      description:
                        "Cenários simulados anteriores permanecem preservados na revisão em que foram criados.",
                      tone: "success",
                    });
                  }
                }}
              >
                Salvar nova revisão espacial
              </Button>
            </div>

            {savedRevisions.length > 0 && (
              <div className="border-t border-[var(--color-border-subtle)] pt-2 space-y-1">
                <span className="font-mono text-[10px] uppercase text-[var(--color-text-muted)]">
                  Revisões deste clipe ({savedRevisions.length})
                </span>
                <ul className="max-h-[96px] overflow-y-auto space-y-1">
                  {savedRevisions.map((rev) => (
                    <li key={rev.revision_id}>
                      <button
                        type="button"
                        onClick={() => onSelectRevision(rev)}
                        className={`flex w-full items-center justify-between rounded border px-2 py-1 text-[10px] font-mono cursor-pointer ${
                          activeRevision?.revision_id === rev.revision_id
                            ? "border-[var(--color-primary-text)] bg-[var(--color-primary-soft)] text-[var(--color-text-primary)]"
                            : "border-[var(--color-border-subtle)] bg-[var(--color-bg-canvas)] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]"
                        }`}
                      >
                        <span>
                          {rev.revision_id.slice(0, 10)} ·{" "}
                          {formatTimecode(rev.scope.presented_time_ms)}
                        </span>
                        <span>{rev.status}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
