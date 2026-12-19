"""Orquestrador do pipeline completo da Fase 0 do GINGA Vision (Etapas 0.2 -> 0.5)."""

from __future__ import annotations

import json
import subprocess
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import cv2
import numpy as np
import psutil
import trackers

from ginga_vision.calibration import (
    DynamicFieldCalibrator,
    KeyframeAnchor,
    project_points,
    summarize_calibration_segments,
)
from ginga_vision.contracts import (
    SCHEMA_VERSION,
    BallObservation,
    BBoxPx,
    FrameCalibrationState,
    FrameObservation,
    GingaVisionArtifact,
    ManualCorrectionRecord,
    MissingObservation,
    ModelVersions,
    PitchSpec,
    PlayerObservation,
    Point2D,
    PositionSource,
    TeamId,
    VideoMetadata,
)
from ginga_vision.detection import (
    CLASS_BALL,
    CLASS_PERSON,
    BaseDetector,
    estimate_pitch_mask,
    filter_detections_to_pitch,
)
from ginga_vision.tracking import (
    ByteTrackPlayerTracker,
    RawTrackedEntity,
    TrackDiagnostics,
    UniformTeamClassifier,
)


@dataclass
class PipelineRunStats:
    clip_id: str
    frames_processed: int
    total_wall_s: float
    effective_fps: float
    detector_ms_mean: float
    peak_rss_mib: float
    track_diagnostics: TrackDiagnostics
    calibration_valid_frames: int
    calibration_degraded_frames: int
    calibration_unavailable_frames: int
    total_player_observations: int
    observed_positions: int
    estimated_positions: int
    unavailable_positions: int


def _hex_to_bgr(hex_color: str) -> tuple[int, int, int]:
    h = hex_color.lstrip("#")
    if len(h) != 6:
        return (246, 130, 59)
    r = int(h[0:2], 16)
    g = int(h[2:4], 16)
    b = int(h[4:6], 16)
    return (b, g, r)


