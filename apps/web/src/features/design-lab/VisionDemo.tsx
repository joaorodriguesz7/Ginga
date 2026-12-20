"use client";

import * as React from "react";
import { AlertTriangle, CameraOff, Eye, FlaskConical } from "lucide-react";
import type { AnalyzedMoment } from "@ginga/contracts";
import {
  addSimulatedPass,
  createSimulationFromMoment,
  invalidateCalibrationOnCameraChange,
  measureDistanceMeters,
  moveSimulatedActor,
} from "@ginga/domain";
import {
  Badge,
  Button,
  ConfidenceIndicator,
  ObservationStatus,
  Pitch2D,
  SegmentedControl,
  SimulationBadge,
  Surface,
  TacticalMarker,
  TeamIndicator,
} from "@/design-system";

const SAMPLE_ANALYZED_MOMENT: AnalyzedMoment = {
  schema_version: "1.1.0",
  moment_id: "demo_mom_210",
  clip_id: "demo_clip_01",
  camera_shot_id: "shot_broadcast_main",
  frame_index: 210,
  timestamp_ms: 7000,
  pitch: { length_m: 105, width_m: 68, origin: "top_left" },
  calibration: {
    scope: {
      clip_id: "demo_clip_01",
      camera_shot_id: "shot_broadcast_main",
      moment_id: "demo_mom_210",
      frame_index: 210,
      timestamp_ms: 7000,
    },
    status: "valid",
    homography_img_to_pitch: [
      [0.05, 0, 0],
      [0, 0.05, 0],
      [0, 0, 1],
    ],
    reprojection_error_m: 0.2,
    scale_validated: true,
    geometry_validated: true,
    correspondences: [
      { landmark_id: "left_top_corner", image_px: { x: 588, y: 286 }, pitch_m: { x: 0, y: 0 }, confirmed_by_user: true },
      { landmark_id: "left_penalty_top_corner", image_px: { x: 1072, y: 386 }, pitch_m: { x: 16.5, y: 13.84 }, confirmed_by_user: true },
      { landmark_id: "left_penalty_bottom_corner", image_px: { x: 752, y: 777 }, pitch_m: { x: 16.5, y: 54.16 }, confirmed_by_user: true },
      { landmark_id: "left_penalty_arc_top", image_px: { x: 805, y: 467 }, pitch_m: { x: 16.5, y: 26.69 }, confirmed_by_user: true },
    ],
    invalidated_reason: null,
  },
  players: [
    {
      track_id: "trk_010",
      role: "player",
      team_id: "team_a",
      team_confidence: 0.94,
      team_source: "auto",
      detection_confidence: 0.91,
      bbox_px: { x1: 600, y1: 420, x2: 650, y2: 540 },
      foot_point_px: { x: 625, y: 540 },
      position_pitch_m: { x: 34.5, y: 41.0 },
      position_source: "observed",
      availability_reason: null,
    },
    {
      track_id: "trk_009",
      role: "player",
      team_id: "team_a",
      team_confidence: 0.92,
      team_source: "auto",
      detection_confidence: 0.89,
      bbox_px: { x1: 420, y1: 350, x2: 470, y2: 470 },
      foot_point_px: { x: 445, y: 470 },
      position_pitch_m: { x: 20.5, y: 36.0 },
      position_source: "observed",
      availability_reason: null,
    },
    {
      track_id: "trk_007",
      role: "player",
      team_id: "team_a",
      team_confidence: 0.9,
      team_source: "auto",
      detection_confidence: 0.87,
      bbox_px: { x1: 710, y1: 280, x2: 755, y2: 390 },
      foot_point_px: { x: 732, y: 390 },
      position_pitch_m: { x: 29.0, y: 18.0 },
      position_source: "observed",
      availability_reason: null,
    },
    {
      track_id: "trk_004",
      role: "player",
      team_id: "team_b",
      team_confidence: 0.95,
      team_source: "auto",
      detection_confidence: 0.9,
      bbox_px: { x1: 460, y1: 370, x2: 505, y2: 485 },
      foot_point_px: { x: 482, y: 485 },
      position_pitch_m: { x: 18.0, y: 30.0 },
      position_source: "observed",
      availability_reason: null,
    },
    {
      track_id: "trk_005",
      role: "player",
      team_id: "team_b",
      team_confidence: 0.93,
      team_source: "auto",
      detection_confidence: 0.88,
      bbox_px: { x1: 520, y1: 440, x2: 565, y2: 560 },
      foot_point_px: { x: 542, y: 560 },
      position_pitch_m: { x: 24.0, y: 46.5 },
      position_source: "observed",
      availability_reason: null,
    },
    {
      track_id: "trk_001",
      role: "goalkeeper",
      team_id: "goalkeeper",
      team_confidence: 0.96,
      team_source: "auto",
      detection_confidence: 0.92,
      bbox_px: { x1: 250, y1: 410, x2: 295, y2: 520 },
      foot_point_px: { x: 272, y: 520 },
      position_pitch_m: { x: 4.5, y: 34.0 },
      position_source: "observed",
      availability_reason: null,
    },
  ],
  missing_observations: [
    {
      track_id: "trk_011",
      last_seen_frame: 196,
      frames_missing: 14,
      reason: "out_of_frame_or_occluded",
    },
  ],
  correction_history: [],
};

