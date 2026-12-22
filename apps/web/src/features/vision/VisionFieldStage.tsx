"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import {
  Camera,
  Eye,
  Focus,
  Layers,
  Orbit,
  RotateCcw,
} from "lucide-react";
import type {
  CalibrationStatus,
  MomentSpatialRevision,
  PitchReferenceCorrespondence,
  Point2D,
  SupportBoundsMeters,
} from "@ginga/contracts";
import { useMotionPreference } from "@/lib/motionPreference";
import { useSustainedPerfDegradation } from "@/lib/perfDegradation";
import {
  VisionField2DFallback,
  type TacticalFieldActorItem,
  type TacticalFieldBallItem,
  type TacticalFieldPassItem,
} from "./VisionField2DFallback";
import type { FieldCameraPreset } from "./VisionField3DScene";
import { VisionFieldTransitionOverlay } from "./VisionFieldTransitionOverlay";

const DynamicVisionField3DScene = dynamic(
  () => import("./VisionField3DScene"),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[340px] sm:h-[440px] lg:h-[500px] w-full items-center justify-center rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-bg-canvas)] text-xs text-[var(--color-text-secondary)]">
        Carregando cena tática 3D sob demanda...
      </div>
    ),
  }
);

function detectWebGLAvailability(): { available: boolean; reason: string | null } {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return { available: false, reason: "renderização fora do navegador" };
  }
  try {
    if (
      (window as unknown as { __GINGA_DISABLE_WEBGL__?: boolean })
        .__GINGA_DISABLE_WEBGL__
    ) {
      return {
        available: false,
        reason: "WebGL desativado para validação do fallback 2D",
      };
    }
    const canvas = document.createElement("canvas");
    const gl =
      canvas.getContext("webgl2") ||
      canvas.getContext("webgl") ||
      canvas.getContext("experimental-webgl");
    if (!gl) {
      return { available: false, reason: "WebGL indisponível neste dispositivo" };
    }
    const loseExt = (gl as WebGLRenderingContext).getExtension(
      "WEBGL_lose_context"
    );
    loseExt?.loseContext();
    return { available: true, reason: null };
  } catch {
    return { available: false, reason: "falha ao inicializar WebGL" };
  }
}

class WebGLErrorBoundary extends React.Component<
  {
    children: React.ReactNode;
    onError: (reason: string) => void;
  },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode; onError: (r: string) => void }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  override componentDidCatch(): void {
    this.props.onError("falha na criação do renderizador WebGL");
  }

  override render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

export interface VisionFieldEntryTransition {
  /** Identificador único da entrada (incrementa ao abrir Campo 3D a partir do vídeo) */
  nonce: number;
  frozenFrameUrl: string | null;
  videoWidth: number;
  videoHeight: number;
  correspondences: readonly PitchReferenceCorrespondence[];
  homographyPitchToImg: MomentSpatialRevision["homography_pitch_to_img"];
}

export interface VisionFieldStageProps {
  actors: readonly TacticalFieldActorItem[];
  passes?: readonly TacticalFieldPassItem[];
  activeBall?: TacticalFieldBallItem | null;
  selectedActorId: string | null;
  secondaryActorId?: string | null;
  onSelectActor: (id: string) => void;
  interactionMode?: "select" | "move_actor" | "add_waypoint" | "add_pass";
  onPitchClick?: (pitchM: Point2D) => void;
  onDragActor?: (actorId: string, pitchM: Point2D) => void;
  supportBoundsM?: SupportBoundsMeters | null;
  calibrationStatus?: CalibrationStatus;
  leftGoalLabel?: string;
  rightGoalLabel?: string;
  compareShowOrigins?: boolean;
  measuredDistanceM?: number | null;
  isSimulation?: boolean;
  /** Configuração opcional da transição guiada Vídeo → Campo 3D */
  entryTransition?: VisionFieldEntryTransition | null;
}

const CAMERA_PRESETS: Array<{
  id: FieldCameraPreset;
  label: string;
  icon: React.ReactNode;
}> = [
  { id: "orbital", label: "Orbital", icon: <Orbit className="h-3.5 w-3.5" /> },
  { id: "top", label: "Superior", icon: <Layers className="h-3.5 w-3.5" /> },
  { id: "sideline", label: "Lateral", icon: <Camera className="h-3.5 w-3.5" /> },
  { id: "focused", label: "Aproximada", icon: <Focus className="h-3.5 w-3.5" /> },
];

