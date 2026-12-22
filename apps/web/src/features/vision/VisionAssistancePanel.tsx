"use client";

import * as React from "react";
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  Cpu,
  Eye,
  EyeOff,
  History,
  KeyRound,
  Plug,
  PlugZap,
  RefreshCw,
  ScanSearch,
  Scissors,
  SlidersHorizontal,
  SquarePlus,
  Terminal,
  Video,
  X,
} from "lucide-react";
import type {
  AssistedDetection2D,
  EngineCapabilitiesReport,
  EngineJobStatus,
  TeamId,
  TrackSegmentResponse,
} from "@ginga/contracts";
import {
  applyDetection2DReview,
  resolveVisionEditorCapabilities,
} from "@ginga/domain";
import { Badge, Button, useToast } from "@/design-system";
import {
  cancelLocalEngineJob,
  captureVideoFrameJpeg,
  checkLocalEngineHealth,
  LOCAL_VISION_ENGINE_ORIGIN,
  LocalEngineError,
  pollLocalEngineJobUntilDone,
  submitDetectMomentJob,
  submitTrackSegmentJob,
} from "@/lib/vision/localEngineClient";
import type { VisionAssistanceRenderContext } from "./VisionWorkspace";

const TEAM_LABELS: Record<TeamId, string> = {
  team_a: "Time A",
  team_b: "Time B",
  goalkeeper: "Goleiro",
  referee: "Árbitro",
  unknown: "Desconhecida",
};

const TEAM_DOT_COLORS: Record<TeamId, string> = {
  team_a: "#2F6BFF",
  team_b: "#F59E0B",
  goalkeeper: "#10B981",
  referee: "#E2E8F0",
  unknown: "#94A3B8",
};

const REVIEW_BADGE_LABELS: Record<AssistedDetection2D["review_status"], string> = {
  pending: "Pendente",
  confirmed: "Confirmado",
  reclassified: "Reclassificado",
  adjusted: "Caixa ajustada",
  rejected: "Rejeitado",
  manual_added: "Manual",
};

function formatMs(ms: number): string {
  const safe = Math.max(0, ms);
  const s = (safe / 1000).toFixed(1);
  return `${s}s`;
}

export interface VisionAssistancePanelProps {
  ctx: VisionAssistanceRenderContext;
  /** Permite injetar captura de quadro em testes unitários sem canvas real */
  captureFrameOverride?: (video: HTMLVideoElement) => Promise<Blob>;
  /** Intervalo de polling configurável (útil para testes rápidos) */
  pollIntervalMs?: number;
}

/**
 * Painel de assistência computacional local opcional (Bloco B — Fase 5).
 * Conecta-se exclusivamente sob ação explícita do usuário a `http://127.0.0.1:8765`
 * com token efêmero de sessão (nunca persistido em storage), respeita estado
 * degradado e preserva saída bruta + histórico de correções 2D.
 */
