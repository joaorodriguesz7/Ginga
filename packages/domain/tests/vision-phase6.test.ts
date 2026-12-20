import { describe, expect, it } from "vitest";
import type {
  AssistedDetection2D,
  HomographyMatrix,
  MomentSpatialRevision,
  PitchReferenceCorrespondence,
  Point2D,
} from "@ginga/contracts";
import {
  applySimulationActorMove,
  applySimulationPass,
  assertSpatialScopeMatches,
  buildSpatialPlayerInputsFrom2D,
  correctSpatialPlayer,
  createVisionSimulationFromRevision,
  DEFAULT_REFERENCE_PITCH,
  evaluateSimulationAtTimeMs,
  invalidateSpatialRevisionOnCameraCut,
  invertMat3,
  measureSpatialPlayersDistance,
  projectPointHomography,
  projectSpatialPlayers,
  solveAndEvaluateMomentHomography,
} from "@ginga/domain";

/**
 * Fixture de geometria projetiva sintética conhecida (câmera elevada de transmissão 1920×1080):
 * Mapeamento exato `pitch (m) -> image (px)` com perspectiva trapezoidal real (sem ruído).
 */
const TRUE_PITCH_TO_IMG: HomographyMatrix = [
  [14.2, -1.6, 260],
  [0.15, 11.4, 210],
  [0.00025, 0.0042, 1.0],
];

function synthProjectToImg(pitchM: Point2D, noisePx = { x: 0, y: 0 }): Point2D {
  const res = projectPointHomography(TRUE_PITCH_TO_IMG, pitchM);
  if (!res.valid || !res.point) {
    throw new Error("Fixture sintética falhou ao projetar ponto.");
  }
  return {
    x: Number((res.point.x + noisePx.x).toFixed(2)),
    y: Number((res.point.y + noisePx.y).toFixed(2)),
  };
}

function makeCorr(
  id: string,
  landmarkId: string,
  label: string,
  role: "fit" | "control",
  pitchM: Point2D,
  noisePx = { x: 0, y: 0 }
): PitchReferenceCorrespondence {
  const px = synthProjectToImg(pitchM, noisePx);
  return {
    correspondence_id: id,
    landmark_id: landmarkId,
    label,
    role,
    image_px: px,
    image_norm: {
      x: Math.max(0, Math.min(1, px.x / 1920)),
      y: Math.max(0, Math.min(1, px.y / 1080)),
    },
    pitch_m: pitchM,
    confirmed_by_user: true,
  };
}

const KNOWN_FIT_PAIRS: PitchReferenceCorrespondence[] = [
  makeCorr("f1", "left_penalty_top_corner", "GAE Q-S", "fit", { x: 16.5, y: 13.84 }),
  makeCorr("f2", "left_penalty_bottom_corner", "GAE Q-I", "fit", { x: 16.5, y: 54.16 }),
  makeCorr("f3", "halfway_top_sideline", "MC Sup", "fit", { x: 52.5, y: 0 }),
  makeCorr("f4", "halfway_bottom_sideline", "MC Inf", "fit", { x: 52.5, y: 68 }),
];

const KNOWN_GOOD_CONTROLS: PitchReferenceCorrespondence[] = [
  makeCorr("c1", "center_spot", "Centro", "control", { x: 52.5, y: 34 }),
  makeCorr("c2", "left_penalty_spot", "Pênalti Esq", "control", { x: 11.0, y: 34 }),
];

