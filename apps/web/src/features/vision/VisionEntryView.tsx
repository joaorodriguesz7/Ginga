"use client";

import * as React from "react";
import {
  AlertTriangle,
  Box,
  CameraOff,
  Cpu,
  Film,
  FlaskConical,
  Lock,
  ShieldCheck,
} from "lucide-react";
import type { AnalyzedMoment } from "@ginga/contracts";
import {
  addSimulatedPass,
  createSimulationFromMoment,
  invalidateCalibrationOnCameraChange,
  measureDistanceMeters,
  moveSimulatedActor,
  resolveVisionEditorCapabilities,
} from "@ginga/domain";
import {
  Badge,
  Button,
  ObservationStatus,
  Pitch2D,
  SegmentedControl,
  SimulationBadge,
  Surface,
  TacticalMarker,
} from "@/design-system";

type VisionMode = "video" | "field3d" | "simulation";

const FLOW_STEPS = [
  { num: "01", label: "Escolher vídeo", detail: "Clipe local 30–60 s (MP4)" },
  { num: "02", label: "Selecionar momento", detail: "Congelar quadro relevante" },
  { num: "03", label: "Analisar", detail: "Ferramentas manuais + IA opcional" },
  { num: "04", label: "Reconstruir", detail: "Calibração validada do momento" },
  { num: "05", label: "Explorar alternativas", detail: "Simulação sem alterar originais" },
] as const;

/**
 * Dados estritamente sintéticos de demonstração da arquitetura do domínio Vision.
 * Nunca apresentados como análise real de uma partida do usuário.
 */
const SYNTHETIC_MOMENT: AnalyzedMoment = {
  schema_version: "1.1.0",
  moment_id: "synth_mom_01",
  clip_id: "synth_clip_demo",
  camera_shot_id: "shot_wide_demo",
  frame_index: 180,
  timestamp_ms: 6000,
  pitch: { length_m: 105, width_m: 68, origin: "top_left" },
  calibration: {
    scope: {
      clip_id: "synth_clip_demo",
      camera_shot_id: "shot_wide_demo",
      moment_id: "synth_mom_01",
      frame_index: 180,
      timestamp_ms: 6000,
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
      { landmark_id: "corner_tl", image_px: { x: 580, y: 280 }, pitch_m: { x: 0, y: 0 }, confirmed_by_user: true },
      { landmark_id: "box_tl", image_px: { x: 1070, y: 380 }, pitch_m: { x: 16.5, y: 13.84 }, confirmed_by_user: true },
      { landmark_id: "box_bl", image_px: { x: 750, y: 775 }, pitch_m: { x: 16.5, y: 54.16 }, confirmed_by_user: true },
      { landmark_id: "arc_top", image_px: { x: 805, y: 465 }, pitch_m: { x: 16.5, y: 26.69 }, confirmed_by_user: true },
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
      detection_confidence: 0.9,
      bbox_px: null,
      foot_point_px: null,
      position_pitch_m: { x: 44, y: 39 },
      position_source: "observed",
      availability_reason: null,
    },
    {
      track_id: "trk_007",
      role: "player",
      team_id: "team_a",
      team_confidence: 0.91,
      team_source: "auto",
      detection_confidence: 0.88,
      bbox_px: null,
      foot_point_px: null,
      position_pitch_m: { x: 32, y: 17 },
      position_source: "observed",
      availability_reason: null,
    },
    {
      track_id: "trk_009",
      role: "player",
      team_id: "team_a",
      team_confidence: 0.93,
      team_source: "auto",
      detection_confidence: 0.9,
      bbox_px: null,
      foot_point_px: null,
      position_pitch_m: { x: 24, y: 35 },
      position_source: "observed",
      availability_reason: null,
    },
    {
      track_id: "trk_004",
      role: "player",
      team_id: "team_b",
      team_confidence: 0.95,
      team_source: "auto",
      detection_confidence: 0.91,
      bbox_px: null,
      foot_point_px: null,
      position_pitch_m: { x: 22, y: 28 },
      position_source: "observed",
      availability_reason: null,
    },
    {
      track_id: "trk_005",
      role: "player",
      team_id: "team_b",
      team_confidence: 0.92,
      team_source: "auto",
      detection_confidence: 0.89,
      bbox_px: null,
      foot_point_px: null,
      position_pitch_m: { x: 29, y: 45 },
      position_source: "observed",
      availability_reason: null,
    },
  ],
  missing_observations: [
    {
      track_id: "trk_011",
      last_seen_frame: 168,
      frames_missing: 12,
      reason: "out_of_frame_or_occluded",
    },
  ],
  correction_history: [],
};

