import { describe, expect, it } from "vitest";
import {
  AnalyzedMomentSchema,
  BallObservationSchema,
  FrameCalibrationStateSchema,
  GingaVisionArtifactV1Schema,
  MomentCalibrationSchema,
  PlayerObservationSchema,
  SimulationScenarioSchema,
  type AnalyzedMoment,
  type MomentCalibration,
} from "@ginga/contracts";
import {
  addSimulatedPass,
  applyManualPlayerCorrection,
  assertCalibrationMatchesScope,
  createSimulationFromMoment,
  invalidateCalibrationOnCameraChange,
  isWithinPitchBounds,
  measureDistanceMeters,
  moveSimulatedActor,
  preserveEstimatedProvenance,
  representMissingPlayerFailClosed,
  resolvePlayerSpatialObservation,
  resolveVisionEditorCapabilities,
} from "@ginga/domain";

const IDENTITY_H = [
  [0.05, 0, 0],
  [0, 0.05, 0],
  [0, 0, 1],
];

function createValidCalibration(overrides?: Partial<MomentCalibration>): MomentCalibration {
  return {
    scope: {
      clip_id: "clip_01",
      camera_shot_id: "shot_main_01",
      moment_id: "mom_01",
      frame_index: 210,
      timestamp_ms: 7000,
    },
    status: "valid",
    homography_img_to_pitch: IDENTITY_H,
    reprojection_error_m: 0.21,
    scale_validated: true,
    geometry_validated: true,
    correspondences: [
      { landmark_id: "left_top_corner", image_px: { x: 588, y: 286 }, pitch_m: { x: 0, y: 0 }, confirmed_by_user: true },
      { landmark_id: "left_penalty_top_corner", image_px: { x: 1072, y: 386 }, pitch_m: { x: 16.5, y: 13.84 }, confirmed_by_user: true },
      { landmark_id: "left_penalty_bottom_corner", image_px: { x: 752, y: 777 }, pitch_m: { x: 16.5, y: 54.16 }, confirmed_by_user: true },
      { landmark_id: "left_penalty_arc_top", image_px: { x: 805, y: 467 }, pitch_m: { x: 16.5, y: 26.69 }, confirmed_by_user: true },
    ],
    invalidated_reason: null,
    ...overrides,
  };
}

function createSampleMoment(): AnalyzedMoment {
  const cal = createValidCalibration();
  return AnalyzedMomentSchema.parse({
    schema_version: "1.1.0",
    moment_id: "mom_01",
    clip_id: "clip_01",
    camera_shot_id: "shot_main_01",
    frame_index: 210,
    timestamp_ms: 7000,
    pitch: { length_m: 105, width_m: 68, origin: "top_left" },
    calibration: cal,
    players: [
      {
        track_id: "trk_001",
        role: "player",
        team_id: "team_a",
        team_confidence: 0.94,
        team_source: "auto",
        detection_confidence: 0.89,
        bbox_px: { x1: 400, y1: 300, x2: 450, y2: 420 },
        foot_point_px: { x: 425, y: 420 },
        position_pitch_m: { x: 24.5, y: 31.0 },
        position_source: "observed",
        availability_reason: null,
      },
      {
        track_id: "trk_002",
        role: "player",
        team_id: "team_b",
        team_confidence: 0.91,
        team_source: "auto",
        detection_confidence: 0.86,
        bbox_px: { x1: 600, y1: 310, x2: 650, y2: 430 },
        foot_point_px: { x: 625, y: 430 },
        position_pitch_m: { x: 34.5, y: 31.0 },
        position_source: "observed",
        availability_reason: null,
      },
    ],
    missing_observations: [
      {
        track_id: "trk_099",
        last_seen_frame: 195,
        frames_missing: 15,
        reason: "out_of_frame_or_occluded",
      },
    ],
    correction_history: [],
  });
}

