"""Etapa 0.2 — Comparativo real de detecção: RF-DETR (Nano/Small) vs YOLOX (S/M ONNX)."""

from __future__ import annotations

import argparse
import json
import subprocess
import sys
import time
from pathlib import Path
from typing import Any

import cv2
import numpy as np
import psutil

from ginga_vision.detection import (
    CLASS_BALL,
    CLASS_PERSON,
    BaseDetector,
    RFDETRDetector,
    YOLOXOnnxDetector,
    estimate_pitch_mask,
    filter_detections_to_pitch,
)


def draw_detections(
    frame_bgr: np.ndarray,
    xyxy: np.ndarray,
    conf: np.ndarray,
    cid: np.ndarray,
    title: str,
    stats_line: str,
) -> np.ndarray:
    canvas = frame_bgr.copy()
    for box, score, c in zip(xyxy, conf, cid):
        x1, y1, x2, y2 = [int(round(v)) for v in box]
        if c == CLASS_PERSON:
            color = (246, 130, 59)  # Telemetry Blue (#3B82F6 em BGR)
            label = f"P {score:.2f}"
        else:
            color = (60, 220, 255)  # Amarelo para bola
            label = f"B {score:.2f}"
        cv2.rectangle(canvas, (x1, y1), (x2, y2), color, 2)
        cv2.putText(
            canvas,
            label,
            (x1, max(18, y1 - 6)),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.48,
            color,
            1,
            cv2.LINE_AA,
        )

    # Barra superior discreta com telemetria real
    cv2.rectangle(canvas, (0, 0), (canvas.shape[1], 44), (20, 14, 11), -1)
    cv2.putText(canvas, title, (16, 28), cv2.FONT_HERSHEY_SIMPLEX, 0.72, (240, 232, 226), 2, cv2.LINE_AA)
    cv2.putText(
        canvas,
        stats_line,
        (canvas.shape[1] - 680, 28),
        cv2.FONT_HERSHEY_SIMPLEX,
        0.58,
        (184, 163, 148),
        1,
        cv2.LINE_AA,
    )
    return canvas


def transcode_to_h264(raw_mp4: Path, final_mp4: Path) -> None:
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
            "21",
            "-pix_fmt",
            "yuv420p",
            "-movflags",
            "+faststart",
            str(final_mp4),
        ],
        check=True,
    )
    raw_mp4.unlink(missing_ok=True)