export function VisionAssistancePanel({
  ctx,
  captureFrameOverride,
  pollIntervalMs = 250,
}: VisionAssistancePanelProps) {
  const { pushToast } = useToast();

  // Conexão explícita (token efêmero mantido apenas em memória)
  const [sessionToken, setSessionToken] = React.useState("");
  const [showToken, setShowToken] = React.useState(false);
  const [connecting, setConnecting] = React.useState(false);
  const [report, setReport] = React.useState<EngineCapabilitiesReport | null>(
    null
  );
  const [connectionError, setConnectionError] = React.useState<string | null>(
    null
  );
  const [showSetupGuide, setShowSetupGuide] = React.useState(false);

  // Parâmetros de trecho delimitado (padrão seguro para Apple M1 8 GiB)
  const [segmentWindowSec, setSegmentWindowSec] = React.useState<number>(3);
  const [sampleFps, setSampleFps] = React.useState<number>(2);

  // Estado do job ativo
  const [activeJob, setActiveJob] = React.useState<EngineJobStatus | null>(null);
  const [lastActionKind, setLastActionKind] = React.useState<
    "detect_moment" | "track_segment" | null
  >(null);
  const [jobError, setJobError] = React.useState<string | null>(null);
  const [warnings, setWarnings] = React.useState<string[]>([]);
  const [segmentResult, setSegmentResult] =
    React.useState<TrackSegmentResponse | null>(null);
  const [activeSegmentFrameIdx, setActiveSegmentFrameIdx] = React.useState<
    number | null
  >(null);
  const [showHistory, setShowHistory] = React.useState(false);

  // Refs para descartar respostas atrasadas de jobs cancelados ou clipes anteriores
  const currentClipIdRef = React.useRef(ctx.clip.clipId);
  const activeRunTokenRef = React.useRef(0);
  const abortControllerRef = React.useRef<AbortController | null>(null);
  const activeRemoteJobIdRef = React.useRef<string | null>(null);

  // Se o usuário trocar de clipe, aborta qualquer job em voo e limpa estado de trecho
  React.useEffect(() => {
    if (currentClipIdRef.current !== ctx.clip.clipId) {
      currentClipIdRef.current = ctx.clip.clipId;
      activeRunTokenRef.current += 1;
      abortControllerRef.current?.abort();
      abortControllerRef.current = null;
      if (activeRemoteJobIdRef.current && sessionToken.trim()) {
        void cancelLocalEngineJob(sessionToken, activeRemoteJobIdRef.current);
      }
      activeRemoteJobIdRef.current = null;
      setActiveJob(null);
      setJobError(null);
      setWarnings([]);
      setSegmentResult(null);
      setActiveSegmentFrameIdx(null);
    }
  }, [ctx.clip.clipId, sessionToken]);

  // Limpa abort ao desmontar
  React.useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const editorCaps = React.useMemo(
    () =>
      resolveVisionEditorCapabilities(
        report ? report.status : "offline",
        report
          ? {
              detectMoment: report.capabilities.detect_moment,
              trackSegment: report.capabilities.track_segment,
              teamClassification: report.capabilities.team_classification,
            }
          : undefined
      ),
    [report]
  );

  const isRunningJob =
    activeJob !== null &&
    (activeJob.status === "queued" || activeJob.status === "running");

  const handleConnect = async () => {
    const trimmed = sessionToken.trim();
    if (trimmed.length < 16) {
      setConnectionError(
        "Informe o token efêmero de sessão exibido ao iniciar o motor local (mínimo 16 caracteres)."
      );
      return;
    }

    setConnecting(true);
    setConnectionError(null);
    try {
      const nextReport = await checkLocalEngineHealth(trimmed);
      setReport(nextReport);
      ctx.onEngineReportChange(nextReport);
      if (nextReport.status === "available") {
        pushToast({
          title: "Motor local conectado",
          description: `${nextReport.detector_name} pronto em ${nextReport.device.toUpperCase()} (${LOCAL_VISION_ENGINE_ORIGIN}).`,
          tone: "success",
        });
      } else if (nextReport.status === "degraded") {
        pushToast({
          title: "Motor conectado em modo degradado",
          description:
            nextReport.degraded_reason ??
            "Pesos locais ausentes; editor manual segue disponível.",
          tone: "info",
        });
      }
    } catch (err) {
      setReport(null);
      ctx.onEngineReportChange(null);
      setConnectionError(
        err instanceof Error
          ? err.message
          : "Não foi possível conectar ao motor local."
      );
    } finally {
      setConnecting(false);
    }
  };

  const handleDisconnect = () => {
    activeRunTokenRef.current += 1;
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    if (activeRemoteJobIdRef.current && sessionToken.trim()) {
      void cancelLocalEngineJob(sessionToken, activeRemoteJobIdRef.current);
    }
    activeRemoteJobIdRef.current = null;
    setReport(null);
    ctx.onEngineReportChange(null);
    setActiveJob(null);
    setJobError(null);
    setConnectionError(null);
  };

  const handleCancelActiveJob = async () => {
    activeRunTokenRef.current += 1;
    const jobIdToCancel = activeRemoteJobIdRef.current;
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    activeRemoteJobIdRef.current = null;
    if (jobIdToCancel && sessionToken.trim()) {
      await cancelLocalEngineJob(sessionToken, jobIdToCancel);
    }
    setActiveJob((prev) =>
      prev
        ? {
            ...prev,
            status: "cancelled",
            message: "Análise cancelada pelo usuário.",
          }
        : null
    );
    setJobError(null);
  };

  const handleDetectMoment = async () => {
    if (
      !report ||
      !editorCaps.aiAssistedToolsAvailable.autoPlayerDetection ||
      isRunningJob
    ) {
      return;
    }
    const targetClipId = ctx.clip.clipId;
    const runToken = ++activeRunTokenRef.current;
    const controller = new AbortController();
    abortControllerRef.current = controller;
    setLastActionKind("detect_moment");
    setJobError(null);
    setWarnings([]);

    try {
      const videoEl = ctx.getVideoElement();
      if (!videoEl) {
        throw new LocalEngineError(
          "invalid_media",
          "Elemento de vídeo local indisponível para capturar o momento."
        );
      }
      videoEl.pause();

      setActiveJob({
        job_id: "pending_local",
        kind: "detect_moment",
        status: "queued",
        progress_pct: 5,
        message: "Capturando quadro atual localmente...",
        error: null,
      });

      const captureFn = captureFrameOverride ?? captureVideoFrameJpeg;
      const frameBlob = await captureFn(videoEl);

      if (
        runToken !== activeRunTokenRef.current ||
        currentClipIdRef.current !== targetClipId
      ) {
        return;
      }

      const submitted = await submitDetectMomentJob({
        sessionToken,
        frameBlob,
        clipId: targetClipId,
        cameraShotId: ctx.activeCameraShotId,
        momentId: ctx.activeMomentId,
        timestampMs: ctx.currentTimeMs,
        frameIndex: ctx.confirmedFrameIndex,
        timingPrecision: ctx.timingPrecision,
        signal: controller.signal,
      });

      if (
        runToken !== activeRunTokenRef.current ||
        currentClipIdRef.current !== targetClipId
      ) {
        void cancelLocalEngineJob(sessionToken, submitted.job_id);
        return;
      }

      activeRemoteJobIdRef.current = submitted.job_id;
      setActiveJob(submitted);

      const finalStatus = await pollLocalEngineJobUntilDone({
        sessionToken,
        jobId: submitted.job_id,
        signal: controller.signal,
        pollIntervalMs,
        onUpdate: (st) => {
          if (
            runToken === activeRunTokenRef.current &&
            currentClipIdRef.current === targetClipId
          ) {
            setActiveJob(st);
          }
        },
      });

      if (
        runToken !== activeRunTokenRef.current ||
        currentClipIdRef.current !== targetClipId
      ) {
        return;
      }

      activeRemoteJobIdRef.current = null;

      if (finalStatus.status === "failed") {
        setJobError(finalStatus.error || "Falha ao analisar o momento.");
        return;
      }
      if (finalStatus.status === "cancelled") {
        return;
      }
      if (!finalStatus.result_moment) {
        setJobError("O motor concluiu sem retornar o payload de detecções.");
        return;
      }

      const result = finalStatus.result_moment;
      // Garante vinculação estrita ao clipe atual antes de aplicar
      if (result.clip_id !== currentClipIdRef.current) {
        return;
      }

      setWarnings(result.warnings);
      setSegmentResult(null);
      setActiveSegmentFrameIdx(null);
      ctx.onApplyMomentDetections({
        jobId: result.job_id,
        raw: result.raw_detections,
        reviewed: result.detections,
        cameraShotId: result.camera_shot_id,
      });

      pushToast({
        title: "Detecção do momento concluída",
        description: `${result.detections.length} jogador(es) visível(is) em ${Math.round(result.inference_ms)} ms (${result.backend_used}). Revise abaixo.`,
        tone: "success",
      });
    } catch (err) {
      if (
        runToken !== activeRunTokenRef.current ||
        currentClipIdRef.current !== targetClipId
      ) {
        return;
      }
      activeRemoteJobIdRef.current = null;
      if (err instanceof LocalEngineError && err.code === "cancelled") {
        setActiveJob((prev) =>
          prev
            ? { ...prev, status: "cancelled", message: "Análise cancelada." }
            : null
        );
        return;
      }
      const message =
        err instanceof Error
          ? err.message
          : "Erro inesperado na análise do momento.";
      setJobError(message);
      setActiveJob(null);
      if (err instanceof LocalEngineError && err.code === "offline") {
        setReport(null);
        ctx.onEngineReportChange(null);
      }
    }
  };

  const handleTrackSegment = async () => {
    if (
      !report ||
      !editorCaps.aiAssistedToolsAvailable.trackSegment ||
      isRunningJob
    ) {
      return;
    }
    const targetClipId = ctx.clip.clipId;
    const runToken = ++activeRunTokenRef.current;
    const controller = new AbortController();
    abortControllerRef.current = controller;
    setLastActionKind("track_segment");
    setJobError(null);
    setWarnings([]);

    const maxAllowedMs = Math.round(report.max_segment_duration_s * 1000);
    const desiredWindowMs = Math.min(segmentWindowSec * 1000, maxAllowedMs);
    const startMs = Math.max(
      0,
      Math.min(ctx.currentTimeMs, Math.max(0, ctx.clip.durationMs - 400))
    );
    const endMs = Math.min(ctx.clip.durationMs, startMs + desiredWindowMs);

    if (endMs - startMs < 200) {
      setJobError(
        "Posicione o vídeo um pouco antes do final para definir um trecho válido."
      );
      return;
    }

    try {
      ctx.getVideoElement()?.pause();
      setActiveJob({
        job_id: "pending_segment",
        kind: "track_segment",
        status: "queued",
        progress_pct: 5,
        message: `Enviando trecho (${formatMs(startMs)} → ${formatMs(endMs)}) ao motor local...`,
        error: null,
      });

      const submitted = await submitTrackSegmentJob({
        sessionToken,
        videoFile: ctx.clip.file,
        clipId: targetClipId,
        cameraShotId: ctx.activeCameraShotId,
        startMs,
        endMs,
        sampleFps,
        signal: controller.signal,
      });

      if (
        runToken !== activeRunTokenRef.current ||
        currentClipIdRef.current !== targetClipId
      ) {
        void cancelLocalEngineJob(sessionToken, submitted.job_id);
        return;
      }

      activeRemoteJobIdRef.current = submitted.job_id;
      setActiveJob(submitted);

      const finalStatus = await pollLocalEngineJobUntilDone({
        sessionToken,
        jobId: submitted.job_id,
        signal: controller.signal,
        pollIntervalMs,
        onUpdate: (st) => {
          if (
            runToken === activeRunTokenRef.current &&
            currentClipIdRef.current === targetClipId
          ) {
            setActiveJob(st);
          }
        },
      });

      if (
        runToken !== activeRunTokenRef.current ||
        currentClipIdRef.current !== targetClipId
      ) {
        return;
      }

      activeRemoteJobIdRef.current = null;

      if (finalStatus.status === "failed") {
        setJobError(finalStatus.error || "Falha ao rastrear o trecho.");
        return;
      }
      if (finalStatus.status === "cancelled") {
        return;
      }
      if (!finalStatus.result_segment) {
        setJobError("O motor concluiu sem retornar quadros rastreados.");
        return;
      }

      const seg = finalStatus.result_segment;
      if (seg.clip_id !== currentClipIdRef.current) {
        return;
      }

      setSegmentResult(seg);
      setWarnings(seg.warnings);
      if (seg.frames.length > 0) {
        const firstFrame = seg.frames[0]!;
        setActiveSegmentFrameIdx(0);
        ctx.onSeekMs(firstFrame.timestamp_ms);
        ctx.onApplyMomentDetections({
          jobId: seg.job_id,
          raw: firstFrame.detections,
          reviewed: firstFrame.detections,
          cameraShotId: firstFrame.camera_shot_id,
        });
      }

      if (seg.camera_cuts.length > 0) {
        const lastCut = seg.camera_cuts[seg.camera_cuts.length - 1]!;
        ctx.onCameraShotDetected(lastCut.new_camera_shot_id);
      }

      pushToast({
        title: "Trecho analisado localmente",
        description: `${seg.frames.length} quadro(s) processado(s)${
          seg.camera_cuts.length > 0
            ? ` · ${seg.camera_cuts.length} corte(s) de câmera detectado(s)`
            : ""
        }.`,
        tone: "success",
      });
    } catch (err) {
      if (
        runToken !== activeRunTokenRef.current ||
        currentClipIdRef.current !== targetClipId
      ) {
        return;
      }
      activeRemoteJobIdRef.current = null;
      if (err instanceof LocalEngineError && err.code === "cancelled") {
        setActiveJob((prev) =>
          prev
            ? { ...prev, status: "cancelled", message: "Análise cancelada." }
            : null
        );
        return;
      }
      const message =
        err instanceof Error
          ? err.message
          : "Erro inesperado ao rastrear trecho.";
      setJobError(message);
      setActiveJob(null);
      if (err instanceof LocalEngineError && err.code === "offline") {
        setReport(null);
        ctx.onEngineReportChange(null);
      }
    }
  };

  const handleSelectSegmentFrame = (idx: number) => {
    if (!segmentResult || !segmentResult.frames[idx]) return;
    const frame = segmentResult.frames[idx]!;
    setActiveSegmentFrameIdx(idx);
    ctx.onSeekMs(frame.timestamp_ms);
    ctx.onApplyMomentDetections({
      jobId: segmentResult.job_id,
      raw: frame.detections,
      reviewed: frame.detections,
      cameraShotId: frame.camera_shot_id,
    });
  };

  const handleReviewAction = (
    detectionId: string,
    action: "confirm" | "reclassify" | "reject",
    teamId?: TeamId
  ) => {
    const res = applyDetection2DReview({
      reviewed: ctx.assistedReviewed,
      history: ctx.correctionHistory2d,
      detectionId,
      action,
      newTeamId: teamId,
      correctionId: `corr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      reason:
        action === "confirm"
          ? "Detecção 2D confirmada pelo analista"
          : action === "reject"
            ? "Falso positivo rejeitado pelo analista"
            : `Equipe reclassificada manualmente para ${TEAM_LABELS[teamId ?? "unknown"]}`,
    });
    ctx.onUpdateReviewedDetections(res.reviewed, res.history);
  };

  const activeFrameMissing =
    segmentResult && activeSegmentFrameIdx !== null
      ? segmentResult.frames[activeSegmentFrameIdx]?.missing_observations ?? []
      : [];

  return (
    <div className="flex flex-col gap-3">
      {/* Bloco de Conexão Explícita e Status do Motor Local */}
      <div className="flex flex-col gap-2 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-bg-canvas)] p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--color-text-primary)]">
            <Cpu className="h-3.5 w-3.5 text-[var(--color-primary-text)]" aria-hidden="true" />
            <span>Motor local (127.0.0.1)</span>
          </div>
          <Badge
            tone={
              report?.status === "available"
                ? "success"
                : report?.status === "degraded"
                  ? "warning"
                  : report?.status === "error"
                    ? "error"
                    : "neutral"
            }
          >
            {report
              ? report.status === "available"
                ? `Pronto (${report.device.toUpperCase()})`
                : report.status === "degraded"
                  ? "Degradado"
                  : "Indisponível"
              : "Desconectado"}
          </Badge>
        </div>

        {!report ? (
          <>
            <p className="text-[11px] leading-relaxed text-[var(--color-text-secondary)]">
              Opcional. O editor manual segue 100% ativo offline. Para usar
              detecção assistida local, inicie o motor em{" "}
              <code className="font-mono text-[10px] text-[var(--color-primary-text)]">
                {LOCAL_VISION_ENGINE_ORIGIN}
              </code>{" "}
              e informe o token efêmero exibido no terminal.
            </p>

            <div className="flex items-center gap-1.5">
              <div className="relative flex-1">
                <KeyRound
                  className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--color-text-muted)]"
                  aria-hidden="true"
                />
                <input
                  type={showToken ? "text" : "password"}
                  aria-label="Token efêmero da sessão do motor local"
                  placeholder="Cole o token da sessão local..."
                  value={sessionToken}
                  onChange={(e) => setSessionToken(e.target.value)}
                  autoComplete="off"
                  spellCheck={false}
                  className="min-h-[40px] w-full rounded-[var(--radius-sm)] border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] pl-8 pr-8 font-mono text-[11px] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)]"
                />
                <button
                  type="button"
                  aria-label={showToken ? "Ocultar token" : "Mostrar token"}
                  onClick={() => setShowToken((v) => !v)}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex h-7 w-7 items-center justify-center rounded text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] cursor-pointer"
                >
                  {showToken ? (
                    <EyeOff className="h-3.5 w-3.5" />
                  ) : (
                    <Eye className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </div>

            {connectionError && (
              <div
                role="alert"
                className="flex items-start gap-1.5 rounded border border-[var(--color-error-border)] bg-[var(--color-error-soft)] px-2.5 py-2 text-[11px] text-[var(--color-error)]"
              >
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                <span>{connectionError}</span>
              </div>
            )}

            <Button
              variant="primary"
              size="md"
              fullWidth
              disabled={connecting}
              leftIcon={<Plug className="h-4 w-4" />}
              onClick={() => void handleConnect()}
            >
              {connecting ? "Verificando motor local..." : "Conectar motor local"}
            </Button>

            <button
              type="button"
              onClick={() => setShowSetupGuide((v) => !v)}
              className="inline-flex items-center justify-between text-[11px] text-[var(--color-primary-text)] hover:underline cursor-pointer pt-0.5"
            >
              <span className="inline-flex items-center gap-1">
                <Terminal className="h-3 w-3" />
                Como iniciar o motor Python local
              </span>
              {showSetupGuide ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>

            {showSetupGuide && (
              <div className="rounded border border-[var(--color-border-subtle)] bg-[var(--color-bg-canvas)] p-2.5 font-mono text-[10px] leading-relaxed text-[var(--color-text-secondary)] space-y-1">
                <p className="text-[var(--color-text-primary)]">
                  # 1. Ative o ambiente em services/vision-engine
                </p>
                <p>source services/vision-engine/.venv/bin/activate</p>
                <p className="text-[var(--color-text-primary)] pt-1">
                  # 2. Inicie o serviço loopback (imprime o token)
                </p>
                <p>python -m ginga_vision_engine.server --port 8765</p>
                <p className="pt-1 font-sans text-[10px] text-[var(--color-text-muted)]">
                  Pesos esperados: data/models/rf-detr-small.pth (Apache-2.0,
                  não versionados).
                </p>
              </div>
            )}
          </>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-[var(--color-text-secondary)]">
              <span>
                {report.detector_name} · {report.tracker_name}
              </span>
              <button
                type="button"
                onClick={handleDisconnect}
                className="inline-flex items-center gap-1 text-[11px] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] cursor-pointer"
              >
                <PlugZap className="h-3 w-3" />
                Desconectar
              </button>
            </div>

            {report.status === "degraded" && (
              <div
                role="status"
                className="rounded border border-[var(--color-warning-border)] bg-[var(--color-warning-soft)] p-2.5 text-[11px] text-[var(--color-warning)]"
              >
                <p className="font-semibold">
                  Assistência indisponível (modo degradado)
                </p>
                <p className="mt-0.5 leading-relaxed">
                  {report.degraded_reason ??
                    "Pesos locais ausentes. Posicione rf-detr-small.pth em data/models/ e reconecte."}
                </p>
                <p className="mt-1 text-[10px] text-[var(--color-warning)]/80">
                  O editor manual de desenhos e momentos permanece integralmente
                  disponível.
                </p>
              </div>
            )}

            {/* Ações explícitas de análise (somente quando efetivamente suportadas!) */}
            <div className="flex flex-col gap-2 pt-1">
              <Button
                variant="primary"
                size="md"
                fullWidth
                disabled={
                  !editorCaps.aiAssistedToolsAvailable.autoPlayerDetection ||
                  isRunningJob
                }
                leftIcon={<ScanSearch className="h-4 w-4" />}
                onClick={() => void handleDetectMoment()}
              >
                Analisar momento ({formatMs(ctx.currentTimeMs)})
              </Button>

              <div className="rounded border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] p-2 space-y-2">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-medium text-[var(--color-text-primary)]">
                    Trecho delimitado (ByteTrack)
                  </span>
                  <span className="font-mono text-[10px] text-[var(--color-text-muted)]">
                    máx {report.max_segment_duration_s}s
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                  <label className="flex flex-col gap-0.5">
                    <span className="text-[10px] text-[var(--color-text-muted)]">
                      Janela (s)
                    </span>
                    <select
                      aria-label="Duração da janela do trecho em segundos"
                      value={segmentWindowSec}
                      onChange={(e) => setSegmentWindowSec(Number(e.target.value))}
                      disabled={isRunningJob}
                      className="min-h-[34px] rounded border border-[var(--color-border-subtle)] bg-[var(--color-bg-canvas)] px-2 text-xs text-[var(--color-text-primary)]"
                    >
                      <option value={2}>2 segundos</option>
                      <option value={3}>3 segundos</option>
                      <option value={5}>5 segundos</option>
                      <option value={10}>10 segundos</option>
                    </select>
                  </label>
                  <label className="flex flex-col gap-0.5">
                    <span className="text-[10px] text-[var(--color-text-muted)]">
                      Amostragem
                    </span>
                    <select
                      aria-label="Taxa de amostragem do trecho"
                      value={sampleFps}
                      onChange={(e) => setSampleFps(Number(e.target.value))}
                      disabled={isRunningJob}
                      className="min-h-[34px] rounded border border-[var(--color-border-subtle)] bg-[var(--color-bg-canvas)] px-2 text-xs text-[var(--color-text-primary)]"
                    >
                      <option value={2}>2 fps (leve M1)</option>
                      <option value={4}>4 fps (padrão)</option>
                      <option value={6}>6 fps (detalhado)</option>
                    </select>
                  </label>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  fullWidth
                  disabled={
                    !editorCaps.aiAssistedToolsAvailable.trackSegment ||
                    isRunningJob
                  }
                  leftIcon={<Video className="h-3.5 w-3.5" />}
                  onClick={() => void handleTrackSegment()}
                >
                  Analisar trecho ({segmentWindowSec}s)
                </Button>
              </div>
            </div>
          </>
        )}

        {/* Progresso, cancelamento e retry */}
        {activeJob && (
          <div className="rounded border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] p-2.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] uppercase text-[var(--color-primary-text)]">
                {activeJob.status === "running" || activeJob.status === "queued"
                  ? `Em andamento · ${Math.round(activeJob.progress_pct)}%`
                  : activeJob.status === "completed"
                    ? "Concluído"
                    : activeJob.status === "cancelled"
                      ? "Cancelado"
                      : "Falhou"}
              </span>
              {isRunningJob && (
                <button
                  type="button"
                  onClick={() => void handleCancelActiveJob()}
                  className="inline-flex min-h-[28px] items-center gap-1 rounded border border-[var(--color-error-border)] bg-[var(--color-error-soft)] px-2 text-[11px] font-medium text-[var(--color-error)] cursor-pointer"
                >
                  <X className="h-3 w-3" />
                  Cancelar
                </button>
              )}
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--color-bg-canvas)]">
              <div
                className="h-full bg-[#2F6BFF] transition-all duration-150"
                style={{ width: `${Math.min(100, Math.max(4, activeJob.progress_pct))}%` }}
              />
            </div>
            {activeJob.message && (
              <p className="mt-1 text-[11px] text-[var(--color-text-secondary)]">
                {activeJob.message}
              </p>
            )}
          </div>
        )}

        {jobError && (
          <div
            role="alert"
            className="flex flex-col gap-2 rounded border border-[var(--color-error-border)] bg-[var(--color-error-soft)] p-2.5 text-[11px] text-[var(--color-error)]"
          >
            <div className="flex items-start gap-1.5">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
              <span>{jobError}</span>
            </div>
            {report && lastActionKind && !isRunningJob && (
              <Button
                variant="secondary"
                size="sm"
                leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
                onClick={() =>
                  void (lastActionKind === "detect_moment"
                    ? handleDetectMoment()
                    : handleTrackSegment())
                }
              >
                Tentar novamente
              </Button>
            )}
          </div>
        )}

        {warnings.length > 0 && (
          <div className="rounded border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] px-2.5 py-1.5 text-[11px] text-[var(--color-text-secondary)] space-y-0.5">
            {warnings.map((w, i) => (
              <p key={i}>• {w}</p>
            ))}
          </div>
        )}
      </div>

      {/* Cortes de câmera e seletor de quadros do trecho (quando houver resultado de trecho) */}
      {segmentResult && (
        <div className="flex flex-col gap-2 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-bg-canvas)] p-2.5">
          {segmentResult.camera_cuts.length > 0 && (
            <div className="rounded border border-[var(--color-warning-border)] bg-[var(--color-warning-soft)] px-2.5 py-2 text-[11px] text-[var(--color-warning)]">
              <p className="inline-flex items-center gap-1 font-semibold">
                <Scissors className="h-3.5 w-3.5" />
                Corte(s) de câmera detectado(s) — rastros reiniciados
              </p>
              {segmentResult.camera_cuts.map((cut, i) => (
                <p key={i} className="mt-0.5 font-mono text-[10px]">
                  {formatMs(cut.timestamp_ms)}: {cut.previous_camera_shot_id} →{" "}
                  {cut.new_camera_shot_id} ({cut.tracks_reset_count} track(s)
                  encerrado(s))
                </p>
              ))}
            </div>
          )}

          <div className="flex items-center justify-between text-[11px]">
            <span className="font-mono text-[10px] uppercase text-[var(--color-text-muted)]">
              Quadros do trecho ({segmentResult.frames.length})
            </span>
            <span className="font-mono text-[10px] text-[var(--color-primary-text)]">
              {formatMs(segmentResult.start_ms)} – {formatMs(segmentResult.end_ms)}
            </span>
          </div>
          <div className="flex flex-wrap gap-1 max-h-[96px] overflow-y-auto">
            {segmentResult.frames.map((fr, idx) => (
              <button
                key={`${fr.frame_index}-${idx}`}
                type="button"
                onClick={() => handleSelectSegmentFrame(idx)}
                className={`min-h-[30px] rounded px-2 font-mono text-[10px] border cursor-pointer ${
                  activeSegmentFrameIdx === idx
                    ? "border-[var(--color-primary-text)] bg-[var(--color-primary-soft)] text-[var(--color-text-primary)]"
                    : "border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
                }`}
              >
                {formatMs(fr.timestamp_ms)} · {fr.camera_shot_id} ({fr.detections.length})
              </button>
            ))}
          </div>

          {activeFrameMissing.length > 0 && (
            <p className="text-[10px] text-[var(--color-text-muted)]">
              Ausências/oclusões explícitas neste quadro:{" "}
              <strong className="text-[var(--color-text-secondary)]">
                {activeFrameMissing.length}
              </strong>{" "}
              (nunca convertidas em coordenadas).
            </p>
          )}
        </div>
      )}

      {/* Revisão Humana das Detecções 2D */}
      <div className="flex flex-col gap-2 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-bg-canvas)] p-2.5">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--color-text-muted)]">
            Revisão 2D ({ctx.assistedReviewed.length} jogador(es))
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={ctx.onToggleAssistedLayer}
              className="inline-flex min-h-[30px] items-center gap-1 rounded border border-[var(--color-border-subtle)] px-2 text-[10px] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] cursor-pointer"
            >
              {ctx.showAssistedLayer ? (
                <>
                  <Eye className="h-3 w-3" /> Visível
                </>
              ) : (
                <>
                  <EyeOff className="h-3 w-3" /> Oculta
                </>
              )}
            </button>
            <button
              type="button"
              onClick={ctx.onStartManualBoxTool}
              className="inline-flex min-h-[30px] items-center gap-1 rounded border border-[var(--color-primary-text)]/60 bg-[var(--color-primary-soft)] px-2 text-[10px] font-medium text-[var(--color-primary-text)] hover:text-[var(--color-text-primary)] cursor-pointer"
            >
              <SquarePlus className="h-3 w-3" />+ Jogador
            </button>
          </div>
        </div>

        <p className="text-[10px] text-[var(--color-text-muted)] leading-snug">
          Observações em pixels (2D) sem identidade nominal. Sem calibração
          espacial validada, a posição em metros permanece{" "}
          <strong className="text-[var(--color-text-secondary)]">
            indisponível
          </strong>
          .
        </p>

        {ctx.assistedReviewed.length === 0 ? (
          <p className="rounded border border-dashed border-[var(--color-border-subtle)] p-2.5 text-[11px] text-[var(--color-text-secondary)]">
            Nenhuma detecção 2D neste momento. Execute{" "}
            <strong>Analisar momento</strong> ou clique em{" "}
            <strong>+ Jogador</strong> para incluir uma caixa manualmente.
          </p>
        ) : (
          <ul className="flex flex-col gap-1.5 max-h-[290px] overflow-y-auto">
            {ctx.assistedReviewed.map((det) => {
              const selected = ctx.selectedDetectionId === det.detection_id;
              const rejected = det.review_status === "rejected";
              return (
                <li
                  key={det.detection_id}
                  className={`flex flex-col gap-1.5 rounded border p-2 text-xs transition-colors ${
                    selected
                      ? "border-[var(--color-accent)] bg-[var(--color-accent-soft)]"
                      : "border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)]"
                  } ${rejected ? "opacity-55" : ""}`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <button
                      type="button"
                      onClick={() => ctx.onSelectDetection(det.detection_id)}
                      className="flex min-w-0 items-center gap-1.5 text-left cursor-pointer"
                    >
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: TEAM_DOT_COLORS[det.team_id] }}
                      />
                      <span className="truncate font-semibold text-[var(--color-text-primary)]">
                        {det.track_id ?? "Sem track (pontual/Q0)"}
                      </span>
                    </button>
                    <span className="font-mono text-[10px] text-[var(--color-text-muted)]">
                      {det.detection_confidence !== null
                        ? `${Math.round(det.detection_confidence * 100)}%`
                        : "Manual"}{" "}
                      · {REVIEW_BADGE_LABELS[det.review_status]}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1">
                    <select
                      aria-label={`Reclassificar equipe de ${det.detection_id}`}
                      value={det.team_id}
                      onChange={(e) =>
                        handleReviewAction(
                          det.detection_id,
                          "reclassify",
                          e.target.value as TeamId
                        )
                      }
                      className="min-h-[30px] rounded border border-[var(--color-border-subtle)] bg-[var(--color-bg-canvas)] px-1.5 text-[11px] text-[var(--color-text-primary)]"
                    >
                      <option value="team_a">Time A</option>
                      <option value="team_b">Time B</option>
                      <option value="goalkeeper">Goleiro</option>
                      <option value="referee">Árbitro</option>
                      <option value="unknown">Desconhecida</option>
                    </select>

                    <button
                      type="button"
                      aria-label={`Confirmar ${det.detection_id}`}
                      onClick={() =>
                        handleReviewAction(det.detection_id, "confirm")
                      }
                      className="inline-flex min-h-[30px] items-center gap-1 rounded border border-[var(--color-success-border)] bg-[var(--color-success-soft)] px-2 text-[10px] font-medium text-[var(--color-success)] cursor-pointer"
                    >
                      <Check className="h-3 w-3" />
                      Confirmar
                    </button>

                    <button
                      type="button"
                      aria-label={`Ajustar caixa de ${det.detection_id}`}
                      onClick={() => {
                        ctx.onSelectDetection(det.detection_id);
                        pushToast({
                          title: "Ajuste de caixa ativo",
                          description:
                            "Arraste a alça ciano no canto inferior direito da caixa sobre o vídeo.",
                          tone: "info",
                        });
                      }}
                      className="inline-flex min-h-[30px] items-center gap-1 rounded border border-[var(--color-border-subtle)] px-2 text-[10px] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] cursor-pointer"
                    >
                      <SlidersHorizontal className="h-3 w-3" />
                      Ajustar
                    </button>

                    <button
                      type="button"
                      aria-label={`Rejeitar falso positivo ${det.detection_id}`}
                      onClick={() =>
                        handleReviewAction(det.detection_id, "reject")
                      }
                      className="inline-flex min-h-[30px] items-center gap-1 rounded border border-[var(--color-error-border)] bg-[var(--color-error-soft)] px-2 text-[10px] text-[var(--color-error)] cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                      Rejeitar
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {/* Histórico de correções 2D preservando saída bruta */}
        {(ctx.assistedRaw.length > 0 || ctx.correctionHistory2d.length > 0) && (
          <div className="border-t border-[var(--color-border-subtle)] pt-2">
            <button
              type="button"
              onClick={() => setShowHistory((v) => !v)}
              className="flex w-full items-center justify-between text-[11px] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] cursor-pointer"
            >
              <span className="inline-flex items-center gap-1">
                <History className="h-3.5 w-3.5 text-[var(--color-primary-text)]" />
                Auditoria 2D ({ctx.assistedRaw.length} brutas ·{" "}
                {ctx.correctionHistory2d.length} correção(ões))
              </span>
              {showHistory ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>

            {showHistory && (
              <div className="mt-1.5 flex flex-col gap-1 max-h-[140px] overflow-y-auto font-mono text-[10px] text-[var(--color-text-muted)]">
                {ctx.correctionHistory2d.length === 0 ? (
                  <p>Nenhuma correção manual registrada ainda.</p>
                ) : (
                  ctx.correctionHistory2d.map((item) => (
                    <div
                      key={item.correction_id}
                      className="rounded border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] px-2 py-1"
                    >
                      <p className="text-[var(--color-text-primary)]">
                        {item.action} · {item.detection_id}
                      </p>
                      <p>
                        {item.before ? TEAM_LABELS[item.before.team_id] : "novo"} →{" "}
                        {TEAM_LABELS[item.after.team_id]} ({item.origin})
                      </p>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
