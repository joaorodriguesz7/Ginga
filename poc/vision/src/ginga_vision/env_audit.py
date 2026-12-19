"""Etapa 0.1 — Auditoria reproduzível do ambiente de hardware e software."""

from __future__ import annotations

import json
import os
import platform
import shutil
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any


def _run_cmd(cmd: list[str]) -> str | None:
    try:
        out = subprocess.check_output(cmd, stderr=subprocess.STDOUT, text=True, timeout=5)
        return out.strip()
    except Exception:
        return None


def collect_environment_audit(workspace: Path | None = None) -> dict[str, Any]:
    workspace = workspace or Path.cwd()
    disk = shutil.disk_usage(workspace)

    ram_bytes: int | None = None
    try:
        import psutil  # type: ignore

        ram_bytes = int(psutil.virtual_memory().total)
    except Exception:
        pass

    cpu_brand = platform.processor() or _run_cmd(["sysctl", "-n", "machdep.cpu.brand_string"]) or "unknown"
    if platform.system() == "Darwin":
        sysctl_brand = _run_cmd(["sysctl", "-n", "machdep.cpu.brand_string"])
        if sysctl_brand:
            cpu_brand = sysctl_brand

    torch_info: dict[str, Any] = {"installed": False}
    try:
        import torch

        torch_info = {
            "installed": True,
            "version": torch.__version__,
            "cuda_available": bool(torch.cuda.is_available()),
            "mps_available": bool(getattr(torch.backends, "mps", None) and torch.backends.mps.is_available()),
        }
    except Exception as exc:
        torch_info["error"] = str(exc)

    ort_info: dict[str, Any] = {"installed": False}
    try:
        import onnxruntime as ort

        ort_info = {
            "installed": True,
            "version": ort.__version__,
            "providers": list(ort.get_available_providers()),
        }
    except Exception as exc:
        ort_info["error"] = str(exc)

    cv2_version = None
    try:
        import cv2

        cv2_version = cv2.__version__
    except Exception:
        pass

    sv_version = None
    try:
        import supervision as sv

        sv_version = sv.__version__
    except Exception:
        pass

    rfdetr_version = None
    try:
        import importlib.metadata

        rfdetr_version = importlib.metadata.version("rfdetr")
    except Exception:
        pass

    ffmpeg_path = shutil.which("ffmpeg") or ("/opt/homebrew/bin/ffmpeg" if Path("/opt/homebrew/bin/ffmpeg").exists() else None)
    ffmpeg_ver = _run_cmd([ffmpeg_path, "-version"]).splitlines()[0] if ffmpeg_path and _run_cmd([ffmpeg_path, "-version"]) else None
    node_ver = _run_cmd(["node", "--version"])

    recommended_backend = "cpu"
    if torch_info.get("cuda_available"):
        recommended_backend = "cuda"
    elif torch_info.get("mps_available"):
        recommended_backend = "mps"

    strategy = {
        "detector_backends": ["torch:" + recommended_backend, "onnxruntime:CPUExecutionProvider"],
        "streaming_frame_processing": True,
        "target_resolution": "1920x1080",
        "ram_budget_warning": (ram_bytes is not None and ram_bytes <= 9 * 1024**3),
        "notes": (
            "Hardware com 8 GiB de RAM unificada (Apple M1). "
            "Executar modelos em estágios desacoplados, processar vídeo em streaming quadro a quadro "
            "e priorizar variantes leves/médias (RF-DETR Nano/Small e YOLOX-S/M ONNX)."
            if (ram_bytes is not None and ram_bytes <= 9 * 1024**3)
            else "Memória suficiente para execução local padrão."
        ),
    }

    return {
        "audited_at_utc": datetime.now(timezone.utc).isoformat(),
        "os": {
            "system": platform.system(),
            "release": platform.release(),
            "version": platform.version(),
            "mac_ver": platform.mac_ver()[0] if platform.system() == "Darwin" else None,
            "machine": platform.machine(),
        },
        "hardware": {
            "cpu_brand": cpu_brand,
            "logical_cores": os.cpu_count(),
            "ram_total_bytes": ram_bytes,
            "ram_total_gib": round(ram_bytes / (1024**3), 2) if ram_bytes else None,
            "disk_free_gib": round(disk.free / (1024**3), 2),
        },
        "runtimes": {
            "python_version": sys.version.split()[0],
            "python_executable": sys.executable,
            "node_version": node_ver,
            "ffmpeg": ffmpeg_ver,
        },
        "ml_backends": {
            "torch": torch_info,
            "onnxruntime": ort_info,
            "opencv": cv2_version,
            "supervision": sv_version,
            "rfdetr": rfdetr_version,
        },
        "recommended_strategy": strategy,
    }


def main() -> None:
    report = collect_environment_audit()
    print(json.dumps(report, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