def evaluate_detector(
    detector: BaseDetector,
    video_path: Path,
    out_dir: Path,
    conf_threshold: float,
    max_frames: int | None = None,
    sample_frame_indices: tuple[int, ...] = (0, 150, 250),
    save_video: bool = True,
) -> dict[str, Any]:
    out_dir.mkdir(parents=True, exist_ok=True)
    cap = cv2.VideoCapture(str(video_path))
    if not cap.isOpened():
        raise RuntimeError(f"Não foi possível abrir o vídeo: {video_path}")

    width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    fps = float(cap.get(cv2.CAP_PROP_FPS)) or 30.0

    slug = f"{detector.variant}_{detector.backend.replace(':', '_')}"
    raw_out = out_dir / f"{slug}_raw.mp4"
    final_out = out_dir / f"{slug}_annotated.mp4"
    writer = (
        cv2.VideoWriter(str(raw_out), cv2.VideoWriter_fourcc(*"mp4v"), fps, (width, height))
        if save_video
        else None
    )

    proc = psutil.Process()
    rss_peak_bytes = proc.memory_info().rss

    latencies_ms: list[float] = []
    raw_person_counts: list[int] = []
    pitch_person_counts: list[int] = []
    removed_outside_counts: list[int] = []
    person_confs: list[float] = []
    ball_detected_frames = 0
    per_frame_records: list[dict[str, Any]] = []

    t_start = time.perf_counter()
    frame_idx = 0

    # Warmup de 1 frame para não distorcer métricas de inferência (ex.: compilação MPS/ORT)
    ok_w, warm_frame = cap.read()
    if ok_w:
        _ = detector.detect(warm_frame, conf_threshold=conf_threshold)
        cap.set(cv2.CAP_PROP_POS_FRAMES, 0)

    while True:
        ok, frame = cap.read()
        if not ok:
            break
        if max_frames is not None and frame_idx >= max_frames:
            break

        raw_det = detector.detect(frame, conf_threshold=conf_threshold)
        pitch_mask = estimate_pitch_mask(frame)
        filtered_det, removed = filter_detections_to_pitch(raw_det, frame, pitch_mask=pitch_mask)

        raw_p = int(np.sum(raw_det.class_id == CLASS_PERSON))
        filt_p = int(np.sum(filtered_det.class_id == CLASS_PERSON))
        filt_b = int(np.sum(filtered_det.class_id == CLASS_BALL))
        if filt_b > 0:
            ball_detected_frames += 1

        p_confs = filtered_det.confidence[filtered_det.class_id == CLASS_PERSON].tolist()
        person_confs.extend(p_confs)
        latencies_ms.append(raw_det.inference_ms)
        raw_person_counts.append(raw_p)
        pitch_person_counts.append(filt_p)
        removed_outside_counts.append(removed)

        rss_now = proc.memory_info().rss
        if rss_now > rss_peak_bytes:
            rss_peak_bytes = rss_now

        per_frame_records.append(
            {
                "frame": frame_idx,
                "inference_ms": round(raw_det.inference_ms, 2),
                "raw_persons": raw_p,
                "pitch_persons": filt_p,
                "removed_outside_pitch": removed,
                "ball_count": filt_b,
            }
        )

        if writer is not None or frame_idx in sample_frame_indices:
            title = f"GINGA Vision 0.2 | {detector.name} ({detector.variant}) [{detector.backend}]"
            stats_line = (
                f"Frame {frame_idx:03d} | Jogadores campo: {filt_p} (fora: {removed}) | "
                f"Infer: {raw_det.inference_ms:.1f} ms"
            )
            annotated = draw_detections(
                frame,
                filtered_det.xyxy,
                filtered_det.confidence,
                filtered_det.class_id,
                title=title,
                stats_line=stats_line,
            )
            if writer is not None:
                writer.write(annotated)
            if frame_idx in sample_frame_indices:
                cv2.imwrite(str(out_dir / f"{slug}_frame_{frame_idx:03d}.jpg"), annotated, [cv2.IMWRITE_JPEG_QUALITY, 88])

        frame_idx += 1

    total_wall_s = time.perf_counter() - t_start
    cap.release()
    if writer is not None:
        writer.release()
        transcode_to_h264(raw_out, final_out)

    lat_arr = np.array(latencies_ms, dtype=np.float64)
    conf_arr = np.array(person_confs, dtype=np.float64) if person_confs else np.array([0.0])

    summary = {
        "detector": detector.name,
        "variant": detector.variant,
        "backend": detector.backend,
        "license": detector.license_name,
        "conf_threshold": conf_threshold,
        "frames_processed": frame_idx,
        "total_wall_s": round(total_wall_s, 3),
        "effective_fps": round(frame_idx / total_wall_s, 2) if total_wall_s > 0 else 0.0,
        "inference_ms_mean": round(float(np.mean(lat_arr)), 2),
        "inference_ms_median": round(float(np.median(lat_arr)), 2),
        "inference_ms_p95": round(float(np.percentile(lat_arr, 95)), 2),
        "raw_persons_mean": round(float(np.mean(raw_person_counts)), 2),
        "pitch_persons_mean": round(float(np.mean(pitch_person_counts)), 2),
        "pitch_persons_min": int(np.min(pitch_person_counts)),
        "pitch_persons_max": int(np.max(pitch_person_counts)),
        "removed_outside_pitch_mean": round(float(np.mean(removed_outside_counts)), 2),
        "person_conf_mean": round(float(np.mean(conf_arr)), 4),
        "person_conf_median": round(float(np.median(conf_arr)), 4),
        "person_conf_p10": round(float(np.percentile(conf_arr, 10)), 4),
        "ball_frame_coverage_pct": round(100.0 * ball_detected_frames / max(1, frame_idx), 2),
        "peak_rss_mib": round(rss_peak_bytes / (1024 * 1024), 1),
        "annotated_video": str(final_out) if save_video else None,
    }
    (out_dir / f"{slug}_metrics.json").write_text(
        json.dumps({"summary": summary, "frames": per_frame_records}, indent=2, ensure_ascii=False),
        encoding="utf-8",
    )
    return summary


def main() -> None:
    parser = argparse.ArgumentParser(description="Comparativo real RF-DETR vs YOLOX ONNX (Etapa 0.2).")
    parser.add_argument("--video", type=Path, default=Path("data/processed/clip01_cru_pal_play1.mp4"))
    parser.add_argument("--models-dir", type=Path, default=Path("data/models"))
    parser.add_argument("--out-dir", type=Path, default=Path("data/outputs/detection"))
    parser.add_argument("--conf", type=float, default=0.35)
    parser.add_argument("--max-frames", type=int, default=None)
    parser.add_argument(
        "--models",
        nargs="+",
        default=["yolox_s", "yolox_m", "rfdetr_nano", "rfdetr_small"],
        choices=["yolox_s", "yolox_m", "rfdetr_nano", "rfdetr_small"],
    )
    parser.add_argument("--no-video", action="store_true")
    args = parser.parse_args()

    results: list[dict[str, Any]] = []
    for model_key in args.models:
        print(f"\n=== Executando {model_key} em {args.video} ===", flush=True)
        if model_key == "yolox_s":
            det: BaseDetector = YOLOXOnnxDetector(args.models_dir / "yolox_s.onnx", variant="yolox_s", provider="cpu")
        elif model_key == "yolox_m":
            det = YOLOXOnnxDetector(args.models_dir / "yolox_m.onnx", variant="yolox_m", provider="cpu")
        elif model_key == "rfdetr_nano":
            det = RFDETRDetector(variant="nano", weights_dir=args.models_dir, device="auto")
        elif model_key == "rfdetr_small":
            det = RFDETRDetector(variant="small", weights_dir=args.models_dir, device="auto")
        else:
            continue

        summary = evaluate_detector(
            det,
            video_path=args.video,
            out_dir=args.out_dir,
            conf_threshold=args.conf,
            max_frames=args.max_frames,
            save_video=not args.no_video,
        )
        results.append(summary)
        print(json.dumps(summary, indent=2, ensure_ascii=False), flush=True)

    report_path = args.out_dir / "comparison_summary.json"
    report_path.write_text(json.dumps(results, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"\nResumo salvo em: {report_path}")


if __name__ == "__main__":
    main()
