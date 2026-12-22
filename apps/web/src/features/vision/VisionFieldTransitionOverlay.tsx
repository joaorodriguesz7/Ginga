"use client";

import * as React from "react";
import type {
  CalibrationStatus,
  MomentSpatialRevision,
  PitchReferenceCorrespondence,
} from "@ginga/contracts";
import {
  computeUsefulVideoRect,
  generateReprojectedPitchLines,
} from "@ginga/domain";
import { Badge } from "@/design-system";

export interface VisionFieldTransitionOverlayProps {
  active: boolean;
  stageReady: boolean;
  reducedMotion: boolean;
  frozenFrameUrl: string | null;
  videoWidth: number;
  videoHeight: number;
  correspondences: readonly PitchReferenceCorrespondence[];
  homographyPitchToImg: MomentSpatialRevision["homography_pitch_to_img"];
  calibrationStatus: CalibrationStatus;
  onBeginDissolve: () => void;
  onComplete: () => void;
}

type OverlayPhase = "aligning" | "dissolving" | "done";

/**
 * Transição guiada Vídeo → Campo 3D (0 bytes de Three.js):
 * - Usa exclusivamente a geometria da revisão atual e o retângulo útil real
 *   (`computeUsefulVideoRect`), sem deformar o frame para fabricar perspectiva.
 * - Realça pontos de apoio revisados + linhas reprojetadas e, quando a cena 3D/2D
 *   sinaliza prontidão, dissipa a imagem em 210 ms (`180–240 ms`).
 * - Quando a geometria/imagem não sustenta correspondência visual, executa corte
 *   suave honesto (`soft-cut`) sem simular alinhamento espacial.
 * - Preserva visivelmente a indicação de estimativa e bloqueio de metros em `degraded`.
 * - Qualquer gesto do usuário interrompe a transição imediatamente.
 */
