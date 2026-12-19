"""Baixa pesos oficiais Apache-2.0 de YOLOX ONNX para data/models/ (não versionados)."""

from __future__ import annotations

import argparse
import urllib.request
from pathlib import Path

YOLOX_URLS = {
    "yolox_s": "https://github.com/Megvii-BaseDetection/YOLOX/releases/download/0.1.1rc0/yolox_s.onnx",
    "yolox_m": "https://github.com/Megvii-BaseDetection/YOLOX/releases/download/0.1.1rc0/yolox_m.onnx",
}


def download_file(url: str, dest: Path) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    if dest.exists() and dest.stat().st_size > 0:
        print(f"[skip] {dest} já existe ({dest.stat().st_size / (1024 * 1024):.1f} MiB)")
        return
    print(f"[download] {url} -> {dest}")
    urllib.request.urlretrieve(url, dest)
    print(f"[ok] {dest} ({dest.stat().st_size / (1024 * 1024):.1f} MiB)")


def main() -> None:
    parser = argparse.ArgumentParser(description="Download de pesos oficiais Apache-2.0 para a Fase 0.")
    parser.add_argument("--models-dir", type=Path, default=Path("data/models"))
    parser.add_argument("--only", choices=list(YOLOX_URLS.keys()), nargs="*", default=list(YOLOX_URLS.keys()))
    args = parser.parse_args()

    for name in args.only:
        download_file(YOLOX_URLS[name], args.models_dir / f"{name}.onnx")


if __name__ == "__main__":
    main()
