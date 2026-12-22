"use client";

/* eslint-disable @next/next/no-img-element */

import * as React from "react";
import Link from "next/link";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, FlaskConical } from "lucide-react";
import { GingaMark } from "@/design-system/brand/GingaLogo";
import { ThemeToggle } from "@/components/shell/ThemeToggle";
import { RecentActivitySection } from "@/components/shell/RecentActivitySection";
import {
  getPrimaryResumeActivity,
  getResumeAccessibleLabel,
  getResumeActivityHref,
  readRecentActivities,
  type RecentActivity,
} from "@/lib/continuity";
import {
  REDUCED_MOTION_STORAGE_KEY,
  useMotionPreference,
} from "@/lib/motionPreference";
import { useSustainedPerfDegradation } from "@/lib/perfDegradation";
import { cn } from "@/lib/cn";
import {
  CoverBrazilFlag,
  CoverDiagonalArrow,
  CoverScribble,
  CoverSeal,
  CoverViewToggleIcon,
  CoverWordmark,
} from "./CoverArtwork";
import {
  COVER_CHAPTERS,
  COVER_EMBRACE_IMAGE,
  getChapterSlot,
  type CoverChapter,
  type CoverChapterId,
} from "./coverChapters";
import "./HomeCover.css";

export interface HomeViewProps {
  showDesignLabLink?: boolean;
}

type CoverViewMode = "gallery" | "index";
type CoverIntroState = "idle" | "playing" | "done";

interface StoredCoverState {
  activeIndex: 0 | 1 | 2;
  viewMode: CoverViewMode;
  scrollY: number;
}

interface FlipBox {
  left: number;
  top: number;
  width: number;
  height: number;
  rotationDeg: number;
}

const COVER_STATE_STORAGE_KEY = "ginga.home-cover-state.v1";
const COVER_INTRO_STORAGE_KEY = "ginga.home-cover-intro-seen.v1";
const DESKTOP_FINE_MEDIA_QUERY = "(min-width: 768px) and (pointer: fine)";

function readStoredCoverState(): StoredCoverState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(COVER_STATE_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;

    const record = parsed as Record<string, unknown>;
    const activeIndex = record.activeIndex;
    const viewMode = record.viewMode;
    const scrollY = record.scrollY;

    if (activeIndex !== 0 && activeIndex !== 1 && activeIndex !== 2) return null;
    if (viewMode !== "gallery" && viewMode !== "index") return null;
    const safeScrollY =
      typeof scrollY === "number" && Number.isFinite(scrollY) && scrollY >= 0
        ? Math.min(scrollY, 8000)
        : 0;

    return {
      activeIndex,
      viewMode,
      scrollY: safeScrollY,
    };
  } catch {
    return null;
  }
}

function writeStoredCoverState(state: StoredCoverState): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(COVER_STATE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Armazenamento de sessão indisponível — segue apenas em memória
  }
}

function readIntroSeen(): boolean {
  if (typeof window === "undefined") return true;
  try {
    return window.sessionStorage.getItem(COVER_INTRO_STORAGE_KEY) === "1";
  } catch {
    return true;
  }
}

function markIntroSeen(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(COVER_INTRO_STORAGE_KEY, "1");
  } catch {
    // Storage indisponível
  }
}

