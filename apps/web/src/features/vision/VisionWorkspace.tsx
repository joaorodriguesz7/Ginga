"use client";

import * as React from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  Circle,
  Cpu,
  Eclipse,
  Eye,
  EyeOff,
  FolderOpen,
  Hexagon,
  Lock,
  Maximize2,
  MousePointer2,
  PanelRightClose,
  PanelRightOpen,
  Pause,
  Pencil,
  Pentagon,
  Play,
  Plus,
  Redo2,
  Route,
  Save,
  SkipBack,
  SkipForward,
  Snowflake,
  Sparkles,
  SquareDashed,
  Trash2,
  Type,
  Undo2,
  UserPlus,
} from "lucide-react";
import type {
  AssistedDetection2D,
  BBoxPx,
  ClipFingerprint,
  Detection2DCorrectionAudit,
  EngineCapabilitiesReport,
  FrameTimingPrecision,
  MomentSpatialRevision,
  TeamId,
  VideoAnnotation,
  VisionClipSession,
  VisionMomentRecord,
  VisionSimulationRecord,
} from "@ginga/contracts";
import {
  createUndoStack,
  createVisionSimulationFromRevision,
  fingerprintsMatch,
  invalidateSpatialRevisionOnCameraCut,
  isAnnotationVisibleAtTime,
  pushUndoState,
  redoStackStep,
  resolveVisionEditorCapabilities,
  sanitizeClipDisplayName,
  undoStackStep,
  validateLocalVideoMetadata,
  type UndoStack,
} from "@ginga/domain";
import { BottomSheet, Button, Surface, useToast } from "@/design-system";
import { computeLocalClipFingerprint } from "@/lib/vision/clipFingerprint";
import {
  captureFrozenFrameInMemory,
  computeFrameVisualIdentityHash,
} from "@/lib/vision/frameIdentity";
import {
  getFrameStepSeconds,
  probeMp4FrameTiming,
  resolveConfirmedFrameIndex,
  type Mp4TimingProbeResult,
} from "@/lib/vision/mp4Timing";
import {
  deleteSimulationRecord,
  deleteVisionSession,
  findVisionSessionByFingerprint,
  getVisionStorageStatus,
  listSimulationsForClip,
  listSpatialRevisionsForClip,
  listVisionSessions,
  saveSimulationRecord,
  saveSpatialRevision,
  saveVisionSession,
  type VisionStorageStatus,
} from "@/lib/vision/visionRepository";
import {
  VideoAnnotationCanvas,
  type VisionEditorTool,
} from "./VideoAnnotationCanvas";
import {
  VisionField3DWorkspace,
  type FrozenMomentSnapshot,
} from "./VisionField3DWorkspace";
import { VisionSimulationWorkspace } from "./VisionSimulationWorkspace";

type VisionMode = "video" | "field3d" | "simulation";
type PlaybackRate = 0.25 | 0.5 | 1;
type SidePanelTab = "moments" | "assist";

export interface LoadedLocalClip {
  clipId: string;
  file: File;
  displayName: string;
  objectUrl: string;
  durationMs: number;
  width: number;
  height: number;
  fingerprint: ClipFingerprint;
  timingProbe: Mp4TimingProbeResult;
  advisories: string[];
}

export interface VisionAssistanceRenderContext {
  clip: LoadedLocalClip;
  getVideoElement: () => HTMLVideoElement | null;
  currentTimeMs: number;
  confirmedFrameIndex: number | null;
  timingPrecision: FrameTimingPrecision;
  activeCameraShotId: string;
  activeMomentId: string;
  assistedRaw: readonly AssistedDetection2D[];
  assistedReviewed: readonly AssistedDetection2D[];
  correctionHistory2d: readonly Detection2DCorrectionAudit[];
  selectedDetectionId: string | null;
  showAssistedLayer: boolean;
  onToggleAssistedLayer: () => void;
  onSelectDetection: (id: string | null) => void;
  onStartManualBoxTool: () => void;
  onApplyMomentDetections: (payload: {
    jobId: string;
    raw: AssistedDetection2D[];
    reviewed: AssistedDetection2D[];
    cameraShotId: string;
  }) => void;
  onUpdateReviewedDetections: (
    nextReviewed: AssistedDetection2D[],
    nextHistory: Detection2DCorrectionAudit[]
  ) => void;
  onCameraShotDetected: (newShotId: string) => void;
  onSeekMs: (targetMs: number) => void;
  onEngineReportChange: (report: EngineCapabilitiesReport | null) => void;
}

export interface VisionWorkspaceProps {
  /** Renderizador opcional do Bloco B (Assistência local Python) */
  renderAssistancePanel?: (ctx: VisionAssistanceRenderContext) => React.ReactNode;
}

const TOOL_ITEMS: Array<{
  id: VisionEditorTool;
  label: string;
  shortLabel: string;
  icon: React.ReactNode;
}> = [
  { id: "select", label: "Selecionar e mover", shortLabel: "Selecionar", icon: <MousePointer2 className="h-4 w-4" /> },
  { id: "player_marker", label: "Marcar jogador", shortLabel: "Jogador", icon: <UserPlus className="h-4 w-4" /> },
  { id: "spotlight", label: "Foco luminoso", shortLabel: "Foco", icon: <Sparkles className="h-4 w-4" /> },
  { id: "circle", label: "Círculo tático", shortLabel: "Círculo", icon: <Circle className="h-4 w-4" /> },
  { id: "arrow", label: "Seta de movimento", shortLabel: "Seta", icon: <ArrowUpRight className="h-4 w-4" /> },
  { id: "pass_line", label: "Linha de passe", shortLabel: "Passe", icon: <Route className="h-4 w-4" /> },
  { id: "compactness_polygon", label: "Polígono de compactação", shortLabel: "Polígono", icon: <Pentagon className="h-4 w-4" /> },
  { id: "free_zone", label: "Zona livre", shortLabel: "Zona", icon: <SquareDashed className="h-4 w-4" /> },
  { id: "manual_trail", label: "Rastro manual", shortLabel: "Rastro", icon: <Hexagon className="h-4 w-4" /> },
  { id: "selective_dimming", label: "Escurecimento seletivo", shortLabel: "Escurecer", icon: <Eclipse className="h-4 w-4" /> },
  { id: "text", label: "Texto tático", shortLabel: "Texto", icon: <Type className="h-4 w-4" /> },
];

const DESKTOP_PRIMARY_TOOL_IDS = new Set<VisionEditorTool>([
  "select",
  "player_marker",
  "spotlight",
  "arrow",
  "pass_line",
  "free_zone",
  "text",
]);

const MOBILE_PRIMARY_TOOL_IDS = new Set<VisionEditorTool>([
  "select",
  "spotlight",
  "pass_line",
  "arrow",
]);

const COLOR_SWATCHES = [
  { hex: "#2F6BFF", label: "Azul telemetria" },
  { hex: "#00D1FF", label: "Ciano tático" },
  { hex: "#F59E0B", label: "Âmbar destaque" },
  { hex: "#10B981", label: "Verde espaço" },
  { hex: "#EF4444", label: "Vermelho alerta" },
  { hex: "#F8FAFC", label: "Branco alto contraste" },
];