export function VisionDemo() {
  const [viewMode, setViewMode] = React.useState<"original" | "simulation">("original");
  const [cameraCutActive, setCameraCutActive] = React.useState(false);

  // Calibração efetiva: troca de câmera dispara política fail-closed real do domínio
  const effectiveCalibration = React.useMemo(
    () =>
      cameraCutActive
        ? invalidateCalibrationOnCameraChange(
            SAMPLE_ANALYZED_MOMENT.calibration,
            "shot_closeup_replay"
          )
        : SAMPLE_ANALYZED_MOMENT.calibration,
    [cameraCutActive]
  );

  // Cenário simulado derivado de forma imutável usando @ginga/domain (nunca altera SAMPLE_ANALYZED_MOMENT)
  const simulation = React.useMemo(() => {
    const base = createSimulationFromMoment({
      moment: SAMPLE_ANALYZED_MOMENT,
      scenarioId: "sim_demo_infiltracao",
      title: "Infiltração diagonal às costas do lateral",
      hypothesisNote: "Hipótese alternativa sem alteração dos dados originais.",
    });
    const moved7 = moveSimulatedActor({
      scenario: base,
      actorId: "sim_trk_007",
      targetPitchM: { x: 14.5, y: 17.0 },
    });
    return addSimulatedPass(moved7, {
      pass_id: "pass_demo_1",
      from_actor_id: "sim_trk_010",
      to_pitch_m: { x: 14.5, y: 17.0 },
      style: "through_ball",
    });
  }, []);

  // Medição métrica validada pela Regra 5 do domínio
  const carrierToStriker = React.useMemo(
    () =>
      measureDistanceMeters({
        from: SAMPLE_ANALYZED_MOMENT.players[0]!,
        to: SAMPLE_ANALYZED_MOMENT.players[1]!,
        calibration: effectiveCalibration,
        targetScope: SAMPLE_ANALYZED_MOMENT.calibration.scope,
      }),
    [effectiveCalibration]
  );

  const isUnavailable = effectiveCalibration.status === "unavailable";

  return (
    <Surface elevation="surface" padding="md" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="font-mono text-[11px] uppercase tracking-[var(--tracking-widest)] text-[var(--color-primary-text)]">
            Demonstração B · Vision (Modos 02 & 03)
          </span>
          <h3 className="text-lg font-semibold text-[var(--color-text-primary)]">
            Momento Calibrado vs Hipótese Simulada
          </h3>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge tone="neutral">EXEMPLO DE DOMÍNIO</Badge>
          {viewMode === "simulation" && !isUnavailable && <SimulationBadge />}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <SegmentedControl
          ariaLabel="Modo de visualização do momento"
          value={viewMode}
          onChange={setViewMode}
          options={[
            { value: "original", label: "Original (Observado)", icon: <Eye className="h-3.5 w-3.5" /> },
            { value: "simulation", label: "Hipótese Simulada", icon: <FlaskConical className="h-3.5 w-3.5" /> },
          ]}
        />

        <Button
          size="sm"
          variant={cameraCutActive ? "danger" : "secondary"}
          leftIcon={<CameraOff className="h-3.5 w-3.5" />}
          onClick={() => setCameraCutActive((v) => !v)}
        >
          {cameraCutActive ? "Restaurar calibração" : "Simular troca de câmera"}
        </Button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-md)] bg-[var(--color-bg-canvas)] border border-[var(--color-border-subtle)] px-3 py-2">
        <div className="flex flex-wrap items-center gap-2">
          <ObservationStatus source={isUnavailable ? "unavailable" : "observed"} />
          <Badge tone={isUnavailable ? "error" : "success"} dot>
            CAL: {effectiveCalibration.status.toUpperCase()}
          </Badge>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs font-mono">
          <span className="text-[var(--color-text-secondary)]">
            Dist. #10→#09:{" "}
            <strong className="text-[var(--color-text-primary)] tabular-nums">
              {carrierToStriker.status === "valid"
                ? `${carrierToStriker.distance_m} m`
                : "INDISPONÍVEL"}
            </strong>
          </span>
          <ConfidenceIndicator confidence={isUnavailable ? 0 : 0.91} />
        </div>
      </div>

      <div className="relative">
        <Pitch2D
          showTacticalGrid
          ariaLabel="Demonstração tática do GINGA Vision com momento original e hipótese simulada"
          zones={
            !isUnavailable && viewMode === "simulation"
              ? [
                  {
                    id: "zone-corridor",
                    x: 8,
                    y: 9,
                    width: 24,
                    height: 16,
                    label: "CORREDOR EXPLORADO (HIPÓTESE)",
                  },
                ]
              : []
          }
          vectors={
            !isUnavailable && viewMode === "simulation"
              ? [
                  {
                    id: "sim-run-7",
                    from: { x: 29, y: 18 },
                    to: { x: 14.5, y: 17 },
                    color: "#00D1FF",
                    dashed: true,
                    label: "Infiltração #07",
                  },
                  {
                    id: "sim-pass-10",
                    from: { x: 34.5, y: 41 },
                    to: { x: 14.5, y: 17 },
                    color: "#2F6BFF",
                    dashed: false,
                    label: "Passe hipotético",
                  },
                ]
              : []
          }
        >
          {!isUnavailable &&
            viewMode === "original" &&
            SAMPLE_ANALYZED_MOMENT.players.map((p) =>
              p.position_pitch_m ? (
                <TacticalMarker
                  key={p.track_id}
                  xM={p.position_pitch_m.x}
                  yM={p.position_pitch_m.y}
                  label={p.track_id.replace("trk_0", "")}
                  teamId={p.team_id}
                  title={`${p.track_id} — posição original observada`}
                />
              ) : null
            )}

          {!isUnavailable &&
            viewMode === "simulation" &&
            simulation.actors.map((actor) => {
              const moved =
                actor.origin_pitch_m.x !== actor.simulated_pitch_m.x ||
                actor.origin_pitch_m.y !== actor.simulated_pitch_m.y;
              return (
                <React.Fragment key={actor.actor_id}>
                  {moved && (
                    <TacticalMarker
                      xM={actor.origin_pitch_m.x}
                      yM={actor.origin_pitch_m.y}
                      label={actor.label.replace("#0", "")}
                      teamId={actor.team_id}
                      isGhostOrigin
                      title={`Origem real preservada de ${actor.label}`}
                    />
                  )}
                  <TacticalMarker
                    xM={actor.simulated_pitch_m.x}
                    yM={actor.simulated_pitch_m.y}
                    label={actor.label.replace("#0", "")}
                    teamId={actor.team_id}
                    isSimulation={moved}
                    title={`${actor.label} — hipótese simulada`}
                  />
                </React.Fragment>
              );
            })}
        </Pitch2D>

        {isUnavailable && (
          <div
            role="alert"
            className="absolute inset-0 flex items-center justify-center rounded-[var(--radius-lg)] bg-[rgba(11,14,20,0.82)] p-4 text-center backdrop-blur-[4px]"
          >
            <div className="max-w-sm rounded-[var(--radius-md)] border border-[var(--color-error-border)] bg-[var(--color-bg-surface)] p-4">
              <AlertTriangle className="mx-auto h-6 w-6 text-[#FCA5A5] mb-2" aria-hidden="true" />
              <p className="font-mono text-xs font-semibold text-[#FECACA]">
                CALIBRAÇÃO INVALIDADA (FAIL-CLOSED)
              </p>
              <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
                Troca de câmera detectada ({effectiveCalibration.invalidated_reason}). Posições e
                medições métricas ficam indisponíveis até nova calibração validada.
              </p>
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--color-text-secondary)]">
        <div className="flex flex-wrap items-center gap-3">
          <TeamIndicator name="Equipe A" color="#2F6BFF" />
          <TeamIndicator name="Equipe B" color="#E2E8F0" />
          <TeamIndicator name="Goleiro" color="#EF4444" />
        </div>
        <span className="font-mono text-[11px] text-[var(--color-text-muted)]">
          Ausentes fora de quadro: {SAMPLE_ANALYZED_MOMENT.missing_observations.length} (não inventados)
        </span>
      </div>
    </Surface>
  );
}