export function VisionEntryView() {
  const [mode, setMode] = React.useState<VisionMode>("video");
  const [simulateCameraCut, setSimulateCameraCut] = React.useState(false);
  const [simulateEngineOffline, setSimulateEngineOffline] = React.useState(false);

  const effectiveCalibration = React.useMemo(
    () =>
      simulateCameraCut
        ? invalidateCalibrationOnCameraChange(
            SYNTHETIC_MOMENT.calibration,
            "shot_closeup_cut"
          )
        : SYNTHETIC_MOMENT.calibration,
    [simulateCameraCut]
  );

  const editorCaps = React.useMemo(
    () => resolveVisionEditorCapabilities(simulateEngineOffline ? "offline" : "available"),
    [simulateEngineOffline]
  );

  const syntheticDistance = React.useMemo(
    () =>
      measureDistanceMeters({
        from: SYNTHETIC_MOMENT.players[0]!,
        to: SYNTHETIC_MOMENT.players[2]!,
        calibration: effectiveCalibration,
        targetScope: SYNTHETIC_MOMENT.calibration.scope,
      }),
    [effectiveCalibration]
  );

  const simulation = React.useMemo(() => {
    const base = createSimulationFromMoment({
      moment: SYNTHETIC_MOMENT,
      scenarioId: "sim_vision_entry",
      title: "Infiltração diagonal no espaço aberto",
      hypothesisNote: "Cenário sintético independente; nunca muta o momento base.",
    });
    const moved = moveSimulatedActor({
      scenario: base,
      actorId: "sim_trk_007",
      targetPitchM: { x: 15.5, y: 18 },
    });
    return addSimulatedPass(moved, {
      pass_id: "pass_synth_1",
      from_actor_id: "sim_trk_010",
      to_pitch_m: { x: 15.5, y: 18 },
      style: "through_ball",
    });
  }, []);

  const isUnavailable = effectiveCalibration.status === "unavailable";

  return (
    <div className="mx-auto flex w-full max-w-[var(--container-xl)] flex-col gap-5 px-4 pt-5 sm:px-6 sm:pt-7 lg:px-8">
      {/* Cabeçalho técnico e cinematográfico */}
      <header className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[var(--tracking-widest)] text-[var(--color-primary-text)]">
            <Film className="h-3.5 w-3.5" aria-hidden="true" />
            <span>GINGA Vision · Análise Tática Assistida</span>
          </div>
          <h1 className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight text-[var(--color-text-primary)]">
            Enxergue além da jogada, com rigor espacial.
          </h1>
          <p className="mt-2 text-sm sm:text-base text-[var(--color-text-secondary)] leading-relaxed">
            Central dedicada a partidas profissionais com processamento local: análise manual
            resiliente sobre vídeo, reconstrução 3D assistida por momentos calibrados e simulação
            de hipóteses sem alterar dados originais.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="accent">DEMONSTRAÇÃO SINTÉTICA</Badge>
          <Badge tone="neutral">
            <Lock className="h-3 w-3" aria-hidden="true" />
            <span>Processamento local</span>
          </Badge>
        </div>
      </header>

      {/* Fluxo oficial em 5 etapas */}
      <ol
        aria-label="Fluxo oficial do GINGA Vision"
        className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5"
      >
        {FLOW_STEPS.map((step) => (
          <li
            key={step.num}
            className="flex flex-col gap-0.5 rounded-[var(--radius-md)] bg-[var(--color-bg-surface)] px-3 py-2.5 border border-[var(--color-border-subtle)]"
          >
            <span className="font-mono text-[11px] text-[var(--color-primary-text)]">
              {step.num}
            </span>
            <span className="text-sm font-semibold text-[var(--color-text-primary)]">
              {step.label}
            </span>
            <span className="text-xs text-[var(--color-text-secondary)]">
              {step.detail}
            </span>
          </li>
        ))}
      </ol>

      {/* Palco Central Interativo dos 3 Modos Oficiais */}
      <section aria-labelledby="vision-stage-heading" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="vision-stage-heading" className="sr-only">
            Exploração dos três modos oficiais do GINGA Vision
          </h2>
          <SegmentedControl
            ariaLabel="Selecionar modo oficial do GINGA Vision"
            value={mode}
            onChange={setMode}
            options={[
              { value: "video", label: "01 · Vídeo", icon: <Film className="h-3.5 w-3.5" /> },
              { value: "field3d", label: "02 · Campo 3D", icon: <Box className="h-3.5 w-3.5" /> },
              {
                value: "simulation",
                label: "03 · Simulação",
                icon: <FlaskConical className="h-3.5 w-3.5" />,
              },
            ]}
          />

          <div className="flex flex-wrap items-center gap-2">
            {mode === "video" && (
              <Button
                size="sm"
                variant={simulateEngineOffline ? "danger" : "secondary"}
                leftIcon={<Cpu className="h-3.5 w-3.5" />}
                onClick={() => setSimulateEngineOffline((v) => !v)}
              >
                {simulateEngineOffline
                  ? "Restaurar motor IA local"
                  : "Testar motor IA offline"}
              </Button>
            )}
            {mode !== "video" && (
              <Button
                size="sm"
                variant={simulateCameraCut ? "danger" : "secondary"}
                leftIcon={<CameraOff className="h-3.5 w-3.5" />}
                onClick={() => setSimulateCameraCut((v) => !v)}
              >
                {simulateCameraCut
                  ? "Restaurar calibração"
                  : "Testar corte de câmera"}
              </Button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Palco visual */}
          <div className="lg:col-span-8 flex flex-col gap-3 rounded-[var(--radius-xl)] bg-[var(--color-bg-surface)] p-4 sm:p-5 border border-[var(--color-border-subtle)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {mode === "simulation" && !isUnavailable ? (
                  <SimulationBadge />
                ) : (
                  <ObservationStatus
                    source={mode !== "video" && isUnavailable ? "unavailable" : "observed"}
                  />
                )}
                <Badge tone="neutral">EXEMPLO SINTÉTICO · SEM INFERÊNCIA REAL</Badge>
              </div>
              {mode !== "video" && (
                <span className="font-mono text-xs text-[var(--color-text-secondary)]">
                  Escala sintética:{" "}
                  <strong className="text-[var(--color-text-primary)] tabular-nums">
                    {syntheticDistance.status === "valid"
                      ? `${syntheticDistance.distance_m} m`
                      : "INDISPONÍVEL"}
                  </strong>
                </span>
              )}
            </div>

            {mode === "video" ? (
              <div className="flex flex-col gap-3">
                <div className="relative overflow-hidden rounded-[var(--radius-lg)] bg-[#0A1018] border border-white/10">
                  <svg
                    viewBox="0 0 105 58"
                    className="block w-full h-auto"
                    role="img"
                    aria-label="Ilustração sintética do Modo 01 Vídeo com enquadramento e anotações manuais"
                  >
                    <polygon
                      points="11,10 94,10 103,50 2,50"
                      fill="rgba(16, 37, 28, 0.52)"
                      stroke="rgba(226, 232, 240, 0.34)"
                      strokeWidth="0.32"
                    />
                    <line x1="52.5" y1="10" x2="52.5" y2="50" stroke="rgba(226,232,240,0.3)" strokeWidth="0.3" />
                    <ellipse cx="52.5" cy="29" rx="11" ry="4.8" fill="none" stroke="rgba(226,232,240,0.3)" strokeWidth="0.3" />
                    {/* Polígono de compactação manual */}
                    <polygon
                      points="36,34 52,25 66,37 48,43"
                      fill="rgba(47, 107, 255, 0.14)"
                      stroke="#2F6BFF"
                      strokeWidth="0.45"
                      strokeDasharray="1.4 1"
                    />
                    {/* Linha de passe manual */}
                    <line
                      x1="52"
                      y1="25"
                      x2="74"
                      y2="21"
                      stroke="#00D1FF"
                      strokeWidth="0.6"
                      strokeDasharray="1.6 1.1"
                    />
                    <circle cx="52" cy="25" r="2.4" fill="#2F6BFF" stroke="#00D1FF" strokeWidth="0.45" />
                    <circle cx="74" cy="21" r="2.4" fill="#2F6BFF" stroke="#E2E8F0" strokeWidth="0.35" />
                    <circle cx="36" cy="34" r="2.2" fill="#2F6BFF" stroke="#E2E8F0" strokeWidth="0.3" />
                    <circle cx="66" cy="37" r="2.2" fill="#E2E8F0" stroke="#0B0E14" strokeWidth="0.3" />
                    <circle cx="48" cy="43" r="2.2" fill="#E2E8F0" stroke="#0B0E14" strokeWidth="0.3" />
                  </svg>
                  {/* Linha temporal ilustrativa */}
                  <div className="border-t border-white/10 bg-[rgba(11,14,20,0.88)] px-4 py-2.5">
                    <div className="mb-1.5 flex items-center justify-between font-mono text-[11px] text-[var(--color-text-secondary)]">
                      <span>CLIPS DE 30–60 s · CONGELAMENTO POR QUADRO</span>
                      <span className="text-[var(--color-accent)]">00:06.0 / 00:45.0</span>
                    </div>
                    <div className="relative h-1.5 w-full rounded-full bg-[var(--color-bg-surface-elevated)]">
                      <div className="h-full w-1/4 rounded-full bg-[var(--color-primary)]" />
                      <span
                        aria-hidden="true"
                        className="absolute top-1/2 left-1/4 -translate-y-1/2 h-3 w-3 rounded-full bg-[var(--color-accent)] border-2 border-[#0B0E14]"
                      />
                    </div>
                  </div>
                </div>

                {editorCaps.degradedBannerMessage && (
                  <div
                    role="status"
                    className="flex items-start gap-2.5 rounded-[var(--radius-md)] border border-[var(--color-warning-border)] bg-[var(--color-warning-soft)] p-3 text-xs text-[#FDE68A]"
                  >
                    <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{editorCaps.degradedBannerMessage}</span>
                  </div>
                )}
              </div>
            ) : (
              <div className="relative">
                <Pitch2D
                  showTacticalGrid
                  ariaLabel="Projeção tática sintética do GINGA Vision no plano FIFA"
                  zones={
                    !isUnavailable && mode === "simulation"
                      ? [
                          {
                            id: "synth-corridor",
                            x: 9,
                            y: 11,
                            width: 24,
                            height: 15,
                            label: "ESPAÇO HIPOTÉTICO",
                          },
                        ]
                      : []
                  }
                  vectors={
                    !isUnavailable && mode === "simulation"
                      ? [
                          {
                            id: "synth-run",
                            from: { x: 32, y: 17 },
                            to: { x: 15.5, y: 18 },
                            color: "#00D1FF",
                            dashed: true,
                            label: "Infiltração #07",
                          },
                          {
                            id: "synth-pass",
                            from: { x: 44, y: 39 },
                            to: { x: 15.5, y: 18 },
                            color: "#2F6BFF",
                            dashed: false,
                            label: "Passe simulado",
                          },
                        ]
                      : []
                  }
                >
                  {!isUnavailable &&
                    mode === "field3d" &&
                    SYNTHETIC_MOMENT.players.map((p) =>
                      p.position_pitch_m ? (
                        <TacticalMarker
                          key={p.track_id}
                          xM={p.position_pitch_m.x}
                          yM={p.position_pitch_m.y}
                          label={p.track_id.replace("trk_0", "")}
                          teamId={p.team_id}
                          title={`${p.track_id} — exemplo sintético`}
                        />
                      ) : null
                    )}

                  {!isUnavailable &&
                    mode === "simulation" &&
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
                              title={`Posição original preservada de ${actor.label}`}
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
                    className="absolute inset-0 flex items-center justify-center rounded-[var(--radius-lg)] bg-[rgba(11,14,20,0.84)] p-4 text-center backdrop-blur-[4px]"
                  >
                    <div className="max-w-sm rounded-[var(--radius-md)] border border-[var(--color-error-border)] bg-[var(--color-bg-surface)] p-4">
                      <AlertTriangle className="mx-auto mb-2 h-6 w-6 text-[#FCA5A5]" aria-hidden="true" />
                      <p className="font-mono text-xs font-semibold text-[#FECACA]">
                        CALIBRAÇÃO INVALIDADA (FAIL-CLOSED)
                      </p>
                      <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
                        Corte de câmera detectado ({effectiveCalibration.invalidated_reason}).
                        Nenhuma coordenada ou medição métrica é inventada até nova calibração.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Painel lateral de integridade e escopo honesto */}
          <Surface elevation="surface" padding="md" className="lg:col-span-4 flex flex-col justify-between gap-5">
            <div className="flex flex-col gap-4">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[var(--color-success)]" aria-hidden="true" />
                <h3 className="text-base font-semibold text-[var(--color-text-primary)]">
                  Garantias de confiabilidade
                </h3>
              </div>

              <ul className="flex flex-col gap-3 text-xs text-[var(--color-text-secondary)] leading-relaxed">
                <li className="rounded-[var(--radius-md)] bg-[var(--color-bg-canvas)] p-3 border border-[var(--color-border-subtle)]">
                  <strong className="block text-[var(--color-text-primary)]">
                    Calibração assistida por momento
                  </strong>
                  Cada momento reconstruído exige confirmação das referências do gramado. Trocas
                  de câmera invalidam automaticamente a geometria anterior.
                </li>
                <li className="rounded-[var(--radius-md)] bg-[var(--color-bg-canvas)] p-3 border border-[var(--color-border-subtle)]">
                  <strong className="block text-[var(--color-text-primary)]">
                    Editor manual sempre operacional
                  </strong>
                  Mesmo com o motor Python local offline ({editorCaps.aiAssistedToolsAvailable.autoPlayerDetection ? "IA ativa" : "IA offline"}), ferramentas manuais seguem ativas.
                </li>
                <li className="rounded-[var(--radius-md)] bg-[var(--color-bg-canvas)] p-3 border border-[var(--color-border-subtle)]">
                  <strong className="block text-[var(--color-text-primary)]">
                    Privacidade e custo zero
                  </strong>
                  Seus vídeos MP4 nunca deixam a máquina nem são enviados para serviços externos.
                  O importador real e o editor audiovisual chegam nas Fases 5 e 6.
                </li>
              </ul>
            </div>

            <div className="rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-bg-canvas)] px-3.5 py-2.5 font-mono text-[11px] text-[var(--color-text-muted)]">
              Three.js / WebGL e motor Python permanecem fora do carregamento inicial.
            </div>
          </Surface>
        </div>
      </section>
    </div>
  );
}
