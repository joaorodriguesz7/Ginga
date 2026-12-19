"""Executa o pipeline completo da Fase 0 (detecção + ByteTrack + equipes + calibração + contrato v1.0.0)."""

from __future__ import annotations

import argparse
import json
from dataclasses import asdict
from pathlib import Path

from ginga_vision.calibration import load_calibration_anchors
from ginga_vision.contracts import GingaVisionArtifact
from ginga_vision.detection import BaseDetector, RFDETRDetector, YOLOXOnnxDetector
from ginga_vision.pipeline import run_vision_pipeline


def main() -> None:
    parser = argparse.ArgumentParser(description="Executa pipeline ponta a ponta do GINGA Vision (Fase 0).")
    parser.add_argument("--video", type=Path, required=True)
    parser.add_argument("--clip-id", type=str, required=True)
    parser.add_argument("--calibration", type=Path, required=True)
    parser.add_argument("--out-json", type=Path, required=True)
    parser.add_argument("--out-video", type=Path, default=None)
    parser.add_argument("--out-stats", type=Path, default=None)
    parser.add_argument("--models-dir", type=Path, default=Path("data/models"))
    parser.add_argument(
        "--detector",
        choices=["rfdetr_small", "rfdetr_nano", "yolox_s", "yolox_m"],
        default="rfdetr_small",
    )
    parser.add_argument("--conf", type=float, default=0.35)
    parser.add_argument(
        "--single-anchor-only",
        action="store_true",
        help="Usa apenas a primeira âncora manual para medir deriva pura da propagação dinâmica.",
    )
    parser.add_argument("--manual-overrides", type=Path, default=None)
    parser.add_argument("--preprocessing-notes", type=str, default="")
    args = parser.parse_args()

    if args.detector == "rfdetr_small":
        det: BaseDetector = RFDETRDetector(variant="small", weights_dir=args.models_dir, device="auto")
    elif args.detector == "rfdetr_nano":
        det = RFDETRDetector(variant="nano", weights_dir=args.models_dir, device="auto")
    elif args.detector == "yolox_s":
        det = YOLOXOnnxDetector(args.models_dir / "yolox_s.onnx", variant="yolox_s", provider="cpu")
    else:
        det = YOLOXOnnxDetector(args.models_dir / "yolox_m.onnx", variant="yolox_m", provider="cpu")

    anchors = load_calibration_anchors(args.calibration)
    team_overrides = None
    pos_overrides = None
    if args.manual_overrides and args.manual_overrides.exists():
        ov_data = json.loads(args.manual_overrides.read_text(encoding="utf-8"))
        team_overrides = ov_data.get("team_overrides")
        pos_overrides = ov_data.get("position_overrides")

    artifact, stats = run_vision_pipeline(
        video_path=args.video,
        clip_id=args.clip_id,
        detector=det,
        anchors=anchors,
        output_json_path=args.out_json,
        output_video_path=args.out_video,
        conf_threshold=args.conf,
        use_all_anchors=not args.single_anchor_only,
        manual_team_overrides=team_overrides,
        manual_position_overrides=pos_overrides,
        preprocessing_notes=args.preprocessing_notes,
    )

    stats_dict = asdict(stats)
    if args.out_stats is not None:
        args.out_stats.parent.mkdir(parents=True, exist_ok=True)
        args.out_stats.write_text(json.dumps(stats_dict, indent=2, ensure_ascii=False), encoding="utf-8")

    # Exportar também JSON Schema versionado para referência do contrato
    schema_out = Path("docs/fase-0/schema-v1.0.0.json")
    GingaVisionArtifact.export_json_schema(schema_out)

    print(json.dumps(stats_dict, indent=2, ensure_ascii=False))
    print(f"Contrato salvo em: {args.out_json} (frames={len(artifact.frames)})")


if __name__ == "__main__":
    main()
