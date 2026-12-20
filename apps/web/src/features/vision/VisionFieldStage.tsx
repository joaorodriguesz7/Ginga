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
  Point2D,
  SupportBoundsMeters,
} from "@ginga/contracts";
import {
  VisionField2DFallback,
  type TacticalFieldActorItem,
  type TacticalFieldBallItem,
  type TacticalFieldPassItem,
} from "./VisionField2DFallback";
import type { FieldCameraPreset } from "./VisionField3DScene";

const DynamicVisionField3DScene = dynamic(
  () => import("./VisionField3DScene"),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[340px] sm:h-[440px] lg:h-[500px] w-full items-center justify-center rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[#0B0E14] text-xs text-[var(--color-text-secondary)]">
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
    // Permite simular ausência de WebGL em auditorias e testes sem modificar código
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
    // Libera contexto de sondagem imediatamente para não consumir slots WebGL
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
 * - Mantém 1 canvas por vez e oferece fallback tático 2D completo se WebGL falhar.
 * - Preserva a mesma câmera ao alternar entre Momento original e Simulação no modo Comparar.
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
}: VisionFieldStageProps) {
  const [cameraPreset, setCameraPreset] =
    React.useState<FieldCameraPreset>("orbital");
  const [cameraResetNonce, setCameraResetNonce] = React.useState(0);
  const [prefer2D, setPrefer2D] = React.useState(false);
  const [webglState, setWebglState] = React.useState<{
    checked: boolean;
    available: boolean;
    reason: string | null;
  }>({ checked: false, available: false, reason: null });
  const [reducedMotion, setReducedMotion] = React.useState(false);

  React.useEffect(() => {
    const probe = detectWebGLAvailability();
    setWebglState({
      checked: true,
      available: probe.available,
      reason: probe.reason,
    });
    if (typeof window !== "undefined" && window.matchMedia) {
      setReducedMotion(
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
      );
    }
  }, []);

  const handleWebGLUnavailable = React.useCallback((reason: string) => {
    setWebglState({ checked: true, available: false, reason });
  }, []);

  const use3D = webglState.checked && webglState.available && !prefer2D;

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
                      ? "cursor-pointer border-[#2F6BFF] bg-[rgba(47,107,255,0.2)] text-white"
                      : "cursor-pointer border-transparent text-[var(--color-text-secondary)] hover:bg-white/5 hover:text-white"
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
              className="inline-flex min-h-[38px] items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border-subtle)] px-2.5 text-xs text-[var(--color-text-secondary)] hover:text-white cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Restaurar visão</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {webglState.available && (
            <button
              type="button"
              onClick={() => setPrefer2D((v) => !v)}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--color-border-subtle)] bg-[var(--color-bg-canvas)] px-2.5 text-xs text-[var(--color-text-secondary)] hover:text-white cursor-pointer"
            >
              <Eye className="h-3.5 w-3.5" />
              <span>{prefer2D ? "Voltar ao 3D" : "Vista 2D"}</span>
            </button>
          )}
        </div>
      </div>

      {/* Palco 3D dinâmico ou fallback 2D resiliente */}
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
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-[#E2E8F0]" /> Árbitro
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-[#94A3B8]" /> Desconhecida
          </span>
          {!isSimulation && (
            <span className="inline-flex items-center gap-1 text-[#FDE68A]">
              <span className="h-2 w-2 rounded-full border border-[#F59E0B]" />{" "}
              Anel âmbar = posição estimada
            </span>
          )}
        </div>
        <span>
          Projeção tática 2,5D (X: 0→105 m · Y: 0→68 m · {leftGoalLabel} ↔{" "}
          {rightGoalLabel})
        </span>
      </div>
    </div>
  );
}