function getStoryResumeLabel(activity: RecentActivity): string {
  if (activity.module === "competicoes") return "Retomar pelada";
  if (activity.module === "vision") return "Retomar análise";
  return "Retomar estudo";
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function PosterFallbackCard({ chapter }: { chapter: CoverChapter }) {
  return (
    <div
      className="cover-poster-fallback"
      style={{
        backgroundColor: chapter.fallbackBg,
        color: chapter.fallbackInk,
      }}
      aria-hidden="true"
    >
      <div className="flex items-center justify-between text-xs font-bold tracking-[0.14em] uppercase opacity-85">
        <span>{chapter.number}</span>
        <span>GINGA</span>
      </div>
      <div className="my-auto py-4">
        <div
          className="h-px w-full opacity-35"
          style={{ backgroundColor: chapter.fallbackInk }}
        />
        <p
          className="mt-3 text-2xl sm:text-3xl font-bold uppercase leading-none"
          style={{ fontFamily: "var(--font-cover-condensed)" }}
        >
          {chapter.displayTitle}
        </p>
      </div>
      <div className="flex items-center justify-between text-[11px] font-medium opacity-85">
        <span>Futebol Brasileiro</span>
        <span
          className="inline-block h-2.5 w-2.5 rounded-full"
          style={{ backgroundColor: chapter.fallbackAccent }}
        />
      </div>
    </div>
  );
}

export function HomeView({ showDesignLabLink = false }: HomeViewProps) {
  const { reducedMotion, systemReduced, mode: motionMode, toggleReducedMotion } =
    useMotionPreference();

  // Conservador mobile-first: nunca monta arte exclusiva de desktop antes da confirmação
  const [isDesktopFine, setIsDesktopFine] = React.useState(false);

  const [activeIndex, setActiveIndex] = React.useState<0 | 1 | 2>(0);
  const [viewMode, setViewMode] = React.useState<CoverViewMode>("gallery");
  const [sealRotationDeg, setSealRotationDeg] = React.useState(0);
  const [rewindingId, setRewindingId] = React.useState<CoverChapterId | null>(null);
  const [announcement, setAnnouncement] = React.useState("");
  const [introState, setIntroState] = React.useState<CoverIntroState>("idle");
  const [primaryResume, setPrimaryResume] = React.useState<RecentActivity | null>(null);

  // Estados de fallback por imagem (onError)
  const [failedChapters, setFailedChapters] = React.useState<
    Partial<Record<CoverChapterId, boolean>>
  >({});
  const [embraceFailed, setEmbraceFailed] = React.useState(false);

  // Janelas ativas para o guard de degradação sustentada (zero RAF em repouso)
  const [isCarouselAnimating, setIsCarouselAnimating] = React.useState(false);
  const [isDraggingState, setIsDraggingState] = React.useState(false);
  const [isFlipAnimating, setIsFlipAnimating] = React.useState(false);
  const [isStoryScrolling, setIsStoryScrolling] = React.useState(false);

  const perfMonitorActive =
    isDesktopFine &&
    !reducedMotion &&
    (isCarouselAnimating ||
      isDraggingState ||
      isFlipAnimating ||
      isStoryScrolling ||
      introState === "playing");

  const perfDegraded = useSustainedPerfDegradation({
    active: perfMonitorActive,
  });

  const motionDisabled = reducedMotion || perfDegraded;
  const activeChapter = COVER_CHAPTERS[activeIndex];

  // Refs de estrutura, foco, FLIP e gestos
  const toggleViewButtonRef = React.useRef<HTMLButtonElement | null>(null);
  const galleryRegionRef = React.useRef<HTMLDivElement | null>(null);
  const carouselViewportRef = React.useRef<HTMLDivElement | null>(null);
  const carouselTrackRef = React.useRef<HTMLDivElement | null>(null);
  const storySectionRef = React.useRef<HTMLElement | null>(null);

  const galleryMediaRefs = React.useRef<
    Partial<Record<CoverChapterId, HTMLDivElement | null>>
  >({});
  const indexMediaRefs = React.useRef<
    Partial<Record<CoverChapterId, HTMLDivElement | null>>
  >({});
  const flipSnapshotsRef = React.useRef<
    Partial<Record<CoverChapterId, FlipBox>> | null
  >(null);

  const activeIndexRef = React.useRef<0 | 1 | 2>(0);
  const viewModeRef = React.useRef<CoverViewMode>("gallery");
  const isDesktopFineRef = React.useRef(false);
  const introTimerRef = React.useRef<number | null>(null);
  const swapTimerRef = React.useRef<number | null>(null);
  const flipTimerRef = React.useRef<number | null>(null);
  const snapBackTimerRef = React.useRef<number | null>(null);
  const clickSuppressTimerRef = React.useRef<number | null>(null);
  const storyIdleTimerRef = React.useRef<number | null>(null);

  const dragRef = React.useRef<{
    phase: "idle" | "pending" | "dragging";
    pointerId: number | null;
    startX: number;
    startY: number;
    lastX: number;
    lastTime: number;
    velocityX: number;
    dx: number;
    suppressNextClick: boolean;
  }>({
    phase: "idle",
    pointerId: null,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastTime: 0,
    velocityX: 0,
    dx: 0,
    suppressNextClick: false,
  });

  activeIndexRef.current = activeIndex;
  viewModeRef.current = viewMode;
  isDesktopFineRef.current = isDesktopFine;

  const cancelIntro = React.useCallback(() => {
    if (introTimerRef.current !== null) {
      window.clearTimeout(introTimerRef.current);
      introTimerRef.current = null;
    }
    setIntroState((prev) => (prev === "playing" ? "done" : prev));
  }, []);

  const persistCurrentState = React.useCallback(() => {
    if (typeof window === "undefined") return;
    writeStoredCoverState({
      activeIndex: activeIndexRef.current,
      viewMode: viewModeRef.current,
      scrollY: window.scrollY || 0,
    });
  }, []);

  // Hidratação segura: viewport desktop/fine, continuidade local, restauração de estado e abertura 1x
  React.useEffect(() => {
    const activities = readRecentActivities();
    setPrimaryResume(getPrimaryResumeActivity(activities));

    const mq =
      typeof window.matchMedia === "function"
        ? window.matchMedia(DESKTOP_FINE_MEDIA_QUERY)
        : null;
    const initialDesktopFine = Boolean(mq?.matches);
    setIsDesktopFine(initialDesktopFine);

    const stored = readStoredCoverState();
    if (stored) {
      setActiveIndex(stored.activeIndex);
      setViewMode(stored.viewMode);
      if (stored.scrollY > 0 && !window.location.hash) {
        window.requestAnimationFrame(() => {
          window.scrollTo({ top: stored.scrollY, behavior: "auto" });
        });
      }
    }

    const osReduced =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let localReduced = false;
    try {
      localReduced =
        window.localStorage.getItem(REDUCED_MOTION_STORAGE_KEY) === "reduced";
    } catch {
      localReduced = false;
    }
    const canPlayIntro =
      initialDesktopFine &&
      !reducedMotion &&
      !osReduced &&
      !localReduced &&
      (!stored || (stored.viewMode === "gallery" && stored.scrollY < 40)) &&
      !readIntroSeen();

    if (canPlayIntro) {
      markIntroSeen();
      setIntroState("playing");
      introTimerRef.current = window.setTimeout(() => {
        introTimerRef.current = null;
        setIntroState("done");
      }, 860);
    } else {
      setIntroState("done");
    }

    const onMediaChange = (event: MediaQueryListEvent) => {
      setIsDesktopFine(event.matches);
    };
    mq?.addEventListener?.("change", onMediaChange);

    const onPageHide = () => {
      persistCurrentState();
    };
    window.addEventListener("pagehide", onPageHide);

    return () => {
      mq?.removeEventListener?.("change", onMediaChange);
      window.removeEventListener("pagehide", onPageHide);
      if (introTimerRef.current !== null) window.clearTimeout(introTimerRef.current);
      if (swapTimerRef.current !== null) window.clearTimeout(swapTimerRef.current);
      if (flipTimerRef.current !== null) window.clearTimeout(flipTimerRef.current);
      if (snapBackTimerRef.current !== null) window.clearTimeout(snapBackTimerRef.current);
      if (clickSuppressTimerRef.current !== null) {
        window.clearTimeout(clickSuppressTimerRef.current);
      }
      if (storyIdleTimerRef.current !== null) window.clearTimeout(storyIdleTimerRef.current);
    };
    // Executa uma única vez na montagem para manter abertura 1x e restauração idempotente
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Cancela abertura desktop imediatamente ao primeiro gesto ou se movimento reduzido ligar
  React.useEffect(() => {
    if (introState !== "playing") return;
    if (reducedMotion || !isDesktopFine) {
      cancelIntro();
      return;
    }

    const stop = () => cancelIntro();
    window.addEventListener("pointerdown", stop, { passive: true, once: true });
    window.addEventListener("keydown", stop, { once: true });
    window.addEventListener("wheel", stop, { passive: true, once: true });
    return () => {
      window.removeEventListener("pointerdown", stop);
      window.removeEventListener("keydown", stop);
      window.removeEventListener("wheel", stop);
    };
  }, [introState, reducedMotion, isDesktopFine, cancelIntro]);

  // Persiste índice e modo na sessão sempre que mudarem
  React.useEffect(() => {
    if (introState === "idle") return;
    writeStoredCoverState({
      activeIndex,
      viewMode,
      scrollY: typeof window !== "undefined" ? window.scrollY || 0 : 0,
    });
  }, [activeIndex, viewMode, introState]);

  // Troca circular de capítulo (setas, arraste ou teclado)
  const stepChapter = React.useCallback(
    (delta: 1 | -1) => {
      cancelIntro();
      const prevIndex = activeIndexRef.current;
      const nextIndex = ((prevIndex + delta + 3) % 3) as 0 | 1 | 2;
      const crossingIndex = ((prevIndex + (delta === 1 ? 2 : 1)) % 3) as 0 | 1 | 2;
      const crossingChapter = COVER_CHAPTERS[crossingIndex];
      const nextChapter = COVER_CHAPTERS[nextIndex];

      activeIndexRef.current = nextIndex;
      setActiveIndex(nextIndex);
      setAnnouncement(
        `${nextChapter.number} de 03: ${nextChapter.label} — ${nextChapter.subtitle}`
      );

      if (!motionDisabled) {
        setSealRotationDeg((deg) => deg + delta * 105);
        setRewindingId(crossingChapter.id);
        setIsCarouselAnimating(true);

        if (swapTimerRef.current !== null) {
          window.clearTimeout(swapTimerRef.current);
        }
        const swapMs = isDesktopFineRef.current ? 580 : 260;
        swapTimerRef.current = window.setTimeout(() => {
          setRewindingId(null);
          setIsCarouselAnimating(false);
          swapTimerRef.current = null;
        }, swapMs);
      } else {
        setRewindingId(null);
        setIsCarouselAnimating(false);
      }
    },
    [cancelIntro, motionDisabled]
  );

  // Cancela arraste em andamento com limpeza total
  const resetDrag = React.useCallback((withSnapBack: boolean) => {
    const state = dragRef.current;
    const viewport = carouselViewportRef.current;
    const track = carouselTrackRef.current;

    if (
      viewport &&
      state.pointerId !== null &&
      viewport.hasPointerCapture?.(state.pointerId)
    ) {
      try {
        viewport.releasePointerCapture(state.pointerId);
      } catch {
        // Ignora se captura já foi liberada
      }
    }

    state.phase = "idle";
    state.pointerId = null;
    state.dx = 0;
    state.velocityX = 0;
    setIsDraggingState(false);

    if (!track) return;
    track.classList.remove("is-dragging");

    if (withSnapBack) {
      track.classList.add("is-snapping-back");
      track.style.setProperty("--drag-x", "0px");
      if (snapBackTimerRef.current !== null) {
        window.clearTimeout(snapBackTimerRef.current);
      }
      snapBackTimerRef.current = window.setTimeout(() => {
        track.classList.remove("is-snapping-back");
        snapBackTimerRef.current = null;
      }, 240);
    } else {
      track.classList.remove("is-snapping-back");
      track.style.setProperty("--drag-x", "0px");
    }
  }, []);

  // Limpa arraste em blur ou resize da janela
  React.useEffect(() => {
    const abort = () => {
      if (dragRef.current.phase !== "idle") {
        dragRef.current.suppressNextClick = false;
        resetDrag(false);
      }
    };
    window.addEventListener("blur", abort);
    window.addEventListener("resize", abort, { passive: true });
    return () => {
      window.removeEventListener("blur", abort);
      window.removeEventListener("resize", abort);
    };
  }, [resetDrag]);

  // Captura de caixas reais para transição FLIP Galeria ↔ Índice
  const captureFlipSnapshots = React.useCallback(
    (sourceMode: CoverViewMode) => {
      if (motionDisabled || typeof window === "undefined") {
        flipSnapshotsRef.current = null;
        return;
      }

      const sourceMap =
        sourceMode === "gallery" ? galleryMediaRefs.current : indexMediaRefs.current;
      const snapshots: Partial<Record<CoverChapterId, FlipBox>> = {};
      let validCount = 0;

      COVER_CHAPTERS.forEach((chapter, i) => {
        const el = sourceMap[chapter.id];
        if (!el) return;
        const rect = el.getBoundingClientRect();
        if (rect.width > 8 && rect.height > 8) {
          let rotationDeg = 0;
          if (sourceMode === "gallery") {
            const slot = getChapterSlot(i, activeIndexRef.current);
            const angle = isDesktopFineRef.current ? 9 : 5;
            rotationDeg = slot === "left" ? -angle : slot === "right" ? angle : 0;
          }
          snapshots[chapter.id] = {
            left: rect.left,
            top: rect.top,
            width: rect.width,
            height: rect.height,
            rotationDeg,
          };
          validCount += 1;
        }
      });

      flipSnapshotsRef.current = validCount === COVER_CHAPTERS.length ? snapshots : null;
    },
    [motionDisabled]
  );

  const switchViewMode = React.useCallback(
    (nextMode: CoverViewMode, restoreToggleFocus = false) => {
      if (nextMode === viewModeRef.current) return;
      cancelIntro();
      if (dragRef.current.phase !== "idle") {
        dragRef.current.suppressNextClick = false;
        resetDrag(false);
      }

      captureFlipSnapshots(viewModeRef.current);
      setViewMode(nextMode);

      if (restoreToggleFocus) {
        window.requestAnimationFrame(() => {
          toggleViewButtonRef.current?.focus();
        });
      }
    },
    [cancelIntro, captureFlipSnapshots, resetDrag]
  );

  // Executa FLIP real após mudança de modo (com fallback automático para opacidade 150ms)
  React.useLayoutEffect(() => {
    const snapshots = flipSnapshotsRef.current;
    flipSnapshotsRef.current = null;
    if (!snapshots || motionDisabled) return;

    const targetMap =
      viewMode === "gallery" ? galleryMediaRefs.current : indexMediaRefs.current;
    let animatedAny = false;

    COVER_CHAPTERS.forEach((chapter, i) => {
      const first = snapshots[chapter.id];
      const targetEl = targetMap[chapter.id];
      if (!first || !targetEl || typeof targetEl.animate !== "function") return;

      const last = targetEl.getBoundingClientRect();
      if (last.width <= 8 || last.height <= 8) return;

      const dx = first.left + first.width / 2 - (last.left + last.width / 2);
      const dy = first.top + first.height / 2 - (last.top + last.height / 2);
      const sx = clamp(first.width / last.width, 0.15, 6);
      const sy = clamp(first.height / last.height, 0.15, 6);

      if (!Number.isFinite(dx) || !Number.isFinite(dy)) return;

      const targetRotation =
        viewMode === "gallery"
          ? (() => {
              const slot = getChapterSlot(i, activeIndexRef.current);
              const angle = isDesktopFineRef.current ? 9 : 5;
              return slot === "left" ? -angle : slot === "right" ? angle : 0;
            })()
          : 0;
      const deltaRot = first.rotationDeg - targetRotation;

      targetEl.animate(
        [
          {
            transform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(${sx.toFixed(3)}, ${sy.toFixed(3)}) rotate(${deltaRot}deg)`,
          },
          {
            transform: "translate3d(0, 0, 0) scale(1, 1) rotate(0deg)",
          },
        ],
        {
          duration: 380,
          easing: "cubic-bezier(0.19, 0.93, 0.24, 1)",
        }
      );
      animatedAny = true;
    });

    if (animatedAny) {
      setIsFlipAnimating(true);
      if (flipTimerRef.current !== null) window.clearTimeout(flipTimerRef.current);
      flipTimerRef.current = window.setTimeout(() => {
        setIsFlipAnimating(false);
        flipTimerRef.current = null;
      }, 420);
    }
  }, [viewMode, motionDisabled]);

  // Escape no modo Índice volta à Galeria e devolve o foco ao alternador
  React.useEffect(() => {
    if (viewMode !== "index") return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        switchViewMode("gallery", true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [viewMode, switchViewMode]);

  // Handlers de arraste horizontal no carrossel
  const handleCarouselPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const target = event.target as HTMLElement | null;
    if (target?.closest("button")) return;

    cancelIntro();
    dragRef.current.suppressNextClick = false;
    dragRef.current.phase = "pending";
    dragRef.current.pointerId = event.pointerId;
    dragRef.current.startX = event.clientX;
    dragRef.current.startY = event.clientY;
    dragRef.current.lastX = event.clientX;
    dragRef.current.lastTime = performance.now();
    dragRef.current.velocityX = 0;
    dragRef.current.dx = 0;
  };

  const handleCarouselPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const state = dragRef.current;
    if (state.phase === "idle" || state.pointerId !== event.pointerId) return;

    const rawDx = event.clientX - state.startX;
    const rawDy = event.clientY - state.startY;

    if (state.phase === "pending") {
      if (Math.hypot(rawDx, rawDy) < 8) return;
      if (Math.abs(rawDy) > Math.abs(rawDx) * 1.15) {
        // Intenção vertical: libera rolagem nativa sem capturar ponteiro
        state.phase = "idle";
        state.pointerId = null;
        return;
      }

      state.phase = "dragging";
      setIsDraggingState(true);
      try {
        carouselViewportRef.current?.setPointerCapture?.(event.pointerId);
      } catch {
        // Alguns navegadores sintéticos/testes não suportam setPointerCapture
      }
      carouselTrackRef.current?.classList.remove("is-snapping-back");
      carouselTrackRef.current?.classList.add("is-dragging");
    }

    const now = performance.now();
    const dt = Math.max(1, now - state.lastTime);
    const instantVelocity = (event.clientX - state.lastX) / dt;
    state.velocityX = state.velocityX * 0.6 + instantVelocity * 0.4;
    state.lastX = event.clientX;
    state.lastTime = now;

    const viewportWidth = carouselViewportRef.current?.clientWidth || 390;
    const maxPull = Math.min(260, viewportWidth * 0.42);
    const damped = rawDx / (1 + Math.abs(rawDx) / (maxPull * 2.2));
    state.dx = damped;

    carouselTrackRef.current?.style.setProperty("--drag-x", `${damped.toFixed(1)}px`);
  };

  const handleCarouselPointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    const state = dragRef.current;
    if (state.pointerId !== event.pointerId) return;

    if (state.phase !== "dragging") {
      state.phase = "idle";
      state.pointerId = null;
      return;
    }

    const finalDx = state.dx;
    const finalVelocity = state.velocityX;
    const viewportWidth = carouselViewportRef.current?.clientWidth || 390;
    const distanceThreshold = Math.min(72, viewportWidth * 0.16);
    const velocityThreshold = 0.42;

    // Suprime apenas o clique residual deste arraste confirmado
    state.suppressNextClick = true;
    if (clickSuppressTimerRef.current !== null) {
      window.clearTimeout(clickSuppressTimerRef.current);
    }
    clickSuppressTimerRef.current = window.setTimeout(() => {
      dragRef.current.suppressNextClick = false;
      clickSuppressTimerRef.current = null;
    }, 320);

    if (
      finalDx <= -distanceThreshold ||
      (finalDx < -18 && finalVelocity <= -velocityThreshold)
    ) {
      resetDrag(false);
      stepChapter(1);
    } else if (
      finalDx >= distanceThreshold ||
      (finalDx > 18 && finalVelocity >= velocityThreshold)
    ) {
      resetDrag(false);
      stepChapter(-1);
    } else {
      resetDrag(true);
    }
  };

  const handleCarouselPointerCancel = (event: React.PointerEvent<HTMLDivElement>) => {
    if (dragRef.current.pointerId !== event.pointerId) return;
    dragRef.current.suppressNextClick = false;
    resetDrag(false);
  };

  const handleCarouselLostCapture = () => {
    if (dragRef.current.phase === "dragging") {
      dragRef.current.suppressNextClick = false;
      resetDrag(false);
    }
  };

  const handleCarouselClickCapture = (event: React.MouseEvent<HTMLDivElement>) => {
    if (dragRef.current.suppressNextClick) {
      event.preventDefault();
      event.stopPropagation();
      dragRef.current.suppressNextClick = false;
    }
  };

  // Teclado ← / → restrito à galeria quando ela está em foco
  const handleGalleryKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (viewMode !== "gallery") return;
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === "ArrowRight") {
      event.preventDefault();
      stepChapter(1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      stepChapter(-1);
    }
  };

  // Seção #arquibancada: scroll-linked bidirecional APENAS em desktop sem movimento reduzido nem degradação
  const storyMotionActive = isDesktopFine && !motionDisabled;

  React.useEffect(() => {
    const section = storySectionRef.current;
    if (!section) return;

    if (!storyMotionActive) {
      section.style.setProperty("--story-p", "0.5");
      setIsStoryScrolling(false);
      return;
    }

    let isVisible = false;
    let rafId = 0;

    const updateProgress = () => {
      rafId = 0;
      const rect = section.getBoundingClientRect();
      const vh = window.innerHeight || 900;
      const entrySpan = vh * 0.88;
      const stickyTravel = Math.max(1, rect.height - vh);
      const progress = clamp((entrySpan - rect.top) / (entrySpan + stickyTravel), 0, 1);
      section.style.setProperty("--story-p", progress.toFixed(4));
    };

    const scheduleUpdate = () => {
      if (!isVisible) return;
      setIsStoryScrolling(true);
      if (storyIdleTimerRef.current !== null) {
        window.clearTimeout(storyIdleTimerRef.current);
      }
      storyIdleTimerRef.current = window.setTimeout(() => {
        setIsStoryScrolling(false);
        storyIdleTimerRef.current = null;
      }, 220);

      if (rafId === 0) {
        rafId = window.requestAnimationFrame(updateProgress);
      }
    };

    const onResize = () => {
      if (isVisible && rafId === 0) {
        rafId = window.requestAnimationFrame(updateProgress);
      }
    };

    const observer =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            (entries) => {
              const entry = entries[0];
              const nextVisible = Boolean(entry?.isIntersecting);
              if (nextVisible === isVisible) return;
              isVisible = nextVisible;

              if (isVisible) {
                updateProgress();
                window.addEventListener("scroll", scheduleUpdate, { passive: true });
                window.addEventListener("resize", onResize, { passive: true });
              } else {
                window.removeEventListener("scroll", scheduleUpdate);
                window.removeEventListener("resize", onResize);
                setIsStoryScrolling(false);
                if (rafId !== 0) {
                  window.cancelAnimationFrame(rafId);
                  rafId = 0;
                }
              }
            },
            { rootMargin: "120px 0px 120px 0px" }
          )
        : null;

    if (observer) {
      observer.observe(section);
    } else {
      updateProgress();
    }

    return () => {
      observer?.disconnect();
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", onResize);
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
      setIsStoryScrolling(false);
    };
  }, [storyMotionActive]);

  const handleBackToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: reducedMotion ? "auto" : "smooth",
    });
  };

  const storyCtaHref = primaryResume
    ? getResumeActivityHref(primaryResume)
    : "/competicoes";
  const storyCtaLabel = primaryResume
    ? getStoryResumeLabel(primaryResume)
    : "Organizar pelada";
  const storyCtaAriaLabel = primaryResume
    ? getResumeAccessibleLabel(primaryResume)
    : undefined;

  return (
    <div data-ginga-home="" className="min-h-dvh flex flex-col">
      {/* Região live dedicada: anuncia apenas mudanças intencionais na galeria */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      {/* Navegação global única da rota `/` */}
      <header className="cover-topbar">
          <div className="cover-topbar-inner">
            <Link
              href="/"
              aria-label="GINGA — Início"
              className="cover-brand-link"
              onClick={() => {
                if (viewMode === "index") {
                  switchViewMode("gallery");
                }
              }}
            >
              <GingaMark size={36} title="GINGA" />
            </Link>

            <nav aria-label="Navegação principal" className="cover-nav">
              {COVER_CHAPTERS.map((chapter) => (
                <Link
                  key={chapter.id}
                  href={chapter.href}
                  className="cover-nav-link"
                  onClick={persistCurrentState}
                >
                  {chapter.label}
                </Link>
              ))}
            </nav>

            <div className="cover-topbar-actions">
              {primaryResume && (
                <Link
                  href={getResumeActivityHref(primaryResume)}
                  aria-label={getResumeAccessibleLabel(primaryResume)}
                  className="cover-resume-link cover-resume-desktop"
                  onClick={persistCurrentState}
                >
                  <span className="cover-resume-dot" aria-hidden="true" />
                  <span>Retomar</span>
                </Link>
              )}

              {showDesignLabLink && (
                <Link
                  href="/dev/design-system"
                  aria-label="Abrir Design Lab"
                  className="cover-lab-link"
                >
                  <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Lab</span>
                </Link>
              )}

              <ThemeToggle />
              <button
                ref={toggleViewButtonRef}
                type="button"
                className="cover-view-toggle"
                aria-pressed={viewMode === "index"}
                aria-controls="cover-content-region"
                onClick={() =>
                  switchViewMode(viewMode === "gallery" ? "index" : "gallery")
                }
              >
                <CoverViewToggleIcon mode={viewMode} />
                <span className="cover-view-toggle-label">
                  {viewMode === "gallery" ? "Índice" : "Galeria"}
                </span>
              </button>
            </div>
          </div>
        </header>

        {/* Faixa auxiliar mobile/estreito para "Retomar" sem espremer a barra superior */}
        {primaryResume && (
          <div className="cover-resume-mobile-bar">
            <Link
              href={getResumeActivityHref(primaryResume)}
              aria-label={getResumeAccessibleLabel(primaryResume)}
              className="cover-resume-mobile-link"
              onClick={persistCurrentState}
            >
              <span className="cover-resume-dot" aria-hidden="true" />
              <span className="truncate">
                Retomar · {primaryResume.title}
              </span>
              <CoverDiagonalArrow className="h-3.5 w-3.5" />
            </Link>
          </div>
        )}

        {/* Conteúdo principal (landmark main + alvo do skip-link) */}
        <main id="main-content" tabIndex={-1} className="cover-main outline-none">
          {/* ==================== PRIMEIRA DOBRA (PAPEL #F4F1E8) ==================== */}
          <div
            className="cover-first-fold-body"
            data-intro={introState}
            data-perf-degraded={perfDegraded ? "true" : "false"}
          >
          <div className="cover-stage">
            {/* Cabeçalho editorial estável entre Galeria e Índice */}
            <div className="cover-masthead">
              <h1 className="sr-only">GINGA — Da várzea à prancheta.</h1>

              <span
                className="cover-slogan-side cover-slogan-side--left"
                aria-hidden="true"
              >
                <span>Da várzea</span>
                <span className="cover-scribble-wrap">
                  <CoverScribble />
                </span>
              </span>

              <div className="cover-wordmark-wrap">
                <CoverWordmark />
              </div>

              <span
                className="cover-slogan-side cover-slogan-side--right"
                aria-hidden="true"
              >
                à prancheta.
              </span>

              <p className="cover-slogan-mobile" aria-hidden="true">
                Da várzea à prancheta.
              </p>
            </div>

            {/* Região alternável: Galeria OU Índice (modo inativo fora da árvore de DOM/foco/a11y) */}
            <div
              id="cover-content-region"
              className="flex flex-1 flex-col min-h-0"
            >
              {viewMode === "gallery" ? (
                <div
                  ref={galleryRegionRef}
                  className="cover-gallery-region"
                  role="region"
                  aria-roledescription="carrossel"
                  aria-label="Módulos principais do GINGA"
                  onKeyDown={handleGalleryKeyDown}
                >
                  <div
                    ref={carouselViewportRef}
                    className="cover-carousel-viewport"
                    onPointerDown={handleCarouselPointerDown}
                    onPointerMove={handleCarouselPointerMove}
                    onPointerUp={handleCarouselPointerUp}
                    onPointerCancel={handleCarouselPointerCancel}
                    onLostPointerCapture={handleCarouselLostCapture}
                    onClickCapture={handleCarouselClickCapture}
                  >
                    {/* Setas mobile sobrepostas nas bordas (>= 44x44) */}
                    <button
                      type="button"
                      className="cover-mobile-arrow cover-mobile-arrow--prev"
                      aria-label="Módulo anterior"
                      onClick={() => stepChapter(-1)}
                    >
                      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      className="cover-mobile-arrow cover-mobile-arrow--next"
                      aria-label="Próximo módulo"
                      onClick={() => stepChapter(1)}
                    >
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>

                    <div ref={carouselTrackRef} className="cover-carousel-track">
                      <div className="cover-carousel-stage-inner">
                        {/* 3 identidades DOM estáveis: nunca remontam ao trocar o destaque */}
                        {COVER_CHAPTERS.map((chapter, idx) => {
                          const slot = getChapterSlot(idx, activeIndex);
                          const isCenter = slot === "center";
                          const isRewinding = rewindingId === chapter.id;
                          const imageFailed = Boolean(failedChapters[chapter.id]);

                          return (
                            <div
                              key={chapter.id}
                              className="cover-poster-slot"
                              data-slot={slot}
                              data-rewinding={isRewinding ? "true" : "false"}
                            >
                              <Link
                                href={chapter.href}
                                aria-label={
                                  isCenter
                                    ? `${chapter.label} — ${chapter.subtitle} (em destaque)`
                                    : `${chapter.number} / ${chapter.label} — ${chapter.subtitle}`
                                }
                                className="cover-poster-link"
                                onClick={persistCurrentState}
                              >
                                <div className="cover-poster-visual">
                                  <div
                                    ref={(node) => {
                                      galleryMediaRefs.current[chapter.id] = node;
                                    }}
                                    className="cover-poster-frame"
                                  >
                                    {imageFailed ? (
                                      <PosterFallbackCard chapter={chapter} />
                                    ) : (
                                      <img
                                        src={chapter.image.src}
                                        srcSet={chapter.image.srcSet}
                                        sizes="(max-width: 767px) 56vw, min(26vw, 350px)"
                                        width={chapter.image.width}
                                        height={chapter.image.height}
                                        alt=""
                                        draggable={false}
                                        loading="eager"
                                        decoding="async"
                                        fetchPriority={idx === 0 ? "high" : "low"}
                                        className="cover-poster-img"
                                        style={{
                                          objectPosition: chapter.image.objectPosition,
                                        }}
                                        onError={() =>
                                          setFailedChapters((prev) => ({
                                            ...prev,
                                            [chapter.id]: true,
                                          }))
                                        }
                                      />
                                    )}
                                  </div>

                                  <div className="cover-side-meta" aria-hidden="true">
                                    <span>
                                      {chapter.number} / {chapter.label}
                                    </span>
                                    <CoverDiagonalArrow className="h-4 w-4" />
                                  </div>
                                </div>
                              </Link>
                            </div>
                          );
                        })}

                        {/* Selo azul montado exclusivamente em desktop pointer:fine (zero bytes no mobile) */}
                        {isDesktopFine && (
                          <div className="cover-seal-anchor" aria-hidden="true">
                            <div
                              className="cover-seal-rotor"
                              style={{
                                transform: motionDisabled
                                  ? "none"
                                  : `rotate(${sealRotationDeg}deg)`,
                              }}
                            >
                              <CoverSeal />
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Legenda ativa abaixo do pôster central (tabIndex=-1 evita parada de Tab duplicada) */}
                  <div className="cover-caption-block">
                    <div key={activeChapter.id} className="cover-caption-anim">
                      <Link
                        href={activeChapter.href}
                        tabIndex={-1}
                        className="cover-caption-link"
                        onClick={persistCurrentState}
                      >
                        <h2 className="cover-caption-title">
                          {activeChapter.displayTitle}
                        </h2>
                        <span className="cover-caption-circle" aria-hidden="true">
                          <CoverDiagonalArrow className="h-4 w-4 sm:h-[18px] sm:w-[18px]" />
                        </span>
                      </Link>
                      <p className="cover-caption-subtitle">
                        {activeChapter.subtitle}
                      </p>
                    </div>
                  </div>

                  {/* Controles desktop inferiores: indicador deslizante 01 — 03 e setas 44x44 */}
                  <div className="cover-desktop-controls">
                    <div className="cover-progress" aria-hidden="true">
                      <span className="cover-progress-current">
                        {activeChapter.number}
                      </span>
                      <span className="cover-progress-track">
                        <span
                          className="cover-progress-thumb"
                          style={{
                            transform: `translate3d(${activeIndex * 100}%, 0, 0)`,
                          }}
                        />
                      </span>
                      <span className="cover-progress-total">03</span>
                    </div>

                    <div className="cover-arrow-group">
                      <button
                        type="button"
                        className="cover-desktop-arrow"
                        aria-label="Módulo anterior"
                        onClick={() => stepChapter(-1)}
                      >
                        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="cover-desktop-arrow"
                        aria-label="Próximo módulo"
                        onClick={() => stepChapter(1)}
                      >
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div
                  className="cover-index-region"
                  role="region"
                  aria-label="Índice dos módulos do GINGA"
                >
                  <ol className="cover-index-list">
                    {COVER_CHAPTERS.map((chapter) => {
                      const imageFailed = Boolean(failedChapters[chapter.id]);
                      return (
                        <li key={chapter.id} className="cover-index-item">
                          <Link
                            href={chapter.href}
                            className="cover-index-row"
                            onClick={persistCurrentState}
                          >
                            <span className="cover-index-num" aria-hidden="true">
                              {chapter.number}
                            </span>

                            <div
                              ref={(node) => {
                                indexMediaRefs.current[chapter.id] = node;
                              }}
                              className="cover-index-thumb"
                            >
                              {imageFailed ? (
                                <div
                                  className="h-full w-full"
                                  style={{ backgroundColor: chapter.fallbackBg }}
                                  aria-hidden="true"
                                />
                              ) : (
                                <img
                                  src={chapter.image.src}
                                  srcSet={chapter.image.srcSet}
                                  sizes="76px"
                                  width={chapter.image.width}
                                  height={chapter.image.height}
                                  alt=""
                                  draggable={false}
                                  loading="eager"
                                  decoding="async"
                                  className="cover-index-thumb-img"
                                  style={{
                                    objectPosition: chapter.image.objectPosition,
                                  }}
                                  onError={() =>
                                    setFailedChapters((prev) => ({
                                      ...prev,
                                      [chapter.id]: true,
                                    }))
                                  }
                                />
                              )}
                            </div>

                            <div className="cover-index-text-group">
                              <h2 className="cover-index-title">
                                {chapter.displayTitle}
                              </h2>
                              <p className="cover-index-subtitle">
                                {chapter.subtitle}
                              </p>
                            </div>

                            <CoverDiagonalArrow className="cover-index-arrow" />
                          </Link>
                        </li>
                      );
                    })}
                  </ol>
                </div>
              )}
            </div>
          </div>

          {/* Faixa editorial inferior da primeira dobra */}
          <div className="cover-footbar">
            <div className="cover-footbar-inner">
              <span className="cover-footbar-origin">
                <CoverBrazilFlag />
                <span>Futebol Brasileiro</span>
              </span>

              <a href="#arquibancada" className="cover-footbar-scroll">
                <span>Desça para explorar</span>
                <ArrowDown
                  className={cn(
                    "h-3.5 w-3.5",
                    viewMode === "index" && "text-[var(--cover-blue)]"
                  )}
                  aria-hidden="true"
                />
              </a>

              {viewMode === "gallery" && isDesktopFine ? (
                <span className="cover-footbar-hint" aria-hidden="true">
                  Arraste ou use ← →
                </span>
              ) : (
                <span className="hidden md:block" aria-hidden="true" />
              )}
            </div>
          </div>
          </div>

          {/* ==================== SEGUNDA SEÇÃO: #arquibancada (#10110F) ==================== */}
          <div className="cover-dark-band">
            <section
              ref={storySectionRef}
              id="arquibancada"
              aria-labelledby="arquibancada-heading"
              className="cover-story-section"
              data-story-motion={storyMotionActive ? "active" : "static"}
            >
              <div className="cover-story-sticky">
                {/* Recortes laterais montados APENAS em desktop pointer:fine (0 bytes extras no mobile) */}
                {isDesktopFine && (
                  <>
                    <div
                      className="cover-story-wing cover-story-wing--left"
                      aria-hidden="true"
                    >
                      {failedChapters.playbook ? (
                        <PosterFallbackCard chapter={COVER_CHAPTERS[2]} />
                      ) : (
                        <img
                          src={COVER_CHAPTERS[2].image.src}
                          srcSet={COVER_CHAPTERS[2].image.srcSet}
                          sizes="192px"
                          width={COVER_CHAPTERS[2].image.width}
                          height={COVER_CHAPTERS[2].image.height}
                          alt=""
                          loading="lazy"
                          decoding="async"
                          className="cover-story-wing-img"
                        />
                      )}
                    </div>

                    <div
                      className="cover-story-wing cover-story-wing--right"
                      aria-hidden="true"
                    >
                      {failedChapters.vision ? (
                        <PosterFallbackCard chapter={COVER_CHAPTERS[1]} />
                      ) : (
                        <img
                          src={COVER_CHAPTERS[1].image.src}
                          srcSet={COVER_CHAPTERS[1].image.srcSet}
                          sizes="192px"
                          width={COVER_CHAPTERS[1].image.width}
                          height={COVER_CHAPTERS[1].image.height}
                          alt=""
                          loading="lazy"
                          decoding="async"
                          className="cover-story-wing-img"
                        />
                      )}
                    </div>
                  </>
                )}

                <div className="cover-story-stage">
                  <div className="cover-story-media-frame">
                    {embraceFailed ? (
                      <div
                        className="h-full w-full"
                        style={{
                          background:
                            "radial-gradient(circle at 30% 25%, #6B4716 0%, #261C0E 55%, #10110F 100%)",
                        }}
                        aria-hidden="true"
                      />
                    ) : (
                      <img
                        src={COVER_EMBRACE_IMAGE.src}
                        srcSet={COVER_EMBRACE_IMAGE.srcSet}
                        sizes="(max-width: 767px) calc(100vw - 40px), min(76vw, 1080px)"
                        width={COVER_EMBRACE_IMAGE.width}
                        height={COVER_EMBRACE_IMAGE.height}
                        alt={COVER_EMBRACE_IMAGE.alt}
                        loading="lazy"
                        decoding="async"
                        className="cover-story-embrace-img"
                        onError={() => setEmbraceFailed(true)}
                      />
                    )}
                    <div className="cover-story-scrim" aria-hidden="true" />
                  </div>

                  <div className="cover-story-overlay">
                    <p className="cover-story-eyebrow">Da várzea à prancheta</p>
                    <h2
                      id="arquibancada-heading"
                      className="cover-story-headline"
                    >
                      Inteligência para
                      <br />
                      quem vive o jogo.
                    </h2>

                    <Link
                      href={storyCtaHref}
                      aria-label={storyCtaAriaLabel}
                      className="cover-story-cta"
                      onClick={persistCurrentState}
                    >
                      <span>{storyCtaLabel}</span>
                      <CoverDiagonalArrow className="h-4 w-4" />
                    </Link>
                  </div>
                </div>
              </div>
            </section>

            {/* Continuidade local (oculta automaticamente quando vazia) */}
            <RecentActivitySection
              surfaceVariant="cover-dark"
              onCleared={() => setPrimaryResume(null)}
            />
          </div>
        </main>

        {/* Rodapé escuro compacto (landmark contentinfo) */}
        <footer className="cover-dark-band cover-footer">
          <div className="cover-footer-inner">
            <div className="cover-footer-brand">
              <GingaMark size={30} title="GINGA" className="text-[#F4F1E8]" />
              <span>GINGA</span>
            </div>

            <div className="cover-footer-actions">
              <button
                type="button"
                className="cover-footer-btn cover-footer-motion-btn"
                aria-pressed={reducedMotion}
                disabled={systemReduced}
                title={
                  systemReduced
                    ? "Movimento reduzido definido nas preferências do sistema operacional"
                    : "Alternar movimento reduzido neste dispositivo"
                }
                onClick={toggleReducedMotion}
              >
                {systemReduced
                  ? "Movimento reduzido (SO)"
                  : motionMode === "reduced"
                    ? "Movimento reduzido: ativo"
                    : "Reduzir movimento"}
              </button>

              <button
                type="button"
                className="cover-footer-btn"
                onClick={handleBackToTop}
              >
                <span>Voltar ao topo</span>
                <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </footer>
    </div>
  );
}