def _draw_minimap_overlay(
    canvas: np.ndarray,
    frame_obs: FrameObservation,
    team_colors_bgr: dict[str, tuple[int, int, int]],
) -> None:
    """Desenha um minimapa tático 2D discreto no canto inferior direito do vídeo anotado."""
    map_w, map_h = 315, 204  # escala 3 px por metro (105x68)
    margin = 20
    x0 = canvas.shape[1] - map_w - margin
    y0 = canvas.shape[0] - map_h - margin

    overlay = canvas.copy()
    cv2.rectangle(overlay, (x0 - 8, y0 - 28), (x0 + map_w + 8, y0 + map_h + 8), (20, 14, 11), -1)
    cv2.addWeighted(overlay, 0.78, canvas, 0.22, 0, canvas)

    # Linhas do campo FIFA
    lc = (139, 116, 100)  # #64748B em BGR
    cv2.rectangle(canvas, (x0, y0), (x0 + map_w, y0 + map_h), lc, 1)
    cv2.line(canvas, (x0 + map_w // 2, y0), (x0 + map_w // 2, y0 + map_h), lc, 1)
    cv2.circle(canvas, (x0 + map_w // 2, y0 + map_h // 2), int(round(9.15 * 3)), lc, 1)
    # Grandes áreas
    pa_w, pa_h = int(round(16.5 * 3)), int(round(40.32 * 3))
    pa_y = y0 + (map_h - pa_h) // 2
    cv2.rectangle(canvas, (x0, pa_y), (x0 + pa_w, pa_y + pa_h), lc, 1)
    cv2.rectangle(canvas, (x0 + map_w - pa_w, pa_y), (x0 + map_w, pa_y + pa_h), lc, 1)

    st = frame_obs.calibration.status
    st_color = (129, 185, 16) if st == "valid" else (11, 158, 245) if st == "degraded" else (68, 68, 239)
    cv2.putText(
        canvas,
        f"PROJEÇÃO 2D | CAL: {st.upper()}",
        (x0, y0 - 10),
        cv2.FONT_HERSHEY_SIMPLEX,
        0.48,
        st_color,
        1,
        cv2.LINE_AA,
    )

    if st == "unavailable":
        cv2.putText(
            canvas,
            "CALIBRAÇÃO INDISPONÍVEL",
            (x0 + 48, y0 + map_h // 2 + 4),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.52,
            (68, 68, 239),
            1,
            cv2.LINE_AA,
        )
        return

    for p in frame_obs.players:
        if p.position_pitch_m is None:
            continue
        px = int(round(x0 + np.clip(p.position_pitch_m.x, 0.0, 105.0) * 3.0))
        py = int(round(y0 + np.clip(p.position_pitch_m.y, 0.0, 68.0) * 3.0))
        color = team_colors_bgr.get(p.team_id, (184, 163, 148))
        cv2.circle(canvas, (px, py), 5, color, -1, cv2.LINE_AA)
        cv2.circle(canvas, (px, py), 5, (240, 232, 226), 1, cv2.LINE_AA)


def _transcode_h264(raw_mp4: Path, final_mp4: Path) -> None:
    ffmpeg_bin = "/opt/homebrew/bin/ffmpeg" if Path("/opt/homebrew/bin/ffmpeg").exists() else "ffmpeg"
    subprocess.run(
        [
            ffmpeg_bin,
            "-y",
            "-v",
            "error",
            "-i",
            str(raw_mp4),
            "-c:v",
            "libx264",
            "-preset",
            "fast",
            "-crf",
            "20",
            "-pix_fmt",
            "yuv420p",
            "-movflags",
            "+faststart",
            str(final_mp4),
        ],
        check=True,
    )
    raw_mp4.unlink(missing_ok=True)


def run_vision_pipeline(
    video_path: Path,
    clip_id: str,
    detector: BaseDetector,
    anchors: list[KeyframeAnchor],
    output_json_path: Path,
    output_video_path: Path | None = None,
    conf_threshold: float = 0.35,
    use_all_anchors: bool = True,
    manual_team_overrides: dict[str, TeamId] | None = None,
    manual_position_overrides: list[dict[str, Any]] | None = None,
    preprocessing_notes: str = "",
) -> tuple[GingaVisionArtifact, PipelineRunStats]:
    """Executa detecção + rastreamento + classificação de equipes + calibração espacial em streaming."""
    cap = cv2.VideoCapture(str(video_path))
    if not cap.isOpened():
        raise RuntimeError(f"Não foi possível abrir o vídeo: {video_path}")

    width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    fps = float(cap.get(cv2.CAP_PROP_FPS)) or 30.0

    tracker = ByteTrackPlayerTracker(frame_rate=int(round(fps)))
    calibrator = DynamicFieldCalibrator(anchors=anchors, use_all_anchors=use_all_anchors)

    proc = psutil.Process()
    rss_peak_bytes = proc.memory_info().rss

    all_entities: list[list[RawTrackedEntity]] = []
    all_missing: list[list[MissingObservation]] = []
    all_calibrations: list[FrameCalibrationState] = []
    all_balls: list[list[tuple[np.ndarray, float]]] = []
    latencies_ms: list[float] = []

    t_start = time.perf_counter()
    frame_idx = 0

    # Warmup de 1 frame
    ok_w, warm = cap.read()
    if ok_w:
        _ = detector.detect(warm, conf_threshold=conf_threshold)
        cap.set(cv2.CAP_PROP_POS_FRAMES, 0)

    while True:
        ok, frame = cap.read()
        if not ok:
            break
        timestamp_ms = (frame_idx / fps) * 1000.0

        raw_det = detector.detect(frame, conf_threshold=conf_threshold)
        latencies_ms.append(raw_det.inference_ms)
        pitch_mask = estimate_pitch_mask(frame)
        filt_det, _ = filter_detections_to_pitch(raw_det, frame, pitch_mask=pitch_mask)

        entities, missing = tracker.update(frame_idx, timestamp_ms, frame, filt_det)
        person_boxes = filt_det.xyxy[filt_det.class_id == CLASS_PERSON]
        cal_state = calibrator.step(
            frame_index=frame_idx,
            frame_bgr=frame,
            person_boxes_xyxy=person_boxes,
            pitch_mask=pitch_mask,
        )

        # Candidatas de bola no frame (filtragem espacial para descartar bolas reservas fora das linhas ocorre após calibração)
        ball_mask = filt_det.class_id == CLASS_BALL
        if np.any(ball_mask):
            b_boxes = filt_det.xyxy[ball_mask]
            b_confs = filt_det.confidence[ball_mask]
            candidates = [(b_boxes[i], float(b_confs[i])) for i in range(len(b_confs))]
            candidates.sort(key=lambda item: item[1], reverse=True)
            all_balls.append(candidates)
        else:
            all_balls.append([])

        all_entities.append(entities)
        all_missing.append(missing)
        all_calibrations.append(cal_state)

        rss_now = proc.memory_info().rss
        if rss_now > rss_peak_bytes:
            rss_peak_bytes = rss_now

        frame_idx += 1

    cap.release()

    # Passo 2: classificação de equipes agregada por track_id (mais estável e determinística)
    classifier = UniformTeamClassifier()
    team_assignments, team_defs, correction_records = classifier.fit_and_assign(
        all_entities,
        manual_overrides=manual_team_overrides,
    )

    # Indexar eventuais overrides manuais de posição por (frame_index, track_id)
    pos_override_map: dict[tuple[int, str], tuple[float, float]] = {}
    for ov in manual_position_overrides or []:
        f_idx = int(ov["frame_index"])
        tid = str(ov["track_id"])
        px, py = float(ov["pitch_x_m"]), float(ov["pitch_y_m"])
        pos_override_map[(f_idx, tid)] = (px, py)
        correction_records.append(
            ManualCorrectionRecord(
                target_type="position",
                track_id=tid,
                frame_index=f_idx,
                applied_value={"x": px, "y": py},
                note=str(ov.get("note", "Correção manual de posição espacial.")),
            )
        )

    # Passo 3: montar frames do contrato versionado com projeção espacial rigorosa
    frames_contract: list[FrameObservation] = []
    cal_valid_n = 0
    cal_degraded_n = 0
    cal_unavail_n = 0
    obs_pos_n = 0
    est_pos_n = 0
    unavail_pos_n = 0
    total_player_obs = 0

    for f_idx in range(frame_idx):
        timestamp_ms = round((f_idx / fps) * 1000.0, 2)
        cal = all_calibrations[f_idx]
        if cal.status == "valid":
            cal_valid_n += 1
        elif cal.status == "degraded":
            cal_degraded_n += 1
        else:
            cal_unavail_n += 1

        H = np.asarray(cal.homography_img_to_pitch, dtype=np.float64) if cal.homography_img_to_pitch else None

        players_out: list[PlayerObservation] = []
        for ent in all_entities[f_idx]:
            total_player_obs += 1
            assign = team_assignments[ent.track_id]
            x1, y1, x2, y2 = ent.bbox_xyxy
            fx, fy = ent.foot_xy

            pos_pitch: Point2D | None = None
            pos_source: PositionSource = "unavailable"
            avail_reason: str | None = None

            if (f_idx, ent.track_id) in pos_override_map:
                ox, oy = pos_override_map[(f_idx, ent.track_id)]
                pos_pitch = Point2D(x=round(ox, 3), y=round(oy, 3))
                pos_source = "manually_corrected"
                obs_pos_n += 1
            elif H is None or cal.status == "unavailable":
                pos_pitch = None
                pos_source = "unavailable"
                avail_reason = cal.failure_reason or "calibration_unavailable"
                unavail_pos_n += 1
            else:
                proj = project_points(H, np.array([[fx, fy]], dtype=np.float64))[0]
                mx, my = float(proj[0]), float(proj[1])
                if not np.isfinite(mx) or not np.isfinite(my) or not (-2.0 <= mx <= 107.0 and -2.0 <= my <= 70.0):
                    pos_pitch = None
                    pos_source = "unavailable"
                    avail_reason = f"projected_outside_pitch_bounds({mx:.1f},{my:.1f})"
                    unavail_pos_n += 1
                else:
                    pos_pitch = Point2D(x=round(mx, 3), y=round(my, 3))
                    if cal.status == "valid":
                        pos_source = "observed"
                        obs_pos_n += 1
                    else:
                        pos_source = "estimated"
                        avail_reason = cal.failure_reason or "degraded_calibration"
                        est_pos_n += 1

            players_out.append(
                PlayerObservation(
                    track_id=ent.track_id,
                    role=assign.role,
                    team_id=assign.team_id,
                    team_confidence=assign.confidence,
                    team_source=assign.source,
                    detection_confidence=round(ent.detection_confidence, 4),
                    bbox_px=BBoxPx(x1=round(x1, 1), y1=round(y1, 1), x2=round(x2, 1), y2=round(y2, 1)),
                    foot_point_px=Point2D(x=round(fx, 1), y=round(fy, 1)),
                    position_pitch_m=pos_pitch,
                    position_source=pos_source,
                    availability_reason=avail_reason,
                )
            )

        # Bola: priorizar candidata localizada dentro das linhas do campo (evita bolas reservas na lateral)
        ball_obs: BallObservation | None = None
        ball_candidates = all_balls[f_idx]
        if ball_candidates:
            chosen_ball: BallObservation | None = None
            for b_box, b_conf in ball_candidates:
                bx1, by1, bx2, by2 = [float(v) for v in b_box]
                bcx, bcy = (bx1 + bx2) * 0.5, by2
                if H is not None and cal.status != "unavailable":
                    bp = project_points(H, np.array([[bcx, bcy]], dtype=np.float64))[0]
                    if np.isfinite(bp[0]) and np.isfinite(bp[1]) and 0.0 <= bp[0] <= 105.0 and 0.0 <= bp[1] <= 68.0:
                        chosen_ball = BallObservation(
                            detection_confidence=round(b_conf, 4),
                            bbox_px=BBoxPx(x1=round(bx1, 1), y1=round(by1, 1), x2=round(bx2, 1), y2=round(by2, 1)),
                            position_pitch_m=Point2D(x=round(float(bp[0]), 3), y=round(float(bp[1]), 3)),
                            position_source="observed" if cal.status == "valid" else "estimated",
                            availability_reason=None if cal.status == "valid" else "degraded_calibration",
                        )
                        break
            if chosen_ball is None and (H is None or cal.status == "unavailable"):
                b_box, b_conf = ball_candidates[0]
                bx1, by1, bx2, by2 = [float(v) for v in b_box]
                chosen_ball = BallObservation(
                    detection_confidence=round(b_conf, 4),
                    bbox_px=BBoxPx(x1=round(bx1, 1), y1=round(by1, 1), x2=round(bx2, 1), y2=round(by2, 1)),
                    position_pitch_m=None,
                    position_source="unavailable",
                    availability_reason="calibration_unavailable",
                )
            ball_obs = chosen_ball

        frames_contract.append(
            FrameObservation(
                frame_index=f_idx,
                timestamp_ms=timestamp_ms,
                calibration=cal,
                players=players_out,
                missing_observations=all_missing[f_idx],
                ball=ball_obs,
            )
        )

    artifact = GingaVisionArtifact(
        schema_version=SCHEMA_VERSION,
        video=VideoMetadata(
            clip_id=clip_id,
            source_filename=video_path.name,
            width=width,
            height=height,
            fps=round(fps, 3),
            frame_count=frame_idx,
            duration_s=round(frame_idx / fps, 3),
            is_constant_frame_rate=True,
            preprocessing_notes=preprocessing_notes,
        ),
        pitch=PitchSpec(),
        models=ModelVersions(
            detector_name=detector.name,
            detector_variant=detector.variant,
            detector_backend=detector.backend,
            detector_license=detector.license_name,
            tracker_name="trackers.ByteTrackTracker",
            tracker_version=getattr(trackers, "__version__", "2.7.1"),
            team_classifier_version=UniformTeamClassifier.VERSION,
            calibration_method=calibrator.METHOD_NAME,
        ),
        teams=team_defs,
        calibration_segments=summarize_calibration_segments(all_calibrations),
        manual_corrections=correction_records,
        frames=frames_contract,
    )
    artifact.save_json(output_json_path)

    # Passo 4 (opcional): gerar vídeo anotado completo com IDs, equipes e minimapa tático 2D
    if output_video_path is not None:
        output_video_path.parent.mkdir(parents=True, exist_ok=True)
        raw_mp4 = output_video_path.with_suffix(".raw.mp4")
        cap2 = cv2.VideoCapture(str(video_path))
        writer = cv2.VideoWriter(str(raw_mp4), cv2.VideoWriter_fourcc(*"mp4v"), fps, (width, height))
        team_colors_bgr = {t.team_id: _hex_to_bgr(t.display_color_hex) for t in team_defs}

        for f_obs in frames_contract:
            ok, frame = cap2.read()
            if not ok:
                break
            canvas = frame.copy()
            for p in f_obs.players:
                if p.bbox_px is None:
                    continue
                color = team_colors_bgr.get(p.team_id, (184, 163, 148))
                x1, y1, x2, y2 = int(p.bbox_px.x1), int(p.bbox_px.y1), int(p.bbox_px.x2), int(p.bbox_px.y2)
                cv2.rectangle(canvas, (x1, y1), (x2, y2), color, 2)
                short_id = p.track_id.replace("trk_", "#")
                pos_txt = (
                    f" ({p.position_pitch_m.x:.1f},{p.position_pitch_m.y:.1f}m)"
                    if p.position_pitch_m is not None
                    else " (N/D)"
                )
                cv2.putText(
                    canvas,
                    f"{short_id} {p.team_id[:2].upper()}{pos_txt}",
                    (x1, max(18, y1 - 6)),
                    cv2.FONT_HERSHEY_SIMPLEX,
                    0.46,
                    color,
                    1,
                    cv2.LINE_AA,
                )

            cv2.rectangle(canvas, (0, 0), (width, 42), (20, 14, 11), -1)
            cv2.putText(
                canvas,
                f"GINGA Vision PoC | {clip_id} | {detector.variant} + ByteTrack | F:{f_obs.frame_index:03d} ({f_obs.timestamp_ms/1000:.2f}s)",
                (16, 27),
                cv2.FONT_HERSHEY_SIMPLEX,
                0.62,
                (240, 232, 226),
                1,
                cv2.LINE_AA,
            )
            _draw_minimap_overlay(canvas, f_obs, team_colors_bgr)
            writer.write(canvas)

        cap2.release()
        writer.release()
        _transcode_h264(raw_mp4, output_video_path)

    total_wall_s = time.perf_counter() - t_start
    rss_final = proc.memory_info().rss
    if rss_final > rss_peak_bytes:
        rss_peak_bytes = rss_final

    stats = PipelineRunStats(
        clip_id=clip_id,
        frames_processed=frame_idx,
        total_wall_s=round(total_wall_s, 3),
        effective_fps=round(frame_idx / total_wall_s, 2) if total_wall_s > 0 else 0.0,
        detector_ms_mean=round(float(np.mean(latencies_ms)), 2) if latencies_ms else 0.0,
        peak_rss_mib=round(rss_peak_bytes / (1024 * 1024), 1),
        track_diagnostics=tracker.diagnostics(),
        calibration_valid_frames=cal_valid_n,
        calibration_degraded_frames=cal_degraded_n,
        calibration_unavailable_frames=cal_unavail_n,
        total_player_observations=total_player_obs,
        observed_positions=obs_pos_n,
        estimated_positions=est_pos_n,
        unavailable_positions=unavail_pos_n,
    )
    return artifact, stats