export function VisionFieldTransitionOverlay({
  active,
  stageReady,
  reducedMotion,
  frozenFrameUrl,
  videoWidth,
  videoHeight,
  correspondences,
  homographyPitchToImg,
  calibrationStatus,
  onBeginDissolve,
  onComplete,
}: VisionFieldTransitionOverlayProps) {
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const [usefulRect, setUsefulRect] = React.useState<{
    left: number;
    top: number;
    width: number;
    height: number;
  }>({ left: 0, top: 0, width: 0, height: 0 });
  const [phase, setPhase] = React.useState<OverlayPhase>("aligning");
  const [minAlignElapsed, setMinAlignElapsed] = React.useState(false);

  const onBeginDissolveRef = React.useRef(onBeginDissolve);
  const onCompleteRef = React.useRef(onComplete);
  onBeginDissolveRef.current = onBeginDissolve;
  onCompleteRef.current = onComplete;

  const reprojectedLines = React.useMemo(() => {
    if (!homographyPitchToImg || videoWidth <= 0 || videoHeight <= 0) return [];
    return generateReprojectedPitchLines({
      homographyPitchToImg,
      videoWidth,
      videoHeight,
    });
  }, [homographyPitchToImg, videoWidth, videoHeight]);

  const canAlignSpatially = Boolean(
    frozenFrameUrl &&
      correspondences.length >= 4 &&
      reprojectedLines.length >= 4 &&
      calibrationStatus !== "unavailable"
  );

  // Cacheia limites com ResizeObserver sem setState por pixel
  React.useEffect(() => {
    if (!active) return;
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      const box = el.getBoundingClientRect();
      if (box.width <= 0 || box.height <= 0) return;
      setUsefulRect(
        computeUsefulVideoRect(
          box.width,
          box.height,
          Math.max(1, videoWidth),
          Math.max(1, videoHeight)
        )
      );
    };
    update();
    const ro =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(update) : null;
    ro?.observe(el);
    return () => ro?.disconnect();
  }, [active, videoWidth, videoHeight]);

  // Fluxo da transição: alinhamento curto (ou corte suave) -> dissolução 210ms -> fim
  React.useEffect(() => {
    if (!active) {
      setPhase("done");
      setMinAlignElapsed(false);
      return;
    }

    if (reducedMotion) {
      setPhase("done");
      onBeginDissolveRef.current();
      onCompleteRef.current();
      return;
    }

    setPhase("aligning");
    setMinAlignElapsed(false);

    // Tempo curto para leitura dos pontos de apoio + linhas antes da dissolução
    const alignHoldMs = canAlignSpatially ? 260 : 80;
    const t = window.setTimeout(() => {
      setMinAlignElapsed(true);
    }, alignHoldMs);

    // Fallback de segurança para nunca prender o usuário se o evento de pronto falhar
    const safetyTimer = window.setTimeout(() => {
      setPhase("done");
      onBeginDissolveRef.current();
      onCompleteRef.current();
    }, 2400);

    return () => {
      window.clearTimeout(t);
      window.clearTimeout(safetyTimer);
    };
  }, [active, reducedMotion, canAlignSpatially]);

  React.useEffect(() => {
    if (!active || reducedMotion) return;
    if (phase !== "aligning" || !minAlignElapsed || !stageReady) return;

    setPhase("dissolving");
    onBeginDissolveRef.current();

    const dissolveTimer = window.setTimeout(() => {
      setPhase("done");
      onCompleteRef.current();
    }, 215);

    return () => window.clearTimeout(dissolveTimer);
  }, [active, reducedMotion, phase, minAlignElapsed, stageReady]);

  if (!active || phase === "done" || reducedMotion) {
    return null;
  }

  const vbW = 1000;
  const vbH = Math.max(
    100,
    Math.round(1000 * (Math.max(1, videoHeight) / Math.max(1, videoWidth)))
  );

  const handleInterrupt = () => {
    setPhase("done");
    onCompleteRef.current();
  };

  return (
    <div
      ref={containerRef}
      data-ginga-media=""
      data-vision-transition-overlay="true"
      data-transition-mode={canAlignSpatially ? "aligned" : "soft-cut"}
      data-transition-phase={phase}
      onPointerDown={handleInterrupt}
      onWheel={handleInterrupt}
      className="absolute inset-0 z-20 overflow-hidden rounded-[var(--radius-lg)] bg-[#10110F]"
      style={{
        opacity: phase === "dissolving" ? 0 : 1,
        transition: "opacity 210ms var(--ease-cover-shift)",
        pointerEvents: phase === "dissolving" ? "none" : "auto",
      }}
    >
      {/* Quadro congelado original no retângulo útil real (nunca deformado) */}
      {canAlignSpatially && frozenFrameUrl && usefulRect.width > 0 && (
        <div
          style={{
            left: `${usefulRect.left}px`,
            top: `${usefulRect.top}px`,
            width: `${usefulRect.width}px`,
            height: `${usefulRect.height}px`,
          }}
          className="absolute overflow-hidden"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={frozenFrameUrl}
            alt=""
            aria-hidden="true"
            className="h-full w-full object-fill opacity-85 select-none"
          />

          {/* Camada de pontos de apoio revisados + linhas reprojetadas da revisão atual */}
          <svg
            viewBox={`0 0 ${vbW} ${vbH}`}
            preserveAspectRatio="none"
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full"
          >
            <g
              stroke={calibrationStatus === "valid" ? "#10B981" : "#00D1FF"}
              strokeWidth={2.2}
              strokeOpacity={0.92}
              fill="none"
              strokeLinecap="round"
            >
              {reprojectedLines.map((poly, idx) => (
                <polyline
                  key={idx}
                  points={poly
                    .map((p) => `${p.x * vbW},${p.y * vbH}`)
                    .join(" ")}
                />
              ))}
            </g>

            {correspondences.map((corr) => {
              const cx = corr.image_norm.x * vbW;
              const cy = corr.image_norm.y * vbH;
              const col = corr.role === "control" ? "#10B981" : "#2F6BFF";
              return (
                <g key={corr.correspondence_id}>
                  <circle
                    cx={cx}
                    cy={cy}
                    r={13}
                    fill="none"
                    stroke={col}
                    strokeWidth={2}
                    strokeOpacity={0.7}
                  />
                  <circle
                    cx={cx}
                    cy={cy}
                    r={5.5}
                    fill={col}
                    stroke="#FFFFFF"
                    strokeWidth={1.6}
                  />
                </g>
              );
            })}
          </svg>
        </div>
      )}

      {/* Faixa informativa de honestidade de estado durante toda a transição */}
      <div className="pointer-events-none absolute inset-x-3 top-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge tone="accent">
            {canAlignSpatially
              ? "Alinhando referências ao campo 3D..."
              : "Abrindo cena tática do momento..."}
          </Badge>
          {calibrationStatus === "degraded" && (
            <Badge tone="warning">
              Posição estimada · Medições em metros bloqueadas
            </Badge>
          )}
        </div>
        <span className="font-mono text-[10px] text-[var(--color-text-secondary)]">
          Toque ou clique para pular
        </span>
      </div>
    </div>
  );
}