function formatTimecode(ms: number): string {
  const safe = Math.max(0, ms);
  const totalSec = Math.floor(safe / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  const tenths = Math.floor((safe % 1000) / 100);
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}.${tenths}`;
}

function makeClientId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Decodifica metadados reais do vídeo local via `<video>` temporário fora da tela,
 * rejeitando arquivos corrompidos ou inválidos antes de substituir o clipe atual.
 */
function probeVideoElementMetadata(
  objectUrl: string
): Promise<{ durationS: number; width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const el = document.createElement("video");
    el.preload = "metadata";
    el.muted = true;
    const cleanup = () => {
      el.removeAttribute("src");
      el.load();
    };
    const timer = window.setTimeout(() => {
      cleanup();
      reject(
        new Error(
          "Tempo esgotado ao decodificar os metadados do vídeo. Verifique se o codec é compatível (MP4 H.264)."
        )
      );
    }, 10000);

    el.onloadedmetadata = () => {
      window.clearTimeout(timer);
      const durationS = el.duration;
      const width = el.videoWidth;
      const height = el.videoHeight;
      cleanup();
      resolve({ durationS, width, height });
    };
    el.onerror = () => {
      window.clearTimeout(timer);
      cleanup();
      reject(
        new Error(
          "Não foi possível decodificar o arquivo de vídeo. Priorize MP4 (H.264) válido."
        )
      );
    };
    el.src = objectUrl;
  });
}

export function VisionWorkspace({
  renderAssistancePanel,
}: VisionWorkspaceProps) {
  const { pushToast } = useToast();

  const [mode, setMode] = React.useState<VisionMode>("video");
  const [savedSessions, setSavedSessions] = React.useState<VisionClipSession[]>(
    []
  );
  const [storageStatus, setStorageStatus] = React.useState<VisionStorageStatus>({
    mode: "indexeddb",
    warning: null,
  });

  // Estado do clipe local carregado (File + Object URL temporária)
  const [clip, setClip] = React.useState<LoadedLocalClip | null>(null);
  const [loadingClip, setLoadingClip] = React.useState(false);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [reopenTargetSession, setReopenTargetSession] =
    React.useState<VisionClipSession | null>(null);
  const [dragActive, setDragActive] = React.useState(false);

  // Reprodução e tempo sincronizado
  const videoRef = React.useRef<HTMLVideoElement | null>(null);
  const stageContainerRef = React.useRef<HTMLDivElement | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const clipLoadTokenRef = React.useRef(0);
  const objectUrlRef = React.useRef<string | null>(null);

  const [isPlaying, setIsPlaying] = React.useState(false);
  const [playbackRate, setPlaybackRate] = React.useState<PlaybackRate>(1);
  const [currentTimeMs, setCurrentTimeMs] = React.useState(0);
  const [timingPrecision, setTimingPrecision] =
    React.useState<FrameTimingPrecision>("approximate");
  const [isFrozen, setIsFrozen] = React.useState(false);
  const [activeCameraShotId, setActiveCameraShotId] = React.useState("shot_01");

  // Ferramentas e camada de desenho com Undo/Redo
  const [activeTool, setActiveTool] = React.useState<VisionEditorTool>("select");
  const [activeColor, setActiveColor] = React.useState("#2F6BFF");
  const [activeStrokeWidth, setActiveStrokeWidth] = React.useState(3);
  const [activeTeamId, setActiveTeamId] = React.useState<TeamId>("team_a");
  const [showAnnotations, setShowAnnotations] = React.useState(true);
  const [undoStack, setUndoStack] = React.useState<UndoStack<VideoAnnotation[]>>(
    () => createUndoStack<VideoAnnotation[]>([])
  );
  const [selectedAnnotationId, setSelectedAnnotationId] = React.useState<
    string | null
  >(null);

  // Momentos salvos e estado de alterações não salvas
  const [moments, setMoments] = React.useState<VisionMomentRecord[]>([]);
  const [activeMomentId, setActiveMomentId] = React.useState<string | null>(
    null
  );
  const [momentTitle, setMomentTitle] = React.useState("");
  const [momentNote, setMomentNote] = React.useState("");
  const [hasUnsavedDraft, setHasUnsavedDraft] = React.useState(false);
  const [pendingSwapFile, setPendingSwapFile] = React.useState<File | null>(null);
  const [moreToolsOpen, setMoreToolsOpen] = React.useState(false);
  const [colorPickerOpen, setColorPickerOpen] = React.useState(false);
  const [mobileNoteSheetOpen, setMobileNoteSheetOpen] = React.useState(false);

  // Camada assistida (Bloco B) por momento atual
  const [engineReport, setEngineReport] =
    React.useState<EngineCapabilitiesReport | null>(null);
  const [assistedJobId, setAssistedJobId] = React.useState<string | null>(null);
  const [assistedRaw, setAssistedRaw] = React.useState<AssistedDetection2D[]>([]);
  const [assistedReviewed, setAssistedReviewed] = React.useState<
    AssistedDetection2D[]
  >([]);
  const [correctionHistory2d, setCorrectionHistory2d] = React.useState<
    Detection2DCorrectionAudit[]
  >([]);
  const [selectedDetectionId, setSelectedDetectionId] = React.useState<
    string | null
  >(null);
  const [showAssistedLayer, setShowAssistedLayer] = React.useState(true);

  // Painel lateral recolhível
  const [panelOpen, setPanelOpen] = React.useState(true);
  const [sideTab, setSideTab] = React.useState<SidePanelTab>("moments");

  // Estado unificado dos Modos 02 (Campo 3D) e 03 (Simulação) — Fase 6
  const frozenFrameUrlRef = React.useRef<string | null>(null);
  const [frozenSnapshot, setFrozenSnapshot] =
    React.useState<FrozenMomentSnapshot | null>(null);
  const [savedRevisions, setSavedRevisions] = React.useState<
    MomentSpatialRevision[]
  >([]);
  const [activeRevision, setActiveRevision] =
    React.useState<MomentSpatialRevision | null>(null);
  const [savedSimulations, setSavedSimulations] = React.useState<
    VisionSimulationRecord[]
  >([]);
  const [activeSimulation, setActiveSimulation] =
    React.useState<VisionSimulationRecord | null>(null);
  const [reopenedClipWithoutFrameConfirm, setReopenedClipWithoutFrameConfirm] =
    React.useState(false);

  const editorCaps = React.useMemo(
    () =>
      resolveVisionEditorCapabilities(
        engineReport ? engineReport.status : "offline",
        engineReport
          ? {
              detectMoment: engineReport.capabilities.detect_moment,
              trackSegment: engineReport.capabilities.track_segment,
              teamClassification: engineReport.capabilities.team_classification,
              assistedCalibrationSuggestion: false,
              reason: engineReport.degraded_reason,
            }
          : {
              detectMoment: false,
              trackSegment: false,
              teamClassification: false,
              assistedCalibrationSuggestion: false,
              reason:
                "Motor Python local desconectado. Todo o editor manual de vídeo, congelamento, desenhos e momentos segue 100% operacional.",
            }
      ),
    [engineReport]
  );

  // Carrega sessões salvas do IndexedDB na montagem
  React.useEffect(() => {
    let active = true;
    void listVisionSessions().then((items) => {
      if (!active) return;
      setSavedSessions(items);
      setStorageStatus(getVisionStorageStatus());
    });
    return () => {
      active = false;
    };
  }, []);

  // Libera Object URLs temporárias (vídeo + quadro congelado) ao desmontar
  React.useEffect(() => {
    return () => {
      if (objectUrlRef.current) {
        if (typeof URL.revokeObjectURL === "function") {
          URL.revokeObjectURL(objectUrlRef.current);
        }
        objectUrlRef.current = null;
      }
      if (frozenFrameUrlRef.current) {
        if (typeof URL.revokeObjectURL === "function") {
          URL.revokeObjectURL(frozenFrameUrlRef.current);
        }
        frozenFrameUrlRef.current = null;
      }
    };
  }, []);

  // Sincronização precisa de tempo com requestVideoFrameCallback quando disponível
  React.useEffect(() => {
    const video = videoRef.current;
    if (!video || !clip) return;

    let cancelled = false;
    let rvfcHandle: number | null = null;

    type VideoWithRvfc = HTMLVideoElement & {
      requestVideoFrameCallback?: (
        cb: (now: number, meta: { mediaTime: number }) => void
      ) => number;
      cancelVideoFrameCallback?: (handle: number) => void;
    };
    const v = video as VideoWithRvfc;

    const scheduleRvfc = () => {
      if (cancelled || typeof v.requestVideoFrameCallback !== "function") return;
      rvfcHandle = v.requestVideoFrameCallback((_now, meta) => {
        if (cancelled) return;
        setCurrentTimeMs(Math.round(meta.mediaTime * 1000));
        if (clip.timingProbe.isConstantFrameRate) {
          setTimingPrecision("mp4_index");
        } else {
          setTimingPrecision("exact_rvfc");
        }
        scheduleRvfc();
      });
    };

    const onTimeUpdate = () => {
      if (cancelled) return;
      setCurrentTimeMs(Math.round(video.currentTime * 1000));
    };
    const onSeeked = () => {
      if (cancelled) return;
      setCurrentTimeMs(Math.round(video.currentTime * 1000));
    };
    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);
    const onEnded = () => setIsPlaying(false);

    video.addEventListener("timeupdate", onTimeUpdate);
    video.addEventListener("seeked", onSeeked);
    video.addEventListener("play", onPlay);
    video.addEventListener("pause", onPause);
    video.addEventListener("ended", onEnded);
    scheduleRvfc();

    return () => {
      cancelled = true;
      if (rvfcHandle !== null && typeof v.cancelVideoFrameCallback === "function") {
        v.cancelVideoFrameCallback(rvfcHandle);
      }
      video.removeEventListener("timeupdate", onTimeUpdate);
      video.removeEventListener("seeked", onSeeked);
      video.removeEventListener("play", onPlay);
      video.removeEventListener("pause", onPause);
      video.removeEventListener("ended", onEnded);
    };
  }, [clip]);

  const annotations = undoStack.present;

  const commitAnnotations = React.useCallback((next: VideoAnnotation[]) => {
    setUndoStack((prev) => pushUndoState(prev, next));
    setHasUnsavedDraft(true);
  }, []);

  const handleUndo = React.useCallback(() => {
    setUndoStack((prev) => undoStackStep(prev));
    setHasUnsavedDraft(true);
  }, []);

  const handleRedo = React.useCallback(() => {
    setUndoStack((prev) => redoStackStep(prev));
    setHasUnsavedDraft(true);
  }, []);

  // Atalhos globais de teclado (ignorados durante digitação em inputs/textareas!)
  React.useEffect(() => {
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
      if (e.key === "Escape") {
        setMoreToolsOpen(false);
        setColorPickerOpen(false);
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if (
        (e.key === "Delete" || e.key === "Backspace") &&
        selectedAnnotationId
      ) {
        e.preventDefault();
        commitAnnotations(
          annotations.filter((a) => a.id !== selectedAnnotationId)
        );
        setSelectedAnnotationId(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [annotations, commitAnnotations, handleRedo, handleUndo, selectedAnnotationId]);

  const loadLocalFile = React.useCallback(
    async (file: File, expectedSession: VisionClipSession | null = null) => {
      const token = ++clipLoadTokenRef.current;
      setLoadingClip(true);
      setLoadError(null);
      setPendingSwapFile(null);

      const nextUrl = URL.createObjectURL(file);
      try {
        const [meta, timingProbe] = await Promise.all([
          probeVideoElementMetadata(nextUrl),
          probeMp4FrameTiming(file),
        ]);

        // Ignora eventos atrasados se o usuário já iniciou outro carregamento
        if (token !== clipLoadTokenRef.current) {
          URL.revokeObjectURL(nextUrl);
          return;
        }

        const validation = validateLocalVideoMetadata({
          sizeBytes: file.size,
          durationS: meta.durationS,
          width: meta.width,
          height: meta.height,
          mimeType: file.type,
        });

        if (!validation.valid) {
          URL.revokeObjectURL(nextUrl);
          setLoadError(validation.error);
          setLoadingClip(false);
          return;
        }

        const durationMs = Math.round(meta.durationS * 1000);
        const fingerprint = await computeLocalClipFingerprint({
          file,
          durationMs,
          width: meta.width,
          height: meta.height,
        });

        if (token !== clipLoadTokenRef.current) {
          URL.revokeObjectURL(nextUrl);
          return;
        }

        // Se o usuário clicou em uma análise salva para reabrir, exige correspondência exata do conteúdo!
        if (expectedSession && !fingerprintsMatch(expectedSession.fingerprint, fingerprint)) {
          URL.revokeObjectURL(nextUrl);
          setLoadError(
            `O arquivo selecionado (${sanitizeClipDisplayName(file.name)}) não corresponde à impressão digital da análise salva "${expectedSession.display_name}". Selecione o mesmo vídeo original.`
          );
          setLoadingClip(false);
          return;
        }

        const matchedSession =
          expectedSession ?? (await findVisionSessionByFingerprint(fingerprint));

        if (token !== clipLoadTokenRef.current) {
          URL.revokeObjectURL(nextUrl);
          return;
        }

        // Libera URL anterior com segurança após validar o novo clipe
        if (objectUrlRef.current) {
          URL.revokeObjectURL(objectUrlRef.current);
        }
        objectUrlRef.current = nextUrl;

        const clipId = matchedSession?.clip_id ?? makeClientId("clip");
        const loaded: LoadedLocalClip = {
          clipId,
          file,
          displayName: sanitizeClipDisplayName(file.name),
          objectUrl: nextUrl,
          durationMs,
          width: meta.width,
          height: meta.height,
          fingerprint,
          timingProbe,
          advisories: validation.advisories,
        };

        // Limpa quadro congelado anterior e carrega revisões/simulações salvas deste clipe (IndexedDB v2)
        if (frozenFrameUrlRef.current) {
          if (typeof URL.revokeObjectURL === "function") {
            URL.revokeObjectURL(frozenFrameUrlRef.current);
          }
          frozenFrameUrlRef.current = null;
        }
        setFrozenSnapshot(null);
        setActiveRevision(null);
        setActiveSimulation(null);
        setReopenedClipWithoutFrameConfirm(Boolean(matchedSession));

        const [clipRevs, clipSims] = await Promise.all([
          listSpatialRevisionsForClip(clipId),
          listSimulationsForClip(clipId),
        ]);
        if (token !== clipLoadTokenRef.current) {
          return;
        }
        setSavedRevisions(clipRevs);
        setSavedSimulations(clipSims);
        setActiveRevision(clipRevs[0] ?? null);
        setActiveSimulation(clipSims[0] ?? null);

        setClip(loaded);
        setReopenTargetSession(null);
        setCurrentTimeMs(0);
        setTimingPrecision(timingProbe.precision);
        setIsPlaying(false);
        setPlaybackRate(1);
        setIsFrozen(false);
        setActiveCameraShotId("shot_01");
        setMoments(matchedSession?.moments ?? []);
        setActiveMomentId(null);
        setMomentTitle("");
        setMomentNote("");
        setUndoStack(createUndoStack<VideoAnnotation[]>([]));
        setSelectedAnnotationId(null);
        setHasUnsavedDraft(false);
        setAssistedJobId(null);
        setAssistedRaw([]);
        setAssistedReviewed([]);
        setCorrectionHistory2d([]);
        setSelectedDetectionId(null);
        setLoadingClip(false);

        if (matchedSession) {
          pushToast({
            title: "Análise local restaurada",
            description: `${matchedSession.moments.length} ${
              matchedSession.moments.length === 1
                ? "momento associado"
                : "momentos associados"
            } ao clipe após verificação de conteúdo.`,
            tone: "success",
          });
        }
      } catch (err) {
        URL.revokeObjectURL(nextUrl);
        if (token !== clipLoadTokenRef.current) return;
        setLoadError(
          err instanceof Error
            ? err.message
            : "Falha ao abrir o vídeo selecionado."
        );
        setLoadingClip(false);
      }
    },
    [pushToast]
  );

  const requestOpenFile = (file: File) => {
    if (clip && hasUnsavedDraft) {
      setPendingSwapFile(file);
      return;
    }
    void loadLocalFile(file, reopenTargetSession);
  };

  const handleTogglePlay = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      setIsFrozen(false);
      void video.play().catch(() => {
        setIsPlaying(false);
      });
    } else {
      video.pause();
    }
  };

  const handleChangeSpeed = (rate: PlaybackRate) => {
    setPlaybackRate(rate);
    if (videoRef.current) {
      videoRef.current.playbackRate = rate;
    }
  };

  const handleStepFrame = (delta: -1 | 1) => {
    const video = videoRef.current;
    if (!video || !clip) return;
    video.pause();
    const stepS = getFrameStepSeconds(clip.timingProbe);
    const nextSec = Math.max(
      0,
      Math.min(clip.durationMs / 1000, video.currentTime + delta * stepS)
    );
    video.currentTime = nextSec;
    setCurrentTimeMs(Math.round(nextSec * 1000));
    setIsFrozen(true);
    setFrozenSnapshot(null);
  };

  const handleSeekMs = (targetMs: number) => {
    const video = videoRef.current;
    if (!video || !clip) return;
    const clamped = Math.max(0, Math.min(clip.durationMs, targetMs));
    video.currentTime = clamped / 1000;
    setCurrentTimeMs(clamped);
    setFrozenSnapshot(null);
  };

  const captureFrozenSnapshotForField3D = React.useCallback(async () => {
    if (!clip) return;
    const video = videoRef.current;
    if (video) {
      video.pause();
    }
    // Aguarda um quadro de apresentação para garantir que o frame está efetivamente pintado
    if (typeof window !== "undefined" && typeof window.requestAnimationFrame === "function") {
      await new Promise<void>((resolve) =>
        window.requestAnimationFrame(() => resolve())
      );
    }

    const presentedMs = video
      ? Math.round(video.currentTime * 1000)
      : Math.round(currentTimeMs);
    const confirmedFrame = resolveConfirmedFrameIndex(
      presentedMs,
      clip.timingProbe
    );
    const targetMomentId = activeMomentId ?? makeClientId("mom");
    if (!activeMomentId) {
      setActiveMomentId(targetMomentId);
    }
    setCurrentTimeMs(presentedMs);
    setIsPlaying(false);
    setIsFrozen(true);

    const frameHash = computeFrameVisualIdentityHash(video);
    const captured = await captureFrozenFrameInMemory(video);

    if (frozenFrameUrlRef.current) {
      if (typeof URL.revokeObjectURL === "function") {
        URL.revokeObjectURL(frozenFrameUrlRef.current);
      }
      frozenFrameUrlRef.current = null;
    }
    if (captured?.objectUrl) {
      frozenFrameUrlRef.current = captured.objectUrl;
    }

    const matchingRev =
      savedRevisions.find(
        (r) =>
          r.scope.moment_id === targetMomentId &&
          r.scope.camera_shot_id === activeCameraShotId
      ) ?? null;
    if (matchingRev) {
      setActiveRevision(matchingRev);
    }

    setFrozenSnapshot({
      momentId: targetMomentId,
      cameraShotId: activeCameraShotId,
      presentedTimeMs: presentedMs,
      frameIndex: confirmedFrame,
      timingPrecision,
      frameIdentityHash: frameHash,
      frameObjectUrl: captured?.objectUrl ?? null,
      reopenedWithoutConfirmation:
        reopenedClipWithoutFrameConfirm && confirmedFrame === null,
    });
  }, [
    activeCameraShotId,
    activeMomentId,
    clip,
    currentTimeMs,
    reopenedClipWithoutFrameConfirm,
    savedRevisions,
    timingPrecision,
  ]);

  const handleSaveSpatialRevision = React.useCallback(
    async (revision: MomentSpatialRevision) => {
      const res = await saveSpatialRevision(revision);
      setStorageStatus(res.storage);
      setActiveRevision(revision);
      if (clip) {
        setSavedRevisions(await listSpatialRevisionsForClip(clip.clipId));
      }
    },
    [clip]
  );

  const handleStartSimulationFromRevision = React.useCallback(
    (revision: MomentSpatialRevision) => {
      try {
        const simId = makeClientId("sim");
        const created = createVisionSimulationFromRevision({
          revision,
          simulationId: simId,
          title: `Alternativa ${savedSimulations.length + 1}`,
          hypothesisNote: "",
        });
        setActiveSimulation(created);
        setMode("simulation");
      } catch (err) {
        pushToast({
          title: "Não foi possível abrir simulação",
          description:
            err instanceof Error
              ? err.message
              : "Confirme ao menos um atleta projetável no Campo 3D.",
          tone: "info",
        });
      }
    },
    [pushToast, savedSimulations.length]
  );

  const handleSaveSimulation = React.useCallback(
    async (sim: VisionSimulationRecord) => {
      const res = await saveSimulationRecord(sim);
      setStorageStatus(res.storage);
      setActiveSimulation(sim);
      if (clip) {
        setSavedSimulations(await listSimulationsForClip(clip.clipId));
      }
    },
    [clip]
  );

  const handleDeleteSimulation = React.useCallback(
    async (simulationId: string) => {
      await deleteSimulationRecord(simulationId);
      if (activeSimulation?.simulation_id === simulationId) {
        setActiveSimulation(null);
      }
      if (clip) {
        setSavedSimulations(await listSimulationsForClip(clip.clipId));
      }
    },
    [activeSimulation?.simulation_id, clip]
  );

  const handleOpenMode = (nextMode: VisionMode) => {
    setMode(nextMode);
    if (nextMode === "field3d" && clip && isFrozen && !frozenSnapshot) {
      void captureFrozenSnapshotForField3D();
    }
  };

  const handleFreezeMoment = () => {
    const video = videoRef.current;
    if (!video || !clip) return;
    video.pause();
    const frozenMs = Math.round(video.currentTime * 1000);
    setCurrentTimeMs(frozenMs);
    setIsFrozen(true);
    setPanelOpen(true);
    setSideTab("moments");
    if (!momentTitle.trim()) {
      setMomentTitle(`Lance em ${formatTimecode(frozenMs)}`);
    }
  };

  const handleSaveMoment = async () => {
    if (!clip) return;
    const nowIso = new Date().toISOString();
    const targetMomentId = activeMomentId ?? makeClientId("mom");
    const confirmedFrame = resolveConfirmedFrameIndex(
      currentTimeMs,
      clip.timingProbe
    );

    const boundAnnotations = annotations.map((a) => ({
      ...a,
      moment_id: a.moment_id ?? targetMomentId,
    }));

    const nextRecord: VisionMomentRecord = {
      moment_id: targetMomentId,
      clip_id: clip.clipId,
      camera_shot_id: activeCameraShotId,
      title: momentTitle.trim() || `Lance em ${formatTimecode(currentTimeMs)}`,
      note: momentNote.trim(),
      timestamp_ms: Math.round(currentTimeMs),
      frame_index: confirmedFrame,
      timing_precision: timingPrecision,
      created_at_utc:
        moments.find((m) => m.moment_id === targetMomentId)?.created_at_utc ??
        nowIso,
      updated_at_utc: nowIso,
      annotations: boundAnnotations,
      assisted_job_id: assistedJobId,
      assisted_raw: assistedRaw,
      assisted_reviewed: assistedReviewed,
      correction_history_2d: correctionHistory2d,
    };

    const nextMoments = [
      ...moments.filter((m) => m.moment_id !== targetMomentId),
      nextRecord,
    ].sort((a, b) => a.timestamp_ms - b.timestamp_ms);

    setMoments(nextMoments);
    setActiveMomentId(targetMomentId);
    setUndoStack(createUndoStack(boundAnnotations));
    setHasUnsavedDraft(false);

    const sessionPayload: VisionClipSession = {
      schema_version: 1,
      clip_id: clip.clipId,
      display_name: clip.displayName,
      fingerprint: clip.fingerprint,
      updated_at_utc: nowIso,
      moments: nextMoments,
    };

    const res = await saveVisionSession(sessionPayload);
    setStorageStatus(res.storage);
    const updatedList = await listVisionSessions();
    setSavedSessions(updatedList);

    pushToast({
      title: res.saved ? "Momento salvo localmente" : "Momento salvo em memória",
      description: `${nextRecord.title} (${boundAnnotations.length} ${
        boundAnnotations.length === 1 ? "desenho" : "desenhos"
      }).`,
      tone: res.saved ? "success" : "info",
    });
  };

  const handleRestoreMoment = (record: VisionMomentRecord) => {
    const video = videoRef.current;
    if (video) {
      video.pause();
      video.currentTime = record.timestamp_ms / 1000;
    }
    setCurrentTimeMs(record.timestamp_ms);
    setIsPlaying(false);
    setIsFrozen(true);
    setActiveMomentId(record.moment_id);
    setActiveCameraShotId(record.camera_shot_id);
    setMomentTitle(record.title);
    setMomentNote(record.note);
    setUndoStack(createUndoStack(record.annotations));
    setSelectedAnnotationId(null);
    setAssistedJobId(record.assisted_job_id);
    setAssistedRaw(record.assisted_raw);
    setAssistedReviewed(record.assisted_reviewed);
    setCorrectionHistory2d(record.correction_history_2d);
    setSelectedDetectionId(null);
    setHasUnsavedDraft(false);
    setFrozenSnapshot(null);
  };

  const handleDeleteMoment = async (momentId: string) => {
    if (!clip) return;
    const nextMoments = moments.filter((m) => m.moment_id !== momentId);
    setMoments(nextMoments);
    if (activeMomentId === momentId) {
      setActiveMomentId(null);
      setUndoStack(createUndoStack([]));
      setMomentTitle("");
      setMomentNote("");
    }
    await saveVisionSession({
      schema_version: 1,
      clip_id: clip.clipId,
      display_name: clip.displayName,
      fingerprint: clip.fingerprint,
      updated_at_utc: new Date().toISOString(),
      moments: nextMoments,
    });
    setSavedSessions(await listVisionSessions());
  };

  const handleDeleteSavedSession = async (clipId: string) => {
    await deleteVisionSession(clipId);
    setSavedSessions(await listVisionSessions());
    if (clip?.clipId === clipId) {
      setMoments([]);
      setActiveMomentId(null);
    }
    pushToast({
      title: "Análise local excluída",
      description: "Metadados e anotações removidos deste dispositivo.",
      tone: "info",
    });
  };

  const handleFullscreen = () => {
    const el = stageContainerRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen?.();
    } else {
      void el.requestFullscreen?.();
    }
  };

  const visibleAnnotations = React.useMemo(
    () =>
      annotations.filter((ann) =>
        isAnnotationVisibleAtTime({
          annotation: ann,
          currentTimeMs,
          activeMomentId,
          activeCameraShotId,
        })
      ),
    [annotations, currentTimeMs, activeMomentId, activeCameraShotId]
  );

  const selectedAnnotation = React.useMemo(
    () => annotations.find((a) => a.id === selectedAnnotationId) ?? null,
    [annotations, selectedAnnotationId]
  );

  const updateSelectedAnnotation = (patch: Partial<VideoAnnotation>) => {
    if (!selectedAnnotationId) return;
    commitAnnotations(
      annotations.map((a) =>
        a.id === selectedAnnotationId ? { ...a, ...patch } : a
      )
    );
  };

  const handleMoveAnnotation = React.useCallback(
    (id: string, dx: number, dy: number) => {
      setUndoStack((prev) => ({
        ...prev,
        present: prev.present.map((a) =>
          a.id !== id
            ? a
            : {
                ...a,
                points: a.points.map((pt) => ({
                  x: Number(Math.max(0, Math.min(1, pt.x + dx)).toFixed(5)),
                  y: Number(Math.max(0, Math.min(1, pt.y + dy)).toFixed(5)),
                })),
              }
        ),
      }));
      setHasUnsavedDraft(true);
    },
    []
  );

  const handleAdjustDetectionBox = React.useCallback(
    (detectionId: string, nextBboxPx: BBoxPx) => {
      setAssistedReviewed((prev) =>
        prev.map((d) =>
          d.detection_id !== detectionId
            ? d
            : {
                ...d,
                bbox_px: nextBboxPx,
                foot_point_px: {
                  x: Number(((nextBboxPx.x1 + nextBboxPx.x2) / 2).toFixed(2)),
                  y: Number(nextBboxPx.y2.toFixed(2)),
                },
                review_status: "adjusted",
              }
        )
      );
      setHasUnsavedDraft(true);
    },
    []
  );

  const handleAddManualDetectionBox = React.useCallback((bboxPx: BBoxPx) => {
    const newId = makeClientId("det_man");
    const nowIso = new Date().toISOString();
    const added: AssistedDetection2D = {
      detection_id: newId,
      track_id: null,
      role: "player",
      team_id: activeTeamId,
      team_confidence: activeTeamId === "unknown" ? 0 : 1,
      team_source: activeTeamId === "unknown" ? "unknown" : "manual_override",
      detection_confidence: null,
      bbox_px: bboxPx,
      foot_point_px: {
        x: Number(((bboxPx.x1 + bboxPx.x2) / 2).toFixed(2)),
        y: Number(bboxPx.y2.toFixed(2)),
      },
      position_pitch_m: null,
      position_source: "unavailable",
      availability_reason: "uncalibrated_mode1_pixel_only",
      review_status: "manual_added",
      origin: "manual_user",
    };
    setAssistedReviewed((prev) => [...prev, added]);
    setCorrectionHistory2d((prev) => [
      ...prev,
      {
        correction_id: makeClientId("corr"),
        created_at_utc: nowIso,
        detection_id: newId,
        action: "add_manual",
        origin: "manual_user",
        before: null,
        after: {
          team_id: added.team_id,
          role: added.role,
          bbox_px: added.bbox_px,
          review_status: "manual_added",
        },
        reason: "Jogador visível incluído manualmente sobre o quadro",
      },
    ]);
    setSelectedDetectionId(newId);
    setActiveTool("select");
    setHasUnsavedDraft(true);
  }, [activeTeamId]);

  const confirmedFrameIndex = clip
    ? resolveConfirmedFrameIndex(currentTimeMs, clip.timingProbe)
    : null;
  const primaryDesktopTools = TOOL_ITEMS.filter((t) =>
    DESKTOP_PRIMARY_TOOL_IDS.has(t.id)
  );
  const activeToolInExtraDesktop = !DESKTOP_PRIMARY_TOOL_IDS.has(activeTool);
  const activeToolInExtraMobile = !MOBILE_PRIMARY_TOOL_IDS.has(activeTool);
  const progressPct =
    clip && clip.durationMs > 0
      ? Math.max(0, Math.min(100, (currentTimeMs / clip.durationMs) * 100))
      : 0;

  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-3 px-4 pt-2 pb-10 sm:px-6 lg:px-12 lg:pt-4">
      {/* Input oculto compartilhado para abrir clipe local */}
      <input
        ref={fileInputRef}
        type="file"
        accept="video/mp4,video/webm,video/quicktime,video/*"
        aria-label="Selecionar arquivo de vídeo local"
        className="sr-only"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) requestOpenFile(f);
        }}
      />

      {/* Cabeçalho editorial com abas sublinhadas (compacta automaticamente em telas baixas) */}
      <header className="ginga-vision-tools flex flex-col gap-2 pb-2.5 lg:flex-row lg:items-end lg:justify-between lg:gap-6 lg:pb-3">
        <div className="flex items-center justify-between gap-3 min-w-0 lg:flex-col lg:items-start lg:gap-0.5">
          <div className="min-w-0">
            <span className="ginga-section-label block">02 / Vision</span>
            {clip && (
              <h1 className="ginga-vision-clip-title mt-0.5 truncate ginga-condensed text-[1.45rem] sm:text-[1.9rem] lg:text-[clamp(1.75rem,2.4vw,2.45rem)] font-bold uppercase leading-[0.95] tracking-[-0.02em] text-[var(--color-text-primary)] max-w-[230px] sm:max-w-[440px] lg:max-w-[540px]">
                {clip.displayName}
              </h1>
            )}
          </div>

          {mode === "video" && clip && (
            <Button
              size="sm"
              variant="secondary"
              className="lg:hidden shrink-0 bg-transparent"
              leftIcon={<FolderOpen className="h-3.5 w-3.5" />}
              onClick={() => {
                setReopenTargetSession(null);
                fileInputRef.current?.click();
              }}
            >
              Trocar vídeo
            </Button>
          )}
        </div>

        <div className="flex items-center justify-between gap-4 lg:justify-end">
          <div
            role="tablist"
            aria-label="Modos do GINGA Vision"
            className="flex w-full lg:w-auto items-center gap-1 sm:gap-4"
          >
            {(
              [
                { id: "video" as const, num: "01", label: "Vídeo" },
                { id: "field3d" as const, num: "02", label: "Campo 3D" },
                { id: "simulation" as const, num: "03", label: "Simulação" },
              ] as const
            ).map((tab) => {
              const active = mode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() =>
                    tab.id === "video" ? setMode("video") : handleOpenMode(tab.id)
                  }
                  className={`relative inline-flex flex-1 lg:flex-none min-h-[40px] items-center justify-center gap-1.5 px-2 pb-1.5 text-xs sm:text-sm transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? "font-semibold text-[var(--color-primary-text)]"
                      : "font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
                  }`}
                >
                  <span className="hidden sm:inline font-mono text-[11px] opacity-75">
                    {tab.num} ·
                  </span>
                  <span>{tab.label}</span>
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-1 bottom-0 h-[2px] bg-[var(--color-primary-text)]"
                    />
                  )}
                </button>
              );
            })}
          </div>

          {mode === "video" && clip && (
            <Button
              size="sm"
              variant="secondary"
              className="hidden lg:inline-flex shrink-0 bg-transparent"
              leftIcon={<FolderOpen className="h-3.5 w-3.5" />}
              onClick={() => {
                setReopenTargetSession(null);
                fileInputRef.current?.click();
              }}
            >
              Trocar vídeo
            </Button>
          )}
        </div>
      </header>

      {/* Aviso de armazenamento em memória quando IndexedDB indisponível */}
      {storageStatus.warning && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-[var(--radius-md)] border border-[var(--color-warning-border)] bg-[var(--color-warning-soft)] px-3.5 py-2 text-xs text-[var(--color-warning)]"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{storageStatus.warning}</span>
        </div>
      )}

      {/* Proteção contra perda ao trocar vídeo com alterações não salvas */}
      {pendingSwapFile && (
        <div
          role="alertdialog"
          aria-label="Confirmar troca de vídeo"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--color-warning-border)] bg-[var(--color-warning-soft)] px-4 py-3 text-xs text-[var(--color-warning)]"
        >
          <span>
            Há desenhos ou revisões não salvos no momento atual. Trocar para{" "}
            <strong>{sanitizeClipDisplayName(pendingSwapFile.name)}</strong>{" "}
            descartará o rascunho atual.
          </span>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setPendingSwapFile(null)}
            >
              Cancelar
            </Button>
            <Button
              size="sm"
              variant="danger"
              onClick={() => void loadLocalFile(pendingSwapFile, reopenTargetSession)}
            >
              Descartar e abrir novo
            </Button>
          </div>
        </div>
      )}

      {/* Modos 02 (Campo 3D) e 03 (Simulação) — carregados sob demanda; Modo 01 permanece montado em `hidden` para preservar o vídeo pausado */}
      {mode === "field3d" && (
        clip ? (
          <VisionField3DWorkspace
            clip={clip}
            frozenSnapshot={frozenSnapshot}
            assistedReviewed={assistedReviewed}
            missingObservations={[]}
            savedRevisions={savedRevisions}
            activeRevision={activeRevision}
            onFreezeCurrentMoment={captureFrozenSnapshotForField3D}
            onConfirmReopenedSnapshot={() => {
              setReopenedClipWithoutFrameConfirm(false);
              setFrozenSnapshot((prev) =>
                prev ? { ...prev, reopenedWithoutConfirmation: false } : null
              );
            }}
            onSaveRevision={handleSaveSpatialRevision}
            onSelectRevision={(rev) => setActiveRevision(rev)}
            onStartSimulationFromRevision={handleStartSimulationFromRevision}
            onReturnToVideo={() => setMode("video")}
          />
        ) : (
          <Surface elevation="surface" padding="lg" className="flex flex-col gap-3 max-w-2xl">
            <h1 className="font-display text-2xl font-bold text-[var(--color-text-primary)]">
              Modo 02 · Campo 3D por momento
            </h1>
            <p className="text-sm text-[var(--color-text-secondary)] leading-relaxed">
              Abra primeiro um clipe local no Modo 01 · Vídeo e congele o instante que deseja calibrar e reconstruir no Campo 3D. Tudo funciona localmente, inclusive sem motor Python.
            </p>
            <div>
              <Button variant="primary" size="sm" onClick={() => setMode("video")}>
                Voltar ao Modo 01 · Vídeo
              </Button>
            </div>
          </Surface>
        )
      )}

      {mode === "simulation" && (
        clip ? (
          <VisionSimulationWorkspace
            activeRevision={activeRevision}
            savedSimulations={savedSimulations}
            activeSimulation={activeSimulation}
            onSelectSimulation={(sim) => setActiveSimulation(sim)}
            onSaveSimulation={handleSaveSimulation}
            onDeleteSimulation={handleDeleteSimulation}
            onOpenField3D={() => handleOpenMode("field3d")}
            onReturnToVideo={() => setMode("video")}
          />
        ) : (
          <Surface elevation="surface" padding="lg" className="flex flex-col gap-3 max-w-2xl">
            <h1 className="font-display text-2xl font-bold text-[var(--color-text-primary)]">
              Modo 03 · Simulação independente
            </h1>
            <p className="text-sm text-[var(--color-text-secondary)] leading-relaxed">
              Abra um vídeo local, calibre um momento no Campo 3D e crie cenários hipotéticos independentes sem alterar os dados originais.
            </p>
            <div>
              <Button variant="primary" size="sm" onClick={() => setMode("video")}>
                Voltar ao Modo 01 · Vídeo
              </Button>
            </div>
          </Surface>
        )
      )}

      {/* Modo 01 · Vídeo: mantido montado (apenas oculto em Modo 02/03) para preservar o mesmo instante pausado, desenhos e revisões 2D */}
      <div className={mode === "video" ? "block" : "hidden"}>
      {!clip ? (
        /* Entrada direta do Modo 01: Abrir vídeo / arrastar arquivo + análises salvas locais */
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-start">
          <section
            aria-label="Abrir clipe de vídeo local"
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              const f = e.dataTransfer.files?.[0];
              if (f) requestOpenFile(f);
            }}
            className="ginga-studio lg:col-span-8"
            data-dragging={dragActive}
          >
            <div className="ginga-studio-art" aria-hidden="true">
              <span />
            </div>
            <div className="ginga-studio-label" aria-hidden="true">
              {dragActive ? "Solte o vídeo aqui" : "Vídeo local"}
            </div>
            <div>
              <h1>Leia <em>o lance.</em></h1>
              <p className="ginga-studio-intro">
                Abra ou arraste um vídeo de uma partida profissional. Recomendamos MP4 em 1080p,
                de 30 a 60 segundos. Clipes mais curtos também funcionam.
              </p>
            </div>

            {reopenTargetSession && (
              <div
                role="status"
                className="rounded-[var(--radius-md)] border border-[var(--color-primary-border)] bg-[var(--color-primary-soft)] px-3.5 py-2 text-xs text-[var(--color-text-primary)]"
              >
                Reabrindo análise de{" "}
                <strong>{reopenTargetSession.display_name}</strong> — selecione o
                mesmo arquivo local para validar a impressão digital.
              </div>
            )}

            {loadError && (
              <div
                role="alert"
                className="flex max-w-lg items-start gap-2 rounded-[var(--radius-md)] border border-[var(--color-error-border)] bg-[var(--color-error-soft)] px-3.5 py-2.5 text-left text-xs text-[var(--color-error)]"
              >
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{loadError}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <Button
                variant="primary"
                size="lg"
                disabled={loadingClip}
                leftIcon={<FolderOpen className="h-4 w-4" />}
                onClick={() => fileInputRef.current?.click()}
              >
                {loadingClip ? "Validando vídeo..." : "Abrir vídeo"}
              </Button>
              {reopenTargetSession && (
                <Button
                  variant="ghost"
                  size="md"
                  onClick={() => {
                    setReopenTargetSession(null);
                    setLoadError(null);
                  }}
                >
                  Cancelar reabertura
                </Button>
              )}
            </div>

            <div className="ginga-local-note flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1">
                <Lock className="h-3 w-3" aria-hidden="true" />
                O vídeo fica no dispositivo
              </span>
              <span>·</span>
              <span>Limite 512 MiB / 3 min</span>
            </div>
          </section>

          {/* Lista de análises locais salvas em IndexedDB (sem vídeo) */}
          <Surface elevation="surface" padding="md" className="ginga-replays lg:col-span-4 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[var(--color-text-primary)]">
                Análises salvas no dispositivo
              </h2>
              <span className="font-mono text-[11px] text-[var(--color-text-muted)]">
                {savedSessions.length}
              </span>
            </div>

            {savedSessions.length === 0 ? (
              <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed">
                Nenhuma análise salva ainda. Ao congelar e salvar momentos, apenas
                metadados, anotações e impressão digital ficam no IndexedDB — nunca o
                arquivo de vídeo.
              </p>
            ) : (
              <ul className="flex flex-col gap-2">
                {savedSessions.map((sess) => (
                  <li
                    key={sess.clip_id}
                    className="flex items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-bg-canvas)] p-2.5"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setReopenTargetSession(sess);
                        setLoadError(null);
                        fileInputRef.current?.click();
                      }}
                      className="min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <p className="truncate text-xs font-semibold text-[var(--color-text-primary)]">
                        {sess.display_name}
                      </p>
                      <p className="font-mono text-[10px] text-[var(--color-text-muted)]">
                        {sess.moments.length}{" "}
                        {sess.moments.length === 1 ? "momento" : "momentos"} ·{" "}
                        {sess.fingerprint.width}×{sess.fingerprint.height} ·{" "}
                        {formatTimecode(sess.fingerprint.duration_ms)}
                      </p>
                    </button>
                    <button
                      type="button"
                      aria-label={`Excluir análise local de ${sess.display_name}`}
                      onClick={() => void handleDeleteSavedSession(sess.clip_id)}
                      className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-text-muted)] hover:bg-[var(--color-bg-subtle)] hover:text-[var(--color-error)] cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Surface>
        </div>
      ) : (
        /* Editor Completo do Modo 01 · Vídeo — Prancha 02-vision.png */
        <div className="flex flex-col gap-2.5">
          {/* Avisos não-bloqueantes sobre formato/duração */}
          {clip.advisories.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 border-b border-[var(--color-border-subtle)] pb-2 text-[11px] text-[var(--color-text-secondary)]">
              {clip.advisories.map((msg, i) => (
                <span key={i}>• {msg}</span>
              ))}
            </div>
          )}

          {/* Grade principal: Mídia dominante (esquerda) + Filete vertical + Painel 300-340px (direita) */}
          <div
            className={`grid grid-cols-1 gap-4 lg:gap-0 items-start ${
              panelOpen
                ? "lg:grid-cols-[minmax(0,1fr)_328px]"
                : "lg:grid-cols-1"
            }`}
          >
            {/* Coluna de Mídia: no desktop [Toolbar -> Vídeo -> Timeline]; no celular [Vídeo -> Timeline -> Toolbar enxuta] */}
            <div
              className={`min-w-0 flex flex-col gap-2.5 ${
                panelOpen
                  ? "lg:border-r lg:border-[var(--color-border-subtle)] lg:pr-6"
                  : ""
              }`}
            >
              {/* Barra enxuta de ferramentas manuais (acima do vídeo no desktop; abaixo do transporte no celular) */}
              <section
                aria-label="Ferramentas manuais de anotação tática"
                className="relative order-3 lg:order-1 flex items-center justify-between gap-2 border-y lg:border-y-0 lg:border-b border-[var(--color-border-subtle)] py-1.5 lg:pt-0 lg:pb-2"
              >
                <div
                  className="flex flex-1 lg:flex-initial items-center gap-1"
                  role="toolbar"
                  aria-label="Ferramentas de desenho"
                >
                  {primaryDesktopTools.map((item) => {
                    const active = activeTool === item.id;
                    const mobileVisible = MOBILE_PRIMARY_TOOL_IDS.has(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        aria-pressed={active}
                        title={item.label}
                        aria-label={item.label}
                        onClick={() => {
                          setActiveTool(item.id);
                          setMoreToolsOpen(false);
                        }}
                        className={`${
                          mobileVisible
                            ? "inline-flex flex-1 lg:flex-none"
                            : "hidden lg:inline-flex"
                        } min-h-[42px] lg:min-h-[34px] items-center justify-center gap-1.5 rounded-[var(--radius-sm)] px-2 lg:px-2.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? "bg-[var(--color-primary)] text-[var(--color-primary-foreground)] font-semibold"
                            : "bg-transparent text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-subtle)] hover:text-[var(--color-text-primary)]"
                        }`}
                      >
                        <span className="hidden sm:inline-flex shrink-0">{item.icon}</span>
                        <span>{item.shortLabel}</span>
                      </button>
                    );
                  })}

                  {/* Botão Mais: agrupa as 4 ferramentas complementares (e extras no celular) + espessura + visibilidade */}
                  <div className="relative flex-1 lg:flex-none">
                    <button
                      type="button"
                      aria-expanded={moreToolsOpen}
                      aria-haspopup="menu"
                      onClick={() => {
                        setMoreToolsOpen((v) => !v);
                        setColorPickerOpen(false);
                      }}
                      className={`inline-flex w-full lg:w-auto min-h-[42px] lg:min-h-[34px] items-center justify-center gap-1 rounded-[var(--radius-sm)] border px-2.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        activeToolInExtraDesktop || moreToolsOpen
                          ? "border-[var(--color-primary-text)] bg-[var(--color-primary-soft)] text-[var(--color-primary-text)]"
                          : activeToolInExtraMobile
                            ? "border-[var(--color-primary-text)] lg:border-[var(--color-border-subtle)] bg-[var(--color-primary-soft)] lg:bg-transparent text-[var(--color-primary-text)] lg:text-[var(--color-text-secondary)]"
                            : "border-[var(--color-border-subtle)] bg-transparent text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
                      }`}
                    >
                      <span>Mais</span>
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>

                    {moreToolsOpen && (
                      <div
                        role="menu"
                        aria-label="Mais ferramentas de desenho"
                        className="absolute right-0 lg:left-0 lg:right-auto bottom-full mb-2 lg:bottom-auto lg:top-full lg:mt-2 z-[var(--z-dropdown)] w-[268px] rounded-[var(--radius-md)] border border-[var(--color-border-default)] bg-[var(--color-bg-surface-elevated)] p-3 shadow-[var(--shadow-lg)] flex flex-col gap-3"
                      >
                        <div className="flex flex-col gap-1">
                          <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--color-text-muted)]">
                            Ferramentas adicionais
                          </span>
                          <div className="grid grid-cols-2 gap-1">
                            {TOOL_ITEMS.filter(
                              (t) => !MOBILE_PRIMARY_TOOL_IDS.has(t.id)
                            ).map((item) => {
                              const active = activeTool === item.id;
                              const isDesktopOnlyHidden = DESKTOP_PRIMARY_TOOL_IDS.has(
                                item.id
                              );
                              return (
                                <button
                                  key={item.id}
                                  type="button"
                                  role="menuitemradio"
                                  aria-label={item.label}
                                  aria-checked={active}
                                  onClick={() => {
                                    setActiveTool(item.id);
                                    setMoreToolsOpen(false);
                                  }}
                                  className={`${
                                    isDesktopOnlyHidden ? "flex lg:hidden" : "flex"
                                  } min-h-[38px] items-center gap-1.5 rounded-[var(--radius-sm)] px-2 text-xs font-medium cursor-pointer ${
                                    active
                                      ? "bg-[var(--color-primary)] text-[var(--color-primary-foreground)]"
                                      : "text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)]"
                                  }`}
                                >
                                  {item.icon}
                                  <span className="truncate">{item.shortLabel}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Cor e desfazer/refazer no menu mobile */}
                        <div className="flex lg:hidden flex-col gap-2 border-t border-[var(--color-border-subtle)] pt-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[10px] uppercase text-[var(--color-text-muted)]">
                              Cor
                            </span>
                            <div className="flex items-center gap-1.5">
                              {COLOR_SWATCHES.map((sw) => (
                                <button
                                  key={sw.hex}
                                  type="button"
                                  aria-label={sw.label}
                                  onClick={() => {
                                    setActiveColor(sw.hex);
                                    if (selectedAnnotation) {
                                      updateSelectedAnnotation({ color: sw.hex });
                                    }
                                  }}
                                  className={`h-6 w-6 rounded-full border-2 cursor-pointer ${
                                    activeColor === sw.hex
                                      ? "border-[var(--color-text-primary)] scale-110"
                                      : "border-transparent"
                                  }`}
                                  style={{ backgroundColor: sw.hex }}
                                />
                              ))}
                            </div>
                          </div>
                          <div className="grid grid-cols-2 gap-1.5">
                            <Button
                              size="sm"
                              variant="secondary"
                              disabled={undoStack.past.length === 0}
                              leftIcon={<Undo2 className="h-3.5 w-3.5" />}
                              onClick={() => {
                                handleUndo();
                                setMoreToolsOpen(false);
                              }}
                            >
                              Desfazer
                            </Button>
                            <Button
                              size="sm"
                              variant="secondary"
                              disabled={undoStack.future.length === 0}
                              leftIcon={<Redo2 className="h-3.5 w-3.5" />}
                              onClick={() => {
                                handleRedo();
                                setMoreToolsOpen(false);
                              }}
                            >
                              Refazer
                            </Button>
                          </div>
                        </div>

                        {/* Espessura e visibilidade */}
                        <div className="flex items-center justify-between gap-2 border-t border-[var(--color-border-subtle)] pt-2">
                          <select
                            aria-label="Espessura do traço"
                            value={activeStrokeWidth}
                            onChange={(e) => {
                              const val = Number(e.target.value);
                              setActiveStrokeWidth(val);
                              if (selectedAnnotation) {
                                updateSelectedAnnotation({ stroke_width: val });
                              }
                            }}
                            className="min-h-[34px] flex-1 rounded-[var(--radius-sm)] border border-[var(--color-border-subtle)] bg-[var(--color-bg-canvas)] px-2 font-mono text-xs text-[var(--color-text-primary)]"
                          >
                            <option value={2}>Fino (2px)</option>
                            <option value={3}>Médio (3px)</option>
                            <option value={5}>Forte (5px)</option>
                            <option value={7}>Destaque (7px)</option>
                          </select>
                          <button
                            type="button"
                            aria-pressed={!showAnnotations}
                            aria-label={
                              showAnnotations ? "Ocultar desenhos" : "Mostrar desenhos"
                            }
                            onClick={() => setShowAnnotations((v) => !v)}
                            className="inline-flex min-h-[34px] items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border-subtle)] bg-[var(--color-bg-canvas)] px-2.5 text-xs text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] cursor-pointer"
                          >
                            {showAnnotations ? (
                              <Eye className="h-3.5 w-3.5" />
                            ) : (
                              <EyeOff className="h-3.5 w-3.5" />
                            )}
                            <span>{showAnnotations ? "Visível" : "Oculto"}</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Controles direitos no desktop: cor ativa + desfazer/refazer + recolher painel */}
                <div className="hidden lg:flex items-center gap-1.5 shrink-0">
                  <div className="relative">
                    <button
                      type="button"
                      aria-label="Cor do desenho"
                      aria-expanded={colorPickerOpen}
                      onClick={() => {
                        setColorPickerOpen((v) => !v);
                        setMoreToolsOpen(false);
                      }}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] hover:bg-[var(--color-bg-subtle)] cursor-pointer"
                    >
                      <span
                        className="h-4 w-4 rounded-full border border-[var(--color-border-strong)]"
                        style={{ backgroundColor: activeColor }}
                      />
                    </button>
                    {colorPickerOpen && (
                      <div
                        role="group"
                        aria-label="Escolher cor do desenho"
                        className="absolute right-0 top-full mt-2 z-[var(--z-dropdown)] flex items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--color-border-default)] bg-[var(--color-bg-surface-elevated)] p-2 shadow-[var(--shadow-lg)]"
                      >
                        {COLOR_SWATCHES.map((sw) => (
                          <button
                            key={sw.hex}
                            type="button"
                            aria-label={sw.label}
                            aria-pressed={activeColor === sw.hex}
                            onClick={() => {
                              setActiveColor(sw.hex);
                              if (selectedAnnotation) {
                                updateSelectedAnnotation({ color: sw.hex });
                              }
                              setColorPickerOpen(false);
                            }}
                            className={`h-6 w-6 rounded-full border-2 cursor-pointer ${
                              activeColor === sw.hex
                                ? "border-[var(--color-text-primary)] scale-110"
                                : "border-[var(--color-border-subtle)]"
                            }`}
                            style={{ backgroundColor: sw.hex }}
                          />
                        ))}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    aria-label="Desfazer desenho"
                    disabled={undoStack.past.length === 0}
                    onClick={handleUndo}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-subtle)] hover:text-[var(--color-text-primary)] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <Undo2 className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    aria-label="Refazer desenho"
                    disabled={undoStack.future.length === 0}
                    onClick={handleRedo}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-subtle)] hover:text-[var(--color-text-primary)] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <Redo2 className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    aria-label={
                      panelOpen ? "Recolher painel lateral" : "Abrir painel lateral"
                    }
                    onClick={() => setPanelOpen((v) => !v)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-subtle)] hover:text-[var(--color-text-primary)] cursor-pointer"
                  >
                    {panelOpen ? (
                      <PanelRightClose className="h-4 w-4" />
                    ) : (
                      <PanelRightOpen className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </section>

              {/* Superfície de vídeo dominante na proporção original + SVG nos pixels úteis */}
              <div
                ref={stageContainerRef}
                data-ginga-media=""
                className="order-1 lg:order-2 relative aspect-video w-full lg:max-h-[calc(100dvh-258px)] overflow-hidden rounded-[var(--radius-sm)] border border-[var(--color-border-subtle)] bg-[#0A0C0B]"
              >
                <video
                  ref={videoRef}
                  src={clip.objectUrl}
                  playsInline
                  preload="metadata"
                  className="block h-full w-full object-contain"
                />
                <VideoAnnotationCanvas
                  containerRef={stageContainerRef}
                  videoWidth={clip.width}
                  videoHeight={clip.height}
                  activeTool={activeTool}
                  activeColor={activeColor}
                  activeStrokeWidth={activeStrokeWidth}
                  activeTeamId={activeTeamId}
                  activeCameraShotId={activeCameraShotId}
                  activeMomentId={activeMomentId}
                  currentTimeMs={currentTimeMs}
                  annotations={visibleAnnotations}
                  selectedAnnotationId={selectedAnnotationId}
                  showAnnotations={showAnnotations}
                  assistedDetections={assistedReviewed}
                  selectedDetectionId={selectedDetectionId}
                  showAssistedLayer={showAssistedLayer}
                  onSelectAnnotation={setSelectedAnnotationId}
                  onSelectDetection={setSelectedDetectionId}
                  onCreateAnnotation={(ann) => {
                    commitAnnotations([...annotations, ann]);
                    setSelectedAnnotationId(ann.id);
                    if (videoRef.current && !videoRef.current.paused) {
                      videoRef.current.pause();
                    }
                    setIsFrozen(true);
                  }}
                  onMoveAnnotation={handleMoveAnnotation}
                  onAdjustDetectionBox={handleAdjustDetectionBox}
                  onAddManualDetectionBox={handleAddManualDetectionBox}
                  onCancelTool={() => setActiveTool("select")}
                />

                {isFrozen && (
                  <div className="pointer-events-none absolute top-2.5 left-2.5 rounded-[var(--radius-xs)] border border-white/15 bg-[#10110F]/85 px-2.5 py-0.5 font-mono text-[10px] font-semibold tracking-wide text-[#F4F1E8]">
                    MOMENTO CONGELADO · {formatTimecode(currentTimeMs)}
                  </div>
                )}
              </div>

              {/* Linha do tempo acoplada diretamente ao vídeo + transporte compacto */}
              <div className="order-2 lg:order-3 flex flex-col gap-1.5 pt-0.5">
                {/* Barra de progresso limpa com marcadores de momentos salvos alinhados */}
                <div className="relative flex h-6 items-center">
                  <div className="pointer-events-none relative h-[3px] w-full rounded-full bg-[var(--color-border-subtle)]">
                    <div
                      className="h-full rounded-full bg-[var(--color-primary)]"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={Math.max(1, clip.durationMs)}
                    step={10}
                    value={Math.min(clip.durationMs, currentTimeMs)}
                    aria-label="Linha do tempo do vídeo"
                    onChange={(e) => handleSeekMs(Number(e.target.value))}
                    className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                  />
                  {/* Indicador atual (ponto sólido) */}
                  <span
                    aria-hidden="true"
                    style={{ left: `${progressPct}%` }}
                    className="pointer-events-none absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--color-primary)] ring-2 ring-[var(--color-bg-canvas)]"
                  />
                  {/* Marcadores de momentos salvos (círculos vazados) */}
                  {moments.length > 0 && clip.durationMs > 0 && (
                    <div
                      className="pointer-events-none absolute inset-0"
                      aria-label="Marcadores de momentos salvos"
                    >
                      {moments.map((m) => {
                        const pct = Math.max(
                          0,
                          Math.min(100, (m.timestamp_ms / clip.durationMs) * 100)
                        );
                        const isActive = activeMomentId === m.moment_id;
                        return (
                          <button
                            key={m.moment_id}
                            type="button"
                            title={`${m.title} (${formatTimecode(m.timestamp_ms)})`}
                            aria-label={`Ir para momento salvo: ${m.title}`}
                            onClick={() => handleRestoreMoment(m)}
                            style={{ left: `${pct}%` }}
                            className={`pointer-events-auto absolute top-1/2 -translate-x-1/2 -translate-y-1/2 h-3.5 w-3.5 rounded-full border-2 cursor-pointer transition-transform hover:scale-125 ${
                              isActive
                                ? "border-[var(--color-primary-text)] bg-[var(--color-primary)]"
                                : "border-[var(--color-primary-text)] bg-[var(--color-bg-canvas)]"
                            }`}
                          />
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Controles principais de transporte (única linha limpa) */}
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-[var(--color-text-primary)] tabular-nums">
                    {formatTimecode(currentTimeMs)}
                  </span>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      aria-label="Retroceder um quadro"
                      onClick={() => handleStepFrame(-1)}
                      className="inline-flex min-h-[40px] min-w-[40px] sm:min-h-[34px] sm:min-w-[34px] items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-subtle)] hover:text-[var(--color-text-primary)] cursor-pointer"
                    >
                      <SkipBack className="h-4 w-4" aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      aria-label={isPlaying ? "Pausar" : "Reproduzir"}
                      onClick={handleTogglePlay}
                      className="inline-flex min-h-[40px] min-w-[40px] sm:min-h-[36px] sm:px-3 items-center justify-center gap-1.5 rounded-[var(--radius-sm)] bg-[var(--color-text-primary)] text-[var(--color-bg-canvas)] hover:opacity-90 text-xs font-semibold cursor-pointer transition-opacity"
                    >
                      {isPlaying ? (
                        <Pause className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                      )}
                      <span className="hidden xl:inline">
                        {isPlaying ? "Pausar" : "Reproduzir"}
                      </span>
                    </button>

                    <button
                      type="button"
                      aria-label="Avançar um quadro"
                      onClick={() => handleStepFrame(1)}
                      className="inline-flex min-h-[40px] min-w-[40px] sm:min-h-[34px] sm:min-w-[34px] items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-subtle)] hover:text-[var(--color-text-primary)] cursor-pointer"
                    >
                      <SkipForward className="h-4 w-4" aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      onClick={handleFreezeMoment}
                      className="inline-flex min-h-[40px] sm:min-h-[34px] items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border-subtle)] px-2.5 text-xs font-medium text-[var(--color-text-secondary)] hover:border-[var(--color-border-strong)] hover:text-[var(--color-text-primary)] cursor-pointer"
                    >
                      <Snowflake
                        className="h-3.5 w-3.5 text-[var(--color-primary-text)]"
                        aria-hidden="true"
                      />
                      <span className="hidden sm:inline">Congelar momento</span>
                      <span className="sm:hidden sr-only">Congelar momento</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <div
                      role="group"
                      aria-label="Velocidade de reprodução"
                      className="hidden sm:inline-flex items-center gap-0.5 border-r border-[var(--color-border-subtle)] pr-2"
                    >
                      {([0.25, 0.5, 1] as const).map((r) => (
                        <button
                          key={r}
                          type="button"
                          aria-pressed={playbackRate === r}
                          onClick={() => handleChangeSpeed(r)}
                          className={`min-h-[28px] px-1.5 rounded font-mono text-[11px] cursor-pointer ${
                            playbackRate === r
                              ? "text-[var(--color-primary-text)] font-bold underline underline-offset-4"
                              : "text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]"
                          }`}
                        >
                          {String(r).replace(".", ",")}×
                        </button>
                      ))}
                    </div>

                    <span className="font-mono text-xs text-[var(--color-text-muted)] tabular-nums">
                      {formatTimecode(clip.durationMs)}
                    </span>

                    <button
                      type="button"
                      aria-label="Tela cheia"
                      onClick={handleFullscreen}
                      className="hidden sm:inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-subtle)] hover:text-[var(--color-text-primary)] cursor-pointer"
                    >
                      <Maximize2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Linha técnica de precisão temporal e plano de câmera (obrigatório distinguir índice confirmado vs aproximado) */}
                <div className="flex items-center justify-between gap-2 pt-0.5 font-mono text-[10px] text-[var(--color-text-muted)]">
                  <span className="truncate">
                    {clip.width}×{clip.height} ·{" "}
                    {confirmedFrameIndex !== null
                      ? `Quadro #${confirmedFrameIndex} (MP4 CFR ${clip.timingProbe.confirmedFps} fps)`
                      : timingPrecision === "exact_rvfc"
                        ? "Tempo real de quadro (VFR/índice não confirmado)"
                        : "Precisão aproximada (FPS variável ou não indexado)"}
                  </span>
                  <span className="shrink-0">
                    <span className="hidden sm:inline">
                      Plano:{" "}
                      <strong className="text-[var(--color-text-secondary)]">
                        {activeCameraShotId}
                      </strong>{" "}
                      ·{" "}
                    </span>
                    {visibleAnnotations.length} desenho(s) visíveis
                  </span>
                </div>
              </div>

              {/* Editor rápido da anotação selecionada (exibido no modo Selecionar para não empurrar o momento ao desenhar) */}
              {selectedAnnotation && activeTool === "select" && (
                <div className="order-4 flex flex-wrap items-center justify-between gap-2 border-l-2 border-[var(--color-primary)] bg-[var(--color-bg-surface)] px-3 py-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[200px]">
                    <span className="font-mono text-[10px] uppercase text-[var(--color-primary-text)]">
                      Selecionado ({selectedAnnotation.kind})
                    </span>
                    <input
                      type="text"
                      aria-label="Texto ou rótulo do desenho selecionado"
                      value={selectedAnnotation.label ?? ""}
                      placeholder="Rótulo opcional..."
                      onChange={(e) =>
                        updateSelectedAnnotation({ label: e.target.value })
                      }
                      className="min-h-[36px] flex-1 min-w-[140px] rounded border border-[var(--color-border-subtle)] bg-[var(--color-bg-canvas)] px-2 text-xs text-[var(--color-text-primary)]"
                    />
                    <label className="inline-flex items-center gap-1.5 text-[11px] text-[var(--color-text-secondary)] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(selectedAnnotation.interval_ms)}
                        onChange={(e) =>
                          updateSelectedAnnotation({
                            interval_ms: e.target.checked
                              ? {
                                  start_ms: Math.max(0, currentTimeMs - 500),
                                  end_ms: Math.min(
                                    clip.durationMs,
                                    currentTimeMs + 1500
                                  ),
                                }
                              : null,
                          })
                        }
                        className="accent-[var(--color-primary)]"
                      />
                      <span>Intervalo explícito (±1,5s no plano)</span>
                    </label>
                  </div>
                  <Button
                    size="sm"
                    variant="danger"
                    leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                    onClick={() => {
                      commitAnnotations(
                        annotations.filter((a) => a.id !== selectedAnnotation.id)
                      );
                      setSelectedAnnotationId(null);
                    }}
                  >
                    Apagar
                  </Button>
                </div>
              )}
            </div>

            {/* Painel lateral editorial (328px desktop; bloco compacto + sheet no celular) */}
            {panelOpen && (
              <aside
                aria-label="Painel de momentos e assistência local"
                className="flex flex-col gap-3 lg:pl-6"
              >
                {/* Abas sublinhadas Momentos | Assistência IA (desktop e mobile) */}
                <div className="flex items-center gap-5 border-b border-[var(--color-border-subtle)]">
                  <button
                    type="button"
                    aria-pressed={sideTab === "moments"}
                    onClick={() => setSideTab("moments")}
                    className={`relative min-h-[38px] pb-2 text-xs font-semibold transition-colors cursor-pointer ${
                      sideTab === "moments"
                        ? "text-[var(--color-text-primary)]"
                        : "text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]"
                    }`}
                  >
                    Momentos{moments.length > 0 ? ` (${moments.length})` : ""}
                    {sideTab === "moments" && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-0 bottom-0 h-[2px] bg-[var(--color-primary-text)]"
                      />
                    )}
                  </button>
                  <button
                    type="button"
                    aria-pressed={sideTab === "assist"}
                    onClick={() => setSideTab("assist")}
                    className={`relative inline-flex min-h-[38px] items-center gap-1.5 pb-2 text-xs font-semibold transition-colors cursor-pointer ${
                      sideTab === "assist"
                        ? "text-[var(--color-text-primary)]"
                        : "text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]"
                    }`}
                  >
                    <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Assistência IA</span>
                    {sideTab === "assist" && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-0 bottom-0 h-[2px] bg-[var(--color-primary-text)]"
                      />
                    )}
                  </button>
                </div>

                <div className={sideTab === "moments" ? "flex flex-col gap-3" : "hidden"}>
                  {/* Bloco de momento atual */}
                  <div className="flex flex-col gap-2.5">
                    <div className="flex items-end justify-between gap-2">
                      <div>
                        <span className="font-mono text-[10px] uppercase tracking-[0.09em] text-[var(--color-text-muted)] block">
                          {activeMomentId ? "Editando momento" : "Quadro pausado"}
                        </span>
                        <span className="ginga-condensed text-[2.35rem] lg:text-[2.65rem] font-bold leading-[0.95] tabular-nums text-[var(--color-text-primary)]">
                          {formatTimecode(currentTimeMs)}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        {activeMomentId && (
                          <button
                            type="button"
                            onClick={() => {
                              setActiveMomentId(null);
                              setMomentTitle(`Lance em ${formatTimecode(currentTimeMs)}`);
                              setMomentNote("");
                              setUndoStack(createUndoStack([]));
                              setAssistedRaw([]);
                              setAssistedReviewed([]);
                              setCorrectionHistory2d([]);
                            }}
                            className="text-xs font-medium text-[var(--color-primary-text)] hover:underline cursor-pointer"
                          >
                            + Novo
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setMobileNoteSheetOpen(true)}
                          className="lg:hidden inline-flex min-h-[36px] items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border-default)] px-2.5 text-xs font-medium text-[var(--color-text-primary)] cursor-pointer"
                        >
                          <Pencil className="h-3 w-3" aria-hidden="true" />
                          <span>Editar nota</span>
                        </button>
                      </div>
                    </div>

                    {/* Prévia editorial compacta no celular (campos completos abrem no BottomSheet respeitando teclado virtual) */}
                    <div className="flex lg:hidden flex-col gap-0.5">
                      <p className="ginga-condensed text-xl font-bold uppercase leading-tight text-[var(--color-text-primary)] truncate">
                        {momentTitle.trim() || `Lance em ${formatTimecode(currentTimeMs)}`}
                      </p>
                      <p className="text-xs text-[var(--color-text-secondary)] line-clamp-1">
                        {momentNote.trim() ||
                          "Toque em Editar nota para registrar uma leitura tática."}
                      </p>
                    </div>

                    {/* Campos completos no desktop */}
                    <div className="hidden lg:flex flex-col gap-2">
                      <label className="flex flex-col gap-1">
                        <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--color-text-muted)]">
                          Título
                        </span>
                        <input
                          type="text"
                          aria-label="Título do momento"
                          value={momentTitle}
                          onChange={(e) => setMomentTitle(e.target.value)}
                          placeholder={`Lance em ${formatTimecode(currentTimeMs)}`}
                          className="min-h-[40px] w-full rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-bg-surface)] px-3 text-sm text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] focus:border-[var(--color-primary)] outline-none"
                        />
                      </label>

                      <label className="flex flex-col gap-1">
                        <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--color-text-muted)]">
                          Nota
                        </span>
                        <textarea
                          rows={3}
                          aria-label="Nota tática do momento"
                          value={momentNote}
                          onChange={(e) => setMomentNote(e.target.value)}
                          placeholder="Observação tática (ex.: o 7 recebe de frente e o 10 apoia por dentro)..."
                          className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-bg-surface)] px-3 py-2 text-sm text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] focus:border-[var(--color-primary)] outline-none"
                        />
                      </label>
                    </div>

                    <Button
                      variant="primary"
                      size="md"
                      fullWidth
                      leftIcon={<Save className="h-4 w-4" />}
                      onClick={() => void handleSaveMoment()}
                    >
                      Salvar momento ({annotations.length} desenho
                      {annotations.length === 1 ? "" : "s"})
                    </Button>
                  </div>

                  {/* Lista enxuta de momentos salvos separada por filete fino */}
                  <div className="flex flex-col gap-2 border-t border-[var(--color-border-subtle)] pt-3">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] uppercase tracking-[0.09em] text-[var(--color-text-muted)]">
                        Salvos neste clipe
                      </span>
                      {moments.length > 0 && (
                        <button
                          type="button"
                          onClick={() => void handleDeleteSavedSession(clip.clipId)}
                          className="text-[11px] text-[var(--color-text-muted)] hover:text-[var(--color-error)] cursor-pointer"
                        >
                          Excluir análise
                        </button>
                      )}
                    </div>

                    {moments.length === 0 ? (
                      <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed">
                        Congele um instante, faça seus desenhos e salve para voltar a este
                        momento com um toque.
                      </p>
                    ) : (
                      <ul className="divide-y divide-[var(--color-border-subtle)] max-h-[260px] overflow-y-auto">
                        {moments.map((m) => {
                          const active = activeMomentId === m.moment_id;
                          return (
                            <li
                              key={m.moment_id}
                              className={`flex items-center justify-between gap-2 py-2 pl-2 border-l-2 transition-colors ${
                                active
                                  ? "border-l-[var(--color-primary-text)] bg-[var(--color-primary-soft)]"
                                  : "border-l-transparent"
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => handleRestoreMoment(m)}
                                className="min-w-0 flex-1 text-left cursor-pointer"
                              >
                                <div className="flex items-baseline gap-2.5">
                                  <span className="font-mono text-xs font-semibold tabular-nums text-[var(--color-primary-text)] shrink-0">
                                    {formatTimecode(m.timestamp_ms)}
                                  </span>
                                  <span className="truncate text-xs font-semibold text-[var(--color-text-primary)]">
                                    {m.title}
                                  </span>
                                </div>
                                <p className="mt-0.5 font-mono text-[10px] text-[var(--color-text-muted)]">
                                  {m.annotations.length} desenho(s)
                                  {m.assisted_reviewed.length > 0
                                    ? ` · ${m.assisted_reviewed.length} det.`
                                    : ""}
                                </p>
                              </button>
                              <button
                                type="button"
                                aria-label={`Remover momento ${m.title}`}
                                onClick={() => void handleDeleteMoment(m.moment_id)}
                                className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded text-[var(--color-text-muted)] hover:text-[var(--color-error)] cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                </div>

                {/* BottomSheet mobile para editar título e nota respeitando teclado virtual */}
                <BottomSheet
                  open={mobileNoteSheetOpen}
                  onClose={() => setMobileNoteSheetOpen(false)}
                  title={`Nota do momento · ${formatTimecode(currentTimeMs)}`}
                >
                  {mobileNoteSheetOpen && (
                    <div className="flex flex-col gap-3">
                      <label className="flex flex-col gap-1">
                        <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--color-text-muted)]">
                          Título
                        </span>
                        <input
                          type="text"
                          value={momentTitle}
                          onChange={(e) => setMomentTitle(e.target.value)}
                          placeholder={`Lance em ${formatTimecode(currentTimeMs)}`}
                          className="min-h-[44px] w-full rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-bg-canvas)] px-3 text-sm text-[var(--color-text-primary)]"
                        />
                      </label>
                      <label className="flex flex-col gap-1">
                        <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--color-text-muted)]">
                          Nota tática
                        </span>
                        <textarea
                          rows={4}
                          value={momentNote}
                          onChange={(e) => setMomentNote(e.target.value)}
                          placeholder="Observação tática sobre o lance..."
                          className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-bg-canvas)] px-3 py-2 text-sm text-[var(--color-text-primary)]"
                        />
                      </label>
                      <Button
                        variant="primary"
                        size="lg"
                        fullWidth
                        onClick={() => setMobileNoteSheetOpen(false)}
                      >
                        Concluir edição
                      </Button>
                    </div>
                  )}
                </BottomSheet>

                <div className={sideTab === "assist" ? "block" : "hidden"}>
                  {renderAssistancePanel ? (
                    renderAssistancePanel({
                      clip,
                      getVideoElement: () => videoRef.current,
                      currentTimeMs,
                      confirmedFrameIndex,
                      timingPrecision,
                      activeCameraShotId,
                      activeMomentId: activeMomentId ?? "draft_moment",
                      assistedRaw,
                      assistedReviewed,
                      correctionHistory2d,
                      selectedDetectionId,
                      showAssistedLayer,
                      onToggleAssistedLayer: () =>
                        setShowAssistedLayer((v) => !v),
                      onSelectDetection: setSelectedDetectionId,
                      onStartManualBoxTool: () => setActiveTool("add_manual_box"),
                      onApplyMomentDetections: ({
                        jobId,
                        raw,
                        reviewed,
                        cameraShotId,
                      }) => {
                        setAssistedJobId(jobId);
                        setAssistedRaw(raw);
                        setAssistedReviewed(reviewed);
                        setActiveCameraShotId(cameraShotId);
                        setShowAssistedLayer(true);
                        setHasUnsavedDraft(true);
                      },
                      onUpdateReviewedDetections: (nextReviewed, nextHistory) => {
                        setAssistedReviewed(nextReviewed);
                        setCorrectionHistory2d(nextHistory);
                        setHasUnsavedDraft(true);
                      },
                      onCameraShotDetected: (newShotId) => {
                        setActiveCameraShotId(newShotId);
                        // Corte de câmera desativa a transformação atual (fail-closed) sem apagar outros momentos
                        setActiveRevision((prev) =>
                          prev
                            ? invalidateSpatialRevisionOnCameraCut(
                                prev,
                                newShotId,
                                "camera_cut_detected"
                              )
                            : null
                        );
                      },
                      onSeekMs: handleSeekMs,
                      onEngineReportChange: setEngineReport,
                    })
                  ) : (
                    <div className="flex flex-col gap-2 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-bg-canvas)] p-3 text-xs text-[var(--color-text-secondary)]">
                      <p className="font-semibold text-[var(--color-text-primary)]">
                        Assistência local desconectada
                      </p>
                      <p>{editorCaps.degradedBannerMessage}</p>
                    </div>
                  )}
                </div>

                {/* Equipe ativa para marcação manual rápida */}
                {activeTool === "player_marker" && (
                  <div className="border-t border-[var(--color-border-subtle)] pt-2.5">
                    <span className="font-mono text-[10px] uppercase text-[var(--color-text-muted)]">
                      Equipe do marcador manual
                    </span>
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {(
                        [
                          { id: "team_a", label: "Time A" },
                          { id: "team_b", label: "Time B" },
                          { id: "goalkeeper", label: "Goleiro" },
                          { id: "referee", label: "Árbitro" },
                          { id: "unknown", label: "Desconhecida" },
                        ] as const
                      ).map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setActiveTeamId(t.id)}
                          className={`min-h-[32px] rounded px-2 text-[11px] border cursor-pointer ${
                            activeTeamId === t.id
                              ? "border-[var(--color-primary-text)] bg-[var(--color-primary-soft)] text-[var(--color-text-primary)]"
                              : "border-[var(--color-border-subtle)] text-[var(--color-text-secondary)]"
                          }`}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </aside>
            )}
          </div>
        </div>
      )}
      </div>
    </div>
  );
}