describe("Políticas de Integridade do GINGA Vision (10 Regras Obrigatórias)", () => {
  it("Regra 1: jogadores fora do enquadramento não podem receber posições observadas inventadas", () => {
    const cal = createValidCalibration();
    const res = resolvePlayerSpatialObservation({
      inFrame: false,
      projectedPointM: { x: 42, y: 20 },
      calibration: cal,
      targetScope: cal.scope,
    });
    expect(res.position_source).toBe("unavailable");
    expect(res.position_pitch_m).toBeNull();
    expect(res.availability_reason).toBe("player_out_of_frame");
  });

  it("Regra 2: ausência de informação nunca é convertida automaticamente em posição válida", () => {
    const missingRep = representMissingPlayerFailClosed({
      track_id: "trk_099",
      last_seen_frame: 195,
      frames_missing: 15,
      reason: "out_of_frame_or_occluded",
    });
    expect(missingRep.position_source).toBe("unavailable");
    expect(missingRep.position_pitch_m).toBeNull();
    expect(() =>
      PlayerObservationSchema.parse({
        ...missingRep,
        position_pitch_m: { x: 10, y: 10 },
      })
    ).toThrow();
  });

  it("Regra 3: uma troca de câmera invalida imediatamente a calibração incompatível", () => {
    const cal = createValidCalibration();
    const invalidated = invalidateCalibrationOnCameraChange(cal, "shot_replay_02");
    expect(invalidated.status).toBe("unavailable");
    expect(invalidated.homography_img_to_pitch).toBeNull();
    expect(invalidated.scale_validated).toBe(false);
    expect(invalidated.geometry_validated).toBe(false);
    expect(invalidated.invalidated_reason).toContain("camera_cut_detected");
  });

  it("Regra 4: calibração pertence estritamente ao clipe, plano e momento correspondentes", () => {
    const cal = createValidCalibration();
    expect(assertCalibrationMatchesScope(cal, cal.scope).compatible).toBe(true);
    expect(
      assertCalibrationMatchesScope(cal, { ...cal.scope, clip_id: "clip_02" }).compatible
    ).toBe(false);
    expect(
      assertCalibrationMatchesScope(cal, { ...cal.scope, camera_shot_id: "shot_other" }).compatible
    ).toBe(false);
    expect(
      assertCalibrationMatchesScope(cal, { ...cal.scope, moment_id: "mom_99" }).compatible
    ).toBe(false);

    const res = resolvePlayerSpatialObservation({
      inFrame: true,
      projectedPointM: { x: 30, y: 30 },
      calibration: cal,
      targetScope: { ...cal.scope, moment_id: "mom_99" },
    });
    expect(res.position_source).toBe("unavailable");
    expect(res.position_pitch_m).toBeNull();
  });

  it("Regra 5: medições em metros exigem geometria e escala validadas", () => {
    const moment = createSampleMoment();
    const validMeasure = measureDistanceMeters({
      from: moment.players[0]!,
      to: moment.players[1]!,
      calibration: moment.calibration,
      targetScope: moment.calibration.scope,
    });
    expect(validMeasure.status).toBe("valid");
    expect(validMeasure.distance_m).toBe(10);

    const unscaledCal = createValidCalibration({
      status: "degraded",
      scale_validated: false,
    });
    const blockedMeasure = measureDistanceMeters({
      from: moment.players[0]!,
      to: moment.players[1]!,
      calibration: unscaledCal,
      targetScope: unscaledCal.scope,
    });
    expect(blockedMeasure.status).toBe("unavailable");
    expect(blockedMeasure.distance_m).toBeNull();
  });

  it("Regra 6: posições estimadas permanecem explicitamente identificadas", () => {
    const degradedCal = createValidCalibration({
      status: "degraded",
      invalidated_reason: "long_unanchored_propagation",
    });
    const projected = resolvePlayerSpatialObservation({
      inFrame: true,
      projectedPointM: { x: 40.25, y: 22.5 },
      calibration: degradedCal,
      targetScope: degradedCal.scope,
    });
    expect(projected.position_source).toBe("estimated");
    expect(projected.position_pitch_m).toEqual({ x: 40.25, y: 22.5 });

    const preserved = preserveEstimatedProvenance({
      track_id: "trk_005",
      role: "player",
      team_id: "team_a",
      team_confidence: 0.85,
      team_source: "auto",
      position_pitch_m: projected.position_pitch_m,
      position_source: projected.position_source,
      availability_reason: projected.availability_reason,
    });
    expect(preserved.position_source).toBe("estimated");
  });

  it("Regra 7: cenários simulados possuem estado independente e nunca alteram o momento original", () => {
    const moment = createSampleMoment();
    const originalSnapshot = structuredClone(moment);

    const sim = createSimulationFromMoment({
      moment,
      scenarioId: "sim_01",
      title: "Infiltração no entrelinhas",
      hypothesisNote: "Hipótese de movimentação do meia para abrir linha de passe.",
    });
    const validatedSim = SimulationScenarioSchema.parse(sim);
    expect(validatedSim.is_simulation).toBe(true);
    expect(validatedSim.mutates_original_data).toBe(false);

    const moved = moveSimulatedActor({
      scenario: validatedSim,
      actorId: "sim_trk_001",
      targetPitchM: { x: 48.0, y: 26.0 },
    });
    const withPass = addSimulatedPass(moved, {
      pass_id: "pass_01",
      from_actor_id: "sim_trk_001",
      to_pitch_m: { x: 64.0, y: 20.0 },
      style: "through_ball",
    });

    expect(withPass.actors[0]?.simulated_pitch_m).toEqual({ x: 48.0, y: 26.0 });
    expect(withPass.actors[0]?.origin_pitch_m).toEqual({ x: 24.5, y: 31.0 });
    expect(withPass.passes).toHaveLength(1);
    // Momento original permanece rigorosamente intocado
    expect(moment).toEqual(originalSnapshot);
  });

  it("Regra 8: correções manuais preservam a procedência e o histórico original", () => {
    const moment = createSampleMoment();
    const corrected = applyManualPlayerCorrection({
      moment,
      trackId: "trk_001",
      newPositionPitchM: { x: 25.2, y: 30.4 },
      newTeamId: "team_b",
      reason: "Ajuste após revisão visual do pé de apoio.",
      correctionId: "corr_001",
    });

    expect(corrected.players[0]?.position_source).toBe("manually_corrected");
    expect(corrected.players[0]?.team_source).toBe("manual_override");
    expect(corrected.correction_history).toHaveLength(1);
    expect(corrected.correction_history[0]?.previous_source).toBe("observed");
    expect(corrected.correction_history[0]?.previous_position_pitch_m).toEqual({
      x: 24.5,
      y: 31.0,
    });
    expect(corrected.correction_history[0]?.previous_team_id).toBe("team_a");
    // Original imutável
    expect(moment.players[0]?.position_source).toBe("observed");
    expect(moment.correction_history).toHaveLength(0);
  });

  it("Regra 9: falhas do motor computacional não inutilizam o editor manual", () => {
    const offlineCaps = resolveVisionEditorCapabilities("offline");
    expect(offlineCaps.aiAssistedToolsAvailable.autoPlayerDetection).toBe(false);
    expect(offlineCaps.manualToolsAvailable.videoPlaybackAndFrameStep).toBe(true);
    expect(offlineCaps.manualToolsAvailable.manualAnnotationsAndDrawings).toBe(true);
    expect(offlineCaps.manualToolsAvailable.manualSimulationScenario).toBe(true);
    expect(offlineCaps.degradedBannerMessage).toBeTruthy();

    const errorCaps = resolveVisionEditorCapabilities("error");
    expect(errorCaps.manualToolsAvailable.arrowsAndPassLines).toBe(true);
    expect(errorCaps.manualToolsAvailable.compactnessPolygons).toBe(true);
  });

  it("Regra 10: fail-closed para coordenadas incertas, fora do campo e compatibilidade com contrato v1.0.0", () => {
    const cal = createValidCalibration();
    const outOfBounds = resolvePlayerSpatialObservation({
      inFrame: true,
      projectedPointM: { x: 140.0, y: -12.0 },
      calibration: cal,
      targetScope: cal.scope,
    });
    expect(outOfBounds.position_source).toBe("unavailable");
    expect(outOfBounds.position_pitch_m).toBeNull();

    const nonFinite = resolvePlayerSpatialObservation({
      inFrame: true,
      projectedPointM: { x: Number.NaN, y: 20 },
      calibration: cal,
      targetScope: cal.scope,
    });
    expect(nonFinite.position_source).toBe("unavailable");
    expect(nonFinite.position_pitch_m).toBeNull();

    // Contrato v1.0.0 preservado e compatível
    expect(() =>
      FrameCalibrationStateSchema.parse({
        status: "unavailable",
        method: "none",
        homography_img_to_pitch: IDENTITY_H,
      })
    ).toThrow();

    const v1Valid = GingaVisionArtifactV1Schema.safeParse({
      schema_version: "1.0.0",
      generated_at_utc: "2026-12-19T20:00:00Z",
      video: {
        clip_id: "clip01",
        source_filename: "clip01.mp4",
        width: 1920,
        height: 1080,
        fps: 30,
        frame_count: 1,
        duration_s: 0.033,
      },
      models: {
        detector_name: "RF-DETR",
        detector_variant: "rf-detr-small",
        detector_backend: "torch:mps",
        detector_license: "Apache-2.0",
        tracker_name: "trackers.ByteTrackTracker",
        tracker_version: "2.7.1",
        team_classifier_version: "uniform-cielab-kmeans-v1.0",
        calibration_method: "manual-anchor+clahe-masked-lk-ransac-homography-v1.1",
      },
      teams: [],
      calibration_segments: [],
      frames: [],
    });
    expect(v1Valid.success).toBe(true);
  });

  it("Borda (Regras 5, 6 e 8): correção apenas de equipe preserva procedência 'estimated' e mantém medição métrica bloqueada", () => {
    const moment = createSampleMoment();
    const withEstimated: AnalyzedMoment = {
      ...moment,
      players: [
        {
          ...moment.players[0]!,
          position_source: "estimated",
        },
        moment.players[1]!,
      ],
    };

    const teamOnlyEdit = applyManualPlayerCorrection({
      moment: withEstimated,
      trackId: "trk_001",
      newTeamId: "team_b",
      reason: "Ajuste apenas da equipe do jogador.",
      correctionId: "corr_team_only",
    });

    expect(teamOnlyEdit.players[0]?.team_id).toBe("team_b");
    expect(teamOnlyEdit.players[0]?.team_source).toBe("manual_override");
    expect(teamOnlyEdit.players[0]?.position_source).toBe("estimated");

    const metric = measureDistanceMeters({
      from: teamOnlyEdit.players[0]!,
      to: teamOnlyEdit.players[1]!,
      calibration: teamOnlyEdit.calibration,
      targetScope: teamOnlyEdit.calibration.scope,
    });
    expect(metric.status).toBe("unavailable");
    expect(metric.distance_m).toBeNull();
  });

  it("Borda (Regra 10): homografia nula, BallObservation inconsistente, origem 'center' e waypoints fora do campo falham de forma segura", () => {
    const calWithoutH = createValidCalibration({
      status: "valid",
      homography_img_to_pitch: null,
    });
    expect(() => MomentCalibrationSchema.parse(calWithoutH)).toThrow();

    const spatial = resolvePlayerSpatialObservation({
      inFrame: true,
      projectedPointM: { x: 20, y: 20 },
      calibration: calWithoutH,
      targetScope: calWithoutH.scope,
    });
    expect(spatial.position_source).toBe("unavailable");
    expect(spatial.position_pitch_m).toBeNull();

    expect(() =>
      BallObservationSchema.parse({
        position_source: "unavailable",
        position_pitch_m: { x: 10, y: 10 },
      })
    ).toThrow();

    expect(
      isWithinPitchBounds(
        { x: -50, y: -32 },
        { length_m: 105, width_m: 68, origin: "center" }
      )
    ).toBe(true);
    expect(
      isWithinPitchBounds(
        { x: 60, y: 0 },
        { length_m: 105, width_m: 68, origin: "center" }
      )
    ).toBe(false);

    const sim = createSimulationFromMoment({
      moment: createSampleMoment(),
      scenarioId: "sim_bounds",
      title: "Validação de trajetória",
    });
    expect(() =>
      moveSimulatedActor({
        scenario: sim,
        actorId: "sim_trk_001",
        targetPitchM: { x: 40, y: 30 },
        waypoints: [
          { x: 30, y: 30 },
          { x: 160, y: 90 },
        ],
      })
    ).toThrow();
  });
});
