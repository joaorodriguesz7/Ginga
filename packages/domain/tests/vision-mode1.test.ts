import { describe, expect, it } from "vitest";
import {
  AssistedDetection2DSchema,
  VideoAnnotationSchema,
  type AssistedDetection2D,
  type VideoAnnotation,
} from "@ginga/contracts";
import {
  addManualPlayerDetection2D,
  applyDetection2DReview,
  computeUsefulVideoRect,
  createUndoStack,
  fingerprintsMatch,
  isAnnotationVisibleAtTime,
  pointToNormalizedVideo,
  pushUndoState,
  redoStackStep,
  resolveVisionEditorCapabilities,
  sanitizeClipDisplayName,
  undoStackStep,
  validateLocalVideoMetadata,
} from "@ginga/domain";

describe("GINGA Vision — Domínio Modo 01 (Fase 5: Bloco A & Bloco B)", () => {
  it("calcula área útil do vídeo excluindo barras pretas letterbox e pillarbox e rejeita cliques nas barras", () => {
    // Letterbox: vídeo 16:9 dentro de container quadrado 1000×1000
    const lb = computeUsefulVideoRect(1000, 1000, 1920, 1080);
    expect(lb.left).toBe(0);
    expect(lb.width).toBe(1000);
    expect(Math.round(lb.height)).toBe(563);
    expect(Math.round(lb.top)).toBe(219);
    // Clique na barra superior (y=50) é rejeitado quando clamp=false
    expect(pointToNormalizedVideo(500, 50, lb, false)).toBeNull();
    expect(pointToNormalizedVideo(500, 500, lb, false)).toEqual({ x: 0.5, y: 0.5 });

    // Pillarbox: vídeo 4:3 dentro de container 1600×900
    const pb = computeUsefulVideoRect(1600, 900, 1200, 900);
    expect(pb.top).toBe(0);
    expect(pb.height).toBe(900);
    expect(pb.width).toBe(1200);
    expect(pb.left).toBe(200);
    expect(pointToNormalizedVideo(100, 450, pb, false)).toBeNull();
    expect(pointToNormalizedVideo(800, 450, pb, false)).toEqual({ x: 0.5, y: 0.5 });
  });

  it("valida metadados locais: aceita clipes curtos da PoC, recomenda 30–60 s e bloqueia inválidos/acima do limite", () => {
    const shortPoc = validateLocalVideoMetadata({
      sizeBytes: 9_200_000,
      durationS: 10.27,
      width: 1920,
      height: 1080,
      mimeType: "video/mp4",
    });
    expect(shortPoc.valid).toBe(true);
    expect(shortPoc.advisories.some((a) => /Clipe curto/i.test(a))).toBe(true);

    const tooLong = validateLocalVideoMetadata({
      sizeBytes: 40_000_000,
      durationS: 240,
      width: 1920,
      height: 1080,
      mimeType: "video/mp4",
    });
    expect(tooLong.valid).toBe(false);

    const tooLarge = validateLocalVideoMetadata({
      sizeBytes: 600 * 1024 * 1024,
      durationS: 45,
      width: 1920,
      height: 1080,
      mimeType: "video/mp4",
    });
    expect(tooLarge.valid).toBe(false);
  });

  it("respeita escopo de momento, intervalo explícito e plano de câmera das anotações + pilha desfazer/refazer", () => {
    const annMoment: VideoAnnotation = VideoAnnotationSchema.parse({
      id: "a1",
      kind: "pass_line",
      moment_id: "mom_1",
      camera_shot_id: "shot_01",
      timestamp_ms: 4000,
      interval_ms: null,
      source_width_px: 1920,
      source_height_px: 1080,
      points: [
        { x: 0.3, y: 0.4 },
        { x: 0.6, y: 0.5 },
      ],
      color: "#00D1FF",
      stroke_width: 3,
      opacity: 0.95,
      created_at_utc: "2026-12-20T16:00:00Z",
    });

    expect(
      isAnnotationVisibleAtTime({
        annotation: annMoment,
        currentTimeMs: 4000,
        activeMomentId: "mom_1",
        activeCameraShotId: "shot_01",
      })
    ).toBe(true);
    // Troca de plano de câmera oculta anotação!
    expect(
      isAnnotationVisibleAtTime({
        annotation: annMoment,
        currentTimeMs: 4000,
        activeMomentId: "mom_1",
        activeCameraShotId: "shot_02",
      })
    ).toBe(false);

    const annInterval: VideoAnnotation = {
      ...annMoment,
      id: "a2",
      interval_ms: { start_ms: 3500, end_ms: 5500 },
    };
    expect(
      isAnnotationVisibleAtTime({
        annotation: annInterval,
        currentTimeMs: 4800,
        activeMomentId: null,
        activeCameraShotId: "shot_01",
      })
    ).toBe(true);
    expect(
      isAnnotationVisibleAtTime({
        annotation: annInterval,
        currentTimeMs: 6000,
        activeMomentId: null,
        activeCameraShotId: "shot_01",
      })
    ).toBe(false);

    let stack = createUndoStack<VideoAnnotation[]>([]);
    stack = pushUndoState(stack, [annMoment]);
    stack = pushUndoState(stack, [annMoment, annInterval]);
    expect(stack.present).toHaveLength(2);
    stack = undoStackStep(stack);
    expect(stack.present).toHaveLength(1);
    stack = redoStackStep(stack);
    expect(stack.present).toHaveLength(2);
  });

  it("compara impressão digital local, sanitiza caminhos pessoais e aplica modo degradado sem anunciar capacidades ausentes", () => {
    const fpA = {
      sha256_prefix_hex: "a".repeat(64),
      size_bytes: 10000,
      duration_ms: 10200,
      width: 1920,
      height: 1080,
      mime_type: "video/mp4",
    };
    expect(fingerprintsMatch(fpA, { ...fpA, duration_ms: 10250 })).toBe(true);
    expect(
      fingerprintsMatch(fpA, { ...fpA, sha256_prefix_hex: "b".repeat(64) })
    ).toBe(false);
    expect(sanitizeClipDisplayName("/Users/joao/Desktop/cruzeiro_palmeiras.mp4")).toBe(
      "cruzeiro_palmeiras.mp4"
    );

    // Modo degradado (ex.: pesos ausentes) nunca anuncia detect_moment como disponível
    const degradedNoWeights = resolveVisionEditorCapabilities("degraded", {
      detectMoment: false,
      trackSegment: false,
      teamClassification: false,
      reason: "Pesos do RF-DETR Small ausentes.",
    });
    expect(degradedNoWeights.manualToolsAvailable.freezeFrame).toBe(true);
    expect(degradedNoWeights.aiAssistedToolsAvailable.autoPlayerDetection).toBe(false);
    expect(degradedNoWeights.aiAssistedToolsAvailable.trackSegment).toBe(false);
    expect(degradedNoWeights.degradedBannerMessage).toContain("Pesos");
  });

  it("preserva resultado bruto 2D, registra histórico de correções (confirmar, reclassificar, ajustar, rejeitar, incluir) e mantém position_pitch_m=null sem calibração", () => {
    const rawDet: AssistedDetection2D = AssistedDetection2DSchema.parse({
      detection_id: "det_01",
      track_id: null, // quadro zero sem identidade persistente
      role: "player",
      team_id: "unknown",
      team_confidence: 0.42,
      team_source: "unknown",
      detection_confidence: 0.87,
      bbox_px: { x1: 400, y1: 300, x2: 460, y2: 430 },
      foot_point_px: { x: 430, y: 430 },
      position_pitch_m: null,
      position_source: "unavailable",
    });

    const step1 = applyDetection2DReview({
      reviewed: [rawDet],
      history: [],
      detectionId: "det_01",
      action: "reclassify",
      newTeamId: "team_a",
      reason: "Uniforme azul identificado manualmente",
      correctionId: "c1",
    });
    expect(rawDet.team_id).toBe("unknown"); // bruto preservado imutável!
    expect(step1.reviewed[0]!.team_id).toBe("team_a");
    expect(step1.reviewed[0]!.position_pitch_m).toBeNull();
    expect(step1.reviewed[0]!.position_source).toBe("unavailable");
    expect(step1.history).toHaveLength(1);
    expect(step1.history[0]!.before?.team_id).toBe("unknown");
    expect(step1.history[0]!.after.team_id).toBe("team_a");

    const step2 = applyDetection2DReview({
      reviewed: step1.reviewed,
      history: step1.history,
      detectionId: "det_01",
      action: "adjust_box",
      newBboxPx: { x1: 395, y1: 295, x2: 468, y2: 436 },
      reason: "Ajuste de caixa aos pés do jogador",
      correctionId: "c2",
    });
    expect(step2.reviewed[0]!.review_status).toBe("adjusted");
    expect(step2.reviewed[0]!.foot_point_px).toEqual({ x: 431.5, y: 436 });

    const step3 = addManualPlayerDetection2D({
      reviewed: step2.reviewed,
      history: step2.history,
      detectionId: "det_manual_1",
      bboxPx: { x1: 800, y1: 320, x2: 855, y2: 440 },
      teamId: "team_b",
      correctionId: "c3",
    });
    expect(step3.reviewed).toHaveLength(2);
    expect(step3.reviewed[1]!.origin).toBe("manual_user");
    expect(step3.reviewed[1]!.position_pitch_m).toBeNull();
    expect(step3.history).toHaveLength(3);
  });
});