/**
 * Palco unificado 3D/2D do Campo Tático (Modos 02 e 03):
 * - Carrega Three.js/R3F exclusivamente sob demanda via `next/dynamic(..., { ssr: false })`.
 * - Mantém 1 canvas por vez e preserva exatamente a mesma câmera ao alternar
 *   entre Momento original e Simulação no modo Comparar.
 * - Adapta DPR 1,5 → 1 e simplifica sombras sob queda sustentada com histerese.
 * - Hospeda a transição guiada Vídeo → Campo 3D sem bloquear interação nem WebGL off.
 */
export function VisionFieldStage({
  actors,
  passes = [],
  activeBall = null,
  selectedActorId,
  secondaryActorId = null,
  onSelectActor,
  interactionMode = "select",
  onPitchClick,
  onDragActor,
  supportBoundsM = null,
  calibrationStatus = "degraded",
  leftGoalLabel = "Gol esquerdo (x = 0 m)",
  rightGoalLabel = "Gol direito (x = 105 m)",
  compareShowOrigins = false,
  measuredDistanceM = null,
  isSimulation = false,
  entryTransition = null,
}: VisionFieldStageProps) {
  const { reducedMotion } = useMotionPreference();

  const [cameraPreset, setCameraPreset] =
    React.useState<FieldCameraPreset>("orbital");
  const [cameraResetNonce, setCameraResetNonce] = React.useState(0);
  const [prefer2D, setPrefer2D] = React.useState(false);
  const [webglState, setWebglState] = React.useState<{
    checked: boolean;
    available: boolean;
    reason: string | null;
  }>({ checked: false, available: false, reason: null });

  const [sceneReady, setSceneReady] = React.useState(false);
  const [cameraAnimating, setCameraAnimating] = React.useState(false);
  const [arrivalNonce, setArrivalNonce] = React.useState(0);
  const [dismissedTransitionNonce, setDismissedTransitionNonce] =
    React.useState(0);

  React.useEffect(() => {
    const probe = detectWebGLAvailability();
    setWebglState({
      checked: true,
      available: probe.available,
      reason: probe.reason,
    });
    if (!probe.available) {
      setSceneReady(true);
    }
  }, []);

  const handleWebGLUnavailable = React.useCallback((reason: string) => {
    setWebglState({ checked: true, available: false, reason });
    setSceneReady(true);
  }, []);

  const use3D = webglState.checked && webglState.available && !prefer2D;

  // Quando no fallback 2D, o palco está pronto imediatamente para dissolução limpa
  React.useEffect(() => {
    if (webglState.checked && !use3D) {
      setSceneReady(true);
    }
  }, [webglState.checked, use3D]);

  // Monitor de desempenho com histerese ativo SOMENTE durante transição de câmera 3D
  const perfDegraded = useSustainedPerfDegradation({
    active: use3D && cameraAnimating && !reducedMotion,
    slowFrameThresholdMs: 33,
    degradeSlowRatio: 0.25,
    degradeWindowsRequired: 2,
    recoverWindowsRequired: 3,
    windowFrames: 20,
  });

  const dprCap: 1 | 1.5 = perfDegraded ? 1 : 1.5;

  const entryOverlayActive = Boolean(
    entryTransition &&
      entryTransition.nonce > 0 &&
      entryTransition.nonce !== dismissedTransitionNonce &&
      calibrationStatus !== "unavailable" &&
      !reducedMotion
  );

  const handleBeginDissolve = React.useCallback(() => {
    if (use3D && !reducedMotion) {
      setArrivalNonce((n) => n + 1);
    }
  }, [use3D, reducedMotion]);

  const handleSceneReady = React.useCallback(() => {
    setSceneReady(true);
  }, []);

  const handleTransitionComplete = React.useCallback(() => {
    if (entryTransition) {
      setDismissedTransitionNonce(entryTransition.nonce);
    }
  }, [entryTransition]);

  return (
    <div className="flex flex-col gap-2">
      {/* Controles de câmera e alternância 3D / 2D */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] px-2.5 py-2">
        <div
          className="flex flex-wrap items-center gap-1"
          role="group"
          aria-label="Perspectivas da câmera do campo"
        >
          {CAMERA_PRESETS.map((cam) => {
            const active = cameraPreset === cam.id && use3D;
            const disabled =
              !use3D || (cam.id === "focused" && !selectedActorId);
            return (
              <button
                key={cam.id}
                type="button"
                disabled={disabled}
                aria-pressed={active}
                onClick={() => setCameraPreset(cam.id)}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-[var(--radius-sm)] px-2.5 text-xs font-medium border transition-colors ${
                  disabled
                    ? "cursor-not-allowed opacity-40 border-transparent text-[var(--color-text-muted)]"
                    : active
                      ? "cursor-pointer border-[var(--color-primary-text)] bg-[var(--color-primary-soft)] text-[var(--color-text-primary)]"
                      : "cursor-pointer border-transparent text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-subtle)] hover:text-[var(--color-text-primary)]"
                }`}
              >
                {cam.icon}
                <span>{cam.label}</span>
              </button>
            );
          })}
          {use3D && (
            <button
              type="button"
              onClick={() => {
                setCameraPreset("orbital");
                setCameraResetNonce((n) => n + 1);
              }}
              className="inline-flex min-h-[38px] items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border-subtle)] px-2.5 text-xs text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Restaurar visão</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          {use3D && perfDegraded && (
            <span
              role="status"
              className="font-mono text-[10px] text-[var(--color-text-muted)]"
            >
              Modo leve 3D (DPR 1×)
            </span>
          )}
          {webglState.available && (
            <button
              type="button"
              onClick={() => setPrefer2D((v) => !v)}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--color-border-subtle)] bg-[var(--color-bg-canvas)] px-2.5 text-xs text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] cursor-pointer"
            >
              <Eye className="h-3.5 w-3.5" />
              <span>{prefer2D ? "Voltar ao 3D" : "Vista 2D"}</span>
            </button>
          )}
        </div>
      </div>

      {/* Palco 3D dinâmico ou fallback 2D resiliente + transição guiada Vídeo → Campo */}
      <div className="relative">
        {use3D ? (
          <WebGLErrorBoundary onError={handleWebGLUnavailable}>
            <DynamicVisionField3DScene
              actors={actors}
              passes={passes}
              activeBall={activeBall}
              selectedActorId={selectedActorId}
              secondaryActorId={secondaryActorId}
              onSelectActor={onSelectActor}
              cameraPreset={cameraPreset}
              cameraResetNonce={cameraResetNonce}
              interactionMode={interactionMode}
              onPitchClick={onPitchClick}
              onDragActor={onDragActor}
              supportBoundsM={supportBoundsM}
              calibrationStatus={calibrationStatus}
              compareShowOrigins={compareShowOrigins}
              measuredDistanceM={measuredDistanceM}
              isSimulation={isSimulation}
              reducedMotion={reducedMotion}
              dprCap={dprCap}
              perfDegraded={perfDegraded}
              arrivalNonce={arrivalNonce}
              onSceneReady={handleSceneReady}
              onCameraTransitionActiveChange={setCameraAnimating}
              onWebGLUnavailable={handleWebGLUnavailable}
            />
          </WebGLErrorBoundary>
        ) : (
          <VisionField2DFallback
            actors={actors}
            passes={passes}
            activeBall={activeBall}
            selectedActorId={selectedActorId}
            secondaryActorId={secondaryActorId}
            onSelectActor={onSelectActor}
            interactionMode={interactionMode}
            onPitchClick={onPitchClick}
            onDragActor={onDragActor}
            supportBoundsM={supportBoundsM}
            calibrationStatus={calibrationStatus}
            leftGoalLabel={leftGoalLabel}
            rightGoalLabel={rightGoalLabel}
            compareShowOrigins={compareShowOrigins}
            measuredDistanceM={measuredDistanceM}
            isSimulation={isSimulation}
            fallbackReason={
              prefer2D
                ? null
                : webglState.reason ?? "WebGL indisponível neste navegador"
            }
          />
        )}

        {entryTransition && (
          <VisionFieldTransitionOverlay
            active={entryOverlayActive}
            stageReady={sceneReady}
            reducedMotion={reducedMotion}
            frozenFrameUrl={entryTransition.frozenFrameUrl}
            videoWidth={entryTransition.videoWidth}
            videoHeight={entryTransition.videoHeight}
            correspondences={entryTransition.correspondences}
            homographyPitchToImg={entryTransition.homographyPitchToImg}
            calibrationStatus={calibrationStatus}
            onBeginDissolve={handleBeginDissolve}
            onComplete={handleTransitionComplete}
          />
        )}
      </div>

      {/* Legenda de orientação, projeção 2,5D e procedência */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-bg-canvas)] px-3 py-1.5 font-mono text-[10px] text-[var(--color-text-muted)]">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-[#2F6BFF]" /> Time A
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-[#F59E0B]" /> Time B
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-[#10B981]" /> Goleiro
          </span>
          {isSimulation ? (
            <span className="inline-flex items-center gap-1 text-[var(--color-accent)]">
              <span className="inline-block h-2 w-2 rotate-45 border border-[var(--color-accent)]" />
              Hipótese simulada (tracejado + losango)
            </span>
          ) : (
            <span>
              {calibrationStatus === "valid"
                ? "Escala e controle confirmados (105 × 68 m)"
                : "Posição estimada · Medições em metros bloqueadas"}
            </span>
          )}
        </div>
        <span>
          {leftGoalLabel} ↔ {rightGoalLabel}
        </span>
      </div>
    </div>
  );
}