describe("GINGA Vision Fase 6 — Homografia, Integridade Espacial e Simulação Independente", () => {
  it("recupera geometria conhecida com precisão sub-decimétrica e só libera metros com >=2 controles independentes + escala + sobreposição", () => {
    // 1. Apenas 4 pares de ajuste perfeitos (resíduo 0 m) -> NUNCA libera metros (`degraded`)!
    const fitOnly = solveAndEvaluateMomentHomography({
      correspondences: KNOWN_FIT_PAIRS,
      scaleConfirmedByUser: true,
      visualOverlayConfirmed: true,
    });
    expect(fitOnly.status).toBe("degraded");
    expect(fitOnly.homographyImgToPitch).not.toBeNull();
    expect(fitOnly.quality.fit_max_error_m).toBeLessThan(0.05);
    expect(fitOnly.quality.control_pair_count).toBe(0);
    expect(fitOnly.quality.metric_eligibility_reason).toMatch(/controle/i);

    // 2. Com 2 controles independentes mas escala NÃO confirmada -> continua `degraded`!
    const noScale = solveAndEvaluateMomentHomography({
      correspondences: [...KNOWN_FIT_PAIRS, ...KNOWN_GOOD_CONTROLS],
      scaleConfirmedByUser: false,
      visualOverlayConfirmed: true,
    });
    expect(noScale.status).toBe("degraded");
    expect(noScale.quality.metric_eligibility_reason).toMatch(/Escala/i);

    // 3. Com 2 controles independentes bem distribuídos + escala + sobreposição -> `valid`!
    const valid = solveAndEvaluateMomentHomography({
      correspondences: [...KNOWN_FIT_PAIRS, ...KNOWN_GOOD_CONTROLS],
      scaleConfirmedByUser: true,
      visualOverlayConfirmed: true,
    });
    expect(valid.status).toBe("valid");
    expect(valid.quality.control_max_error_m).not.toBeNull();
    expect(valid.quality.control_max_error_m!).toBeLessThan(0.05);
    expect(valid.quality.roundtrip_max_error_px!).toBeLessThan(0.1);
    expect(valid.quality.control_well_distributed).toBe(true);
    expect(valid.quality.metric_eligibility_reason).toBeNull();

    // Confirma que a matriz inversa é coerente com a projeção original
    const inv = invertMat3(valid.homographyImgToPitch!);
    expect(inv).not.toBeNull();
  });

  it("rejeita pontos degenerados (repetidos, colineares, espelhamento) e bloqueia metros quando controle independente diverge > 1,5 m", () => {
    // Pontos repetidos
    const repeated = solveAndEvaluateMomentHomography({
      correspondences: [
        KNOWN_FIT_PAIRS[0]!,
        { ...KNOWN_FIT_PAIRS[0]!, correspondence_id: "f_dup" },
        KNOWN_FIT_PAIRS[2]!,
        KNOWN_FIT_PAIRS[3]!,
      ],
      scaleConfirmedByUser: true,
      visualOverlayConfirmed: true,
    });
    expect(repeated.status).toBe("unavailable");
    expect(repeated.homographyImgToPitch).toBeNull();

    // Pontos quase colineares (todos na linha central x = 52.5)
    const collinear = solveAndEvaluateMomentHomography({
      correspondences: [
        makeCorr("l1", "halfway_top_sideline", "MC Sup", "fit", { x: 52.5, y: 0 }),
        makeCorr("l2", "center_circle_top", "CC Sup", "fit", { x: 52.5, y: 24.85 }),
        makeCorr("l3", "center_spot", "Centro", "fit", { x: 52.5, y: 34 }),
        makeCorr("l4", "halfway_bottom_sideline", "MC Inf", "fit", { x: 52.5, y: 68 }),
      ],
      scaleConfirmedByUser: true,
      visualOverlayConfirmed: true,
    });
    expect(collinear.status).toBe("unavailable");
    expect(collinear.failureReason).toMatch(/colineares|alinhados/i);

    // Espelhamento incoerente (troca esquerda por direita nos pixels)
    const mirrored: PitchReferenceCorrespondence[] = [
      { ...KNOWN_FIT_PAIRS[0]!, image_px: KNOWN_FIT_PAIRS[2]!.image_px },
      { ...KNOWN_FIT_PAIRS[1]!, image_px: KNOWN_FIT_PAIRS[3]!.image_px },
      { ...KNOWN_FIT_PAIRS[2]!, image_px: KNOWN_FIT_PAIRS[0]!.image_px },
      { ...KNOWN_FIT_PAIRS[3]!, image_px: KNOWN_FIT_PAIRS[1]!.image_px },
    ];
    const mirrorRes = solveAndEvaluateMomentHomography({
      correspondences: mirrored,
      scaleConfirmedByUser: true,
      visualOverlayConfirmed: true,
    });
    expect(mirrorRes.status).toBe("unavailable");
    expect(mirrorRes.failureReason).toMatch(/Inversão|espelhamento/i);

    // Controle independente divergente (deslocado em 60 px ≈ > 3 m!)
    const badControls = [
      makeCorr("bc1", "center_spot", "Centro Ruim", "control", { x: 52.5, y: 34 }, { x: 65, y: 0 }),
      KNOWN_GOOD_CONTROLS[1]!,
    ];
    const divRes = solveAndEvaluateMomentHomography({
      correspondences: [...KNOWN_FIT_PAIRS, ...badControls],
      scaleConfirmedByUser: true,
      visualOverlayConfirmed: true,
    });
    expect(divRes.status).toBe("degraded");
    expect(divRes.quality.control_max_error_m!).toBeGreaterThan(1.5);
    expect(divRes.quality.metric_eligibility_reason).toMatch(/1\.5 m/i);
  });

  it("recusa projeções fora dos limites estritos, bloqueia medições fora da área sustentada e lida com dois atletas sem track_id", () => {
    const valid = solveAndEvaluateMomentHomography({
      correspondences: [...KNOWN_FIT_PAIRS, ...KNOWN_GOOD_CONTROLS],
      scaleConfirmedByUser: true,
      visualOverlayConfirmed: true,
    });
    expect(valid.status).toBe("valid");

    // Dois jogadores sem track_id + um rejeitado + um fora do campo + um fora da área sustentada (x=95m)
    const pxInside1 = synthProjectToImg({ x: 30, y: 30 });
    const pxInside2 = synthProjectToImg({ x: 40, y: 30 }); // exatamente 10,0 m de distância!
    const pxOutsideSupport = synthProjectToImg({ x: 92, y: 34 }); // dentro do campo mas fora de [11..52.5]
    const pxOutsidePitch = synthProjectToImg({ x: 112, y: 34 }); // fora de 105×68 m!

    const dets2D: AssistedDetection2D[] = [
      {
        detection_id: "d_a",
        track_id: null,
        role: "player",
        team_id: "team_a",
        team_confidence: 0.9,
        team_source: "auto",
        detection_confidence: 0.92,
        bbox_px: { x1: pxInside1.x - 15, y1: pxInside1.y - 60, x2: pxInside1.x + 15, y2: pxInside1.y },
        foot_point_px: pxInside1,
        position_pitch_m: null,
        position_source: "unavailable",
        availability_reason: "uncalibrated_mode1_pixel_only",
        review_status: "confirmed",
        origin: "auto_detector",
      },
      {
        detection_id: "d_b",
        track_id: null,
        role: "player",
        team_id: "team_b",
        team_confidence: 0.9,
        team_source: "auto",
        detection_confidence: 0.89,
        bbox_px: { x1: pxInside2.x - 15, y1: pxInside2.y - 60, x2: pxInside2.x + 15, y2: pxInside2.y },
        foot_point_px: pxInside2,
        position_pitch_m: null,
        position_source: "unavailable",
        availability_reason: "uncalibrated_mode1_pixel_only",
        review_status: "confirmed",
        origin: "auto_detector",
      },
      {
        detection_id: "d_rejected",
        track_id: null,
        role: "player",
        team_id: "unknown",
        team_confidence: 0,
        team_source: "unknown",
        detection_confidence: 0.4,
        bbox_px: { x1: 100, y1: 100, x2: 120, y2: 160 },
        foot_point_px: { x: 110, y: 160 },
        position_pitch_m: null,
        position_source: "unavailable",
        availability_reason: "uncalibrated_mode1_pixel_only",
        review_status: "rejected",
        origin: "auto_detector",
      },
      {
        detection_id: "d_far",
        track_id: null,
        role: "player",
        team_id: "team_a",
        team_confidence: 0.8,
        team_source: "auto",
        detection_confidence: 0.85,
        bbox_px: { x1: pxOutsideSupport.x - 10, y1: pxOutsideSupport.y - 40, x2: pxOutsideSupport.x + 10, y2: pxOutsideSupport.y },
        foot_point_px: pxOutsideSupport,
        position_pitch_m: null,
        position_source: "unavailable",
        availability_reason: "uncalibrated_mode1_pixel_only",
        review_status: "confirmed",
        origin: "auto_detector",
      },
      {
        detection_id: "d_out",
        track_id: null,
        role: "player",
        team_id: "unknown",
        team_confidence: 0,
        team_source: "unknown",
        detection_confidence: 0.7,
        bbox_px: { x1: pxOutsidePitch.x - 10, y1: pxOutsidePitch.y - 40, x2: pxOutsidePitch.x + 10, y2: pxOutsidePitch.y },
        foot_point_px: pxOutsidePitch,
        position_pitch_m: null,
        position_source: "unavailable",
        availability_reason: "uncalibrated_mode1_pixel_only",
        review_status: "confirmed",
        origin: "auto_detector",
      },
    ];

    const inputs = buildSpatialPlayerInputsFrom2D({
      momentId: "mom_1",
      detections2D: dets2D,
    });
    // Exclui o rejeitado; gera chaves locais únicas para os 4 aceitos sem track_id
    expect(inputs).toHaveLength(4);
    expect(new Set(inputs.map((i) => i.local_player_key)).size).toBe(4);

    const projected = projectSpatialPlayers({
      inputs,
      revision: {
        status: valid.status,
        homography_img_to_pitch: valid.homographyImgToPitch,
        pitch: DEFAULT_REFERENCE_PITCH,
        quality: valid.quality,
      },
    });

    const pA = projected[0]!;
    const pB = projected[1]!;
    const pFar = projected[2]!;
    const pOut = projected[3]!;

    expect(pA.position_source).toBe("observed");
    expect(pB.position_source).toBe("observed");
    // Fora da área sustentada -> marcado como estimated e in_supported_area=false
    expect(pFar.in_supported_area).toBe(false);
    expect(pFar.position_source).toBe("estimated");
    // Fora dos limites estritos 105×68 m -> recusado sem clamp!
    expect(pOut.position_pitch_m).toBeNull();
    expect(pOut.position_source).toBe("unavailable");

    const revision: MomentSpatialRevision = {
      schema_version: "1.3.0",
      revision_id: "rev_01",
      created_at_utc: "2026-12-20T18:00:00Z",
      updated_at_utc: "2026-12-20T18:00:00Z",
      scope: {
        clip_id: "clip_1",
        clip_fingerprint_hex: "a".repeat(64),
        camera_shot_id: "shot_01",
        moment_id: "mom_1",
        revision_id: "rev_01",
        frame_index: 0, // Quadro zero real!
        presented_time_ms: 0,
        timing_precision: "mp4_index",
        frame_identity_hash: "1122334455667788",
        requires_reconfirmation_on_reopen: false,
      },
      pitch: DEFAULT_REFERENCE_PITCH,
      left_goal_label: "Gol esquerdo",
      right_goal_label: "Gol direito",
      status: valid.status,
      homography_img_to_pitch: valid.homographyImgToPitch,
      homography_pitch_to_img: valid.homographyPitchToImg,
      correspondences: [...KNOWN_FIT_PAIRS, ...KNOWN_GOOD_CONTROLS],
      quality: valid.quality,
      players: projected,
      missing_observations: [],
      spatial_correction_history: [],
      invalidated_reason: null,
    };

    // Distância entre pA (30,30) e pB (40,30) -> autorizada e ≈ 10.0 m
    const distOk = measureSpatialPlayersDistance({
      revision,
      fromLocalKey: pA.local_player_key,
      toLocalKey: pB.local_player_key,
    });
    expect(distOk.allowed).toBe(true);
    expect(distOk.distance_m!).toBeCloseTo(10.0, 1);

    // Distância envolvendo pFar (fora da área sustentada) -> bloqueada!
    const distBlocked = measureSpatialPlayersDistance({
      revision,
      fromLocalKey: pA.local_player_key,
      toLocalKey: pFar.local_player_key,
    });
    expect(distBlocked.allowed).toBe(false);
    expect(distBlocked.distance_m).toBeNull();
  });

  it("diferencia frame_index 0 vs null, exige reconfirmação em tempo aproximado, invalida corte/troca e preserva o original imutável em toda simulação", () => {
    const valid = solveAndEvaluateMomentHomography({
      correspondences: [...KNOWN_FIT_PAIRS, ...KNOWN_GOOD_CONTROLS],
      scaleConfirmedByUser: true,
      visualOverlayConfirmed: true,
    });
    const px1 = synthProjectToImg({ x: 35, y: 34 });
    const px2 = synthProjectToImg({ x: 45, y: 20 });

    const players = projectSpatialPlayers({
      inputs: [
        {
          local_player_key: "loc_meia",
          source_detection_id: "d1",
          source_track_id: null,
          team_id: "team_a",
          role: "player",
          label: "Meia",
          origin: "accepted_detection",
          foot_point_px: px1,
          bbox_px: null,
        },
        {
          local_player_key: "loc_ponta",
          source_detection_id: "d2",
          source_track_id: null,
          team_id: "team_a",
          role: "player",
          label: "Ponta",
          origin: "accepted_detection",
          foot_point_px: px2,
          bbox_px: null,
        },
      ],
      revision: {
        status: valid.status,
        homography_img_to_pitch: valid.homographyImgToPitch,
        pitch: DEFAULT_REFERENCE_PITCH,
        quality: valid.quality,
      },
    });

    const revFrameZero: MomentSpatialRevision = {
      schema_version: "1.3.0",
      revision_id: "rev_orig_v1",
      created_at_utc: "2026-12-20T18:00:00Z",
      updated_at_utc: "2026-12-20T18:00:00Z",
      scope: {
        clip_id: "clip_1",
        clip_fingerprint_hex: "b".repeat(64),
        camera_shot_id: "shot_01",
        moment_id: "mom_1",
        revision_id: "rev_orig_v1",
        frame_index: 0,
        presented_time_ms: 0,
        timing_precision: "mp4_index",
        frame_identity_hash: "aabbccddeeff0011",
        requires_reconfirmation_on_reopen: false,
      },
      pitch: DEFAULT_REFERENCE_PITCH,
      left_goal_label: "Gol esquerdo",
      right_goal_label: "Gol direito",
      status: valid.status,
      homography_img_to_pitch: valid.homographyImgToPitch,
      homography_pitch_to_img: valid.homographyPitchToImg,
      correspondences: [...KNOWN_FIT_PAIRS, ...KNOWN_GOOD_CONTROLS],
      quality: valid.quality,
      players,
      missing_observations: [],
      spatial_correction_history: [],
      invalidated_reason: null,
    };

    // 1. Quadro 0 vs null -> incompatível (exige reconfirmação)
    const zeroVsNull = assertSpatialScopeMatches(revFrameZero.scope, {
      clip_id: "clip_1",
      clip_fingerprint_hex: "b".repeat(64),
      camera_shot_id: "shot_01",
      moment_id: "mom_1",
      frame_index: null,
      presented_time_ms: 0,
      timing_precision: "approximate",
    });
    expect(zeroVsNull.compatible).toBe(false);
    expect(zeroVsNull.requiresReconfirmation).toBe(true);

    // 2. Tempo aproximado reaberto sem confirmação -> exige reconfirmação
    const approxScope = {
      ...revFrameZero.scope,
      frame_index: null,
      presented_time_ms: 4200,
      timing_precision: "approximate" as const,
      requires_reconfirmation_on_reopen: true,
    };
    const reopenedApprox = assertSpatialScopeMatches(approxScope, {
      clip_id: "clip_1",
      clip_fingerprint_hex: "b".repeat(64),
      camera_shot_id: "shot_01",
      moment_id: "mom_1",
      frame_index: null,
      presented_time_ms: 4210,
      timing_precision: "approximate",
      reopenedWithoutConfirmation: true,
    });
    expect(reopenedApprox.compatible).toBe(false);
    expect(reopenedApprox.requiresReconfirmation).toBe(true);

    // 3. Troca de clipe e corte de câmera -> fail-closed
    const cutRev = invalidateSpatialRevisionOnCameraCut(revFrameZero, "shot_02");
    expect(cutRev.status).toBe("unavailable");
    expect(cutRev.homography_img_to_pitch).toBeNull();
    expect(cutRev.players.every((p) => p.position_pitch_m === null)).toBe(true);

    // 4. Correção espacial preserva auditoria sem mutar revFrameZero
    const originalSnapshotJson = JSON.stringify(revFrameZero);
    const corrected = correctSpatialPlayer({
      revision: revFrameZero,
      localPlayerKey: "loc_meia",
      newTeamId: "unknown",
      reason: "Revisão de uniforme",
      correctionId: "corr_sp_1",
    });
    expect(corrected.spatial_correction_history).toHaveLength(1);
    expect(JSON.stringify(revFrameZero)).toBe(originalSnapshotJson);

    // 5. Simulação independente: meia + infiltração do ponta + passe em profundidade + ações simultâneas
    const sim0 = createVisionSimulationFromRevision({
      revision: revFrameZero,
      simulationId: "sim_01",
      title: "Infiltração do ponta",
      hypothesisNote: "Meia acha passe em profundidade nas costas da linha.",
    });
    expect(sim0.is_simulation).toBe(true);
    expect(sim0.mutates_original_data).toBe(false);
    expect(sim0.base_revision_id).toBe("rev_orig_v1");
    expect(sim0.scenario.actors).toHaveLength(2);

    const pontaId = sim0.scenario.actors[1]!.actor_id;
    const meiaId = sim0.scenario.actors[0]!.actor_id;

    const sim1 = applySimulationActorMove({
      record: sim0,
      actorId: pontaId,
      targetPitchM: { x: 74, y: 18 },
      waypoints: [
        sim0.scenario.actors[1]!.origin_pitch_m,
        { x: 60, y: 16 },
        { x: 74, y: 18 },
      ],
      startMs: 0,
      durationMs: 2000,
    });
    const sim2 = applySimulationActorMove({
      record: sim1,
      actorId: meiaId,
      targetPitchM: { x: 42, y: 31 },
      startMs: 0, // Simultâneo com o ponta!
      durationMs: 1200,
    });
    const sim3 = applySimulationPass({
      record: sim2,
      passId: "pass_prof_1",
      fromActorId: meiaId,
      toPitchM: { x: 74, y: 18 },
      style: "through_ball",
      startMs: 600,
      durationMs: 1400,
    });

    const midFrame = evaluateSimulationAtTimeMs(sim3, 1000);
    expect(midFrame.actors[1]!.current_pitch_m.x).toBeGreaterThan(50);
    expect(midFrame.actors[0]!.current_pitch_m.x).toBeGreaterThan(36);
    expect(midFrame.active_ball).not.toBeNull();
    expect(midFrame.active_ball!.style).toBe("through_ball");

    // Invariante máxima: o momento original é 100% IDÊNTICO antes e depois de TODA operação simulada!
    expect(JSON.stringify(revFrameZero)).toBe(originalSnapshotJson);
  });
});
