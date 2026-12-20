"""Servidor HTTP local restrito do GINGA Vision Engine (`127.0.0.1`).

Endpoints:
- `GET  /v1/health`             -> EngineCapabilitiesReport (v1.2.0)
- `POST /v1/jobs/detect-moment` -> Job assíncrono de detecção pontual 2D em quadro único
- `POST /v1/jobs/track-segment` -> Job assíncrono de rastreamento ByteTrack por trecho delimitado
- `GET  /v1/jobs/{job_id}`      -> Status/progresso e resultado do job
- `POST /v1/jobs/{job_id}/cancel` -> Cancelamento imediato do job

Segurança:
- Loopback estrito `127.0.0.1` (nunca `0.0.0.0`).
- Verificação de `Host`, allowlist exata de `Origin` (nunca `*`), e token efêmero
  em `X-Ginga-Session-Token`.
- Sem leitura de caminhos arbitrários; mídia recebida em streaming limitado e
  removida em `finally`.
- Sem logs de conteúdo de mídia, caminhos pessoais ou segredos.
"""

from __future__ import annotations

import argparse
import json
import os
import signal
import sys
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any
from urllib.parse import parse_qs, urlparse

import cv2
import numpy as np

from ginga_vision_engine import __version__
from ginga_vision_engine.contracts import (
    EngineCapabilities,
    EngineCapabilitiesReport,
    FrameTimingPrecision,
)
from ginga_vision_engine.detector import BasePlayerDetector, LazyRFDETRSmallDetector
from ginga_vision_engine.jobs import JobBusyError, LocalJobManager
from ginga_vision_engine.security import (
    DEFAULT_HOST,
    DEFAULT_PORT,
    EphemeralWorkDir,
    SecurityConfig,
    detect_image_magic,
    detect_video_magic,
    is_valid_loopback_host_header,
    parse_allowed_origins_env,
    sanitize_identifier,
    validate_origin_header,
    verify_session_token,
)
from ginga_vision_engine.tracker import process_single_moment, process_video_segment

CHUNK_SIZE = 64 * 1024  # 64 KiB por leitura incremental


class VisionEngineHTTPServer(ThreadingHTTPServer):
    allow_reuse_address = True
    daemon_threads = True

    def __init__(
        self,
        server_address: tuple[str, int],
        security_config: SecurityConfig,
        detector: BasePlayerDetector,
        job_manager: LocalJobManager | None = None,
        moment_timeout_s: float = 45.0,
        segment_timeout_s: float = 120.0,
    ) -> None:
        if server_address[0] != "127.0.0.1":
            raise ValueError("Bind permitido exclusivamente em 127.0.0.1.")
        self.security_config = security_config
        self.detector = detector
        self.job_manager = job_manager or LocalJobManager()
        self.moment_timeout_s = moment_timeout_s
        self.segment_timeout_s = segment_timeout_s
        super().__init__(server_address, _VisionRequestHandler)

    def build_health_report(self) -> EngineCapabilitiesReport:
        avail, degraded_reason = self.detector.is_available()
        device = self.detector.get_device()
        busy = self.job_manager.is_busy()

        if not avail:
            status = "degraded"
        else:
            status = "available"

        return EngineCapabilitiesReport(
            status=status,
            engine_version=__version__,
            device=device,
            weights_present=avail,
            weights_label=self.detector.weights_label,
            detector_name=self.detector.detector_name,
            tracker_name="ByteTrack + CIELAB",
            max_clip_bytes=self.security_config.max_clip_bytes,
            max_segment_duration_s=self.security_config.max_segment_duration_s,
            capabilities=EngineCapabilities(
                detect_moment=avail and not busy,
                track_segment=avail and not busy,
                team_classification=avail,
            ),
            degraded_reason=(
                degraded_reason
                if not avail
                else ("Motor ocupado processando um job local." if busy else None)
            ),
        )


class _VisionRequestHandler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    server: VisionEngineHTTPServer  # type: ignore[assignment]

    def log_message(self, format: str, *args: Any) -> None:
        # Não registra URLs com parâmetros, nomes de arquivos, tokens ou mídia.
        return

    def _send_json(
        self,
        status: int,
        payload: dict[str, Any],
        cors_origin: str | None = None,
    ) -> None:
        self.close_connection = True
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Connection", "close")
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        if cors_origin is not None:
            self.send_header("Access-Control-Allow-Origin", cors_origin)
            self.send_header("Vary", "Origin")
            self.send_header(
                "Access-Control-Allow-Headers",
                "Content-Type, X-Ginga-Session-Token",
            )
            self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.end_headers()
        self.wfile.write(body)

    def _check_host_and_origin(self) -> tuple[bool, str | None]:
        cfg = self.server.security_config
        actual_port = self.server.server_address[1]
        if not is_valid_loopback_host_header(self.headers.get("Host"), actual_port):
            self._send_json(
                HTTPStatus.FORBIDDEN,
                {"error": "Cabeçalho Host rejeitado: acesso restrito a 127.0.0.1."},
            )
            return False, None

        origin_ok, cors_origin = validate_origin_header(
            self.headers.get("Origin"), cfg.allowed_origins
        )
        if not origin_ok:
            self._send_json(
                HTTPStatus.FORBIDDEN,
                {
                    "error": "Origem não autorizada pela allowlist local do GINGA Vision Engine."
                },
            )
            return False, None

        return True, cors_origin

    def _check_auth(self, cors_origin: str | None) -> bool:
        token = self.headers.get("X-Ginga-Session-Token")
        if not verify_session_token(token, self.server.security_config.session_token):
            self._send_json(
                HTTPStatus.UNAUTHORIZED,
                {
                    "error": "Token de sessão local ausente ou inválido (X-Ginga-Session-Token)."
                },
                cors_origin=cors_origin,
            )
            return False
        return True

    def _parse_content_length(self, max_bytes: int) -> tuple[int | None, str | None, int]:
        raw_len = self.headers.get("Content-Length")
        if raw_len is None:
            return None, "Cabeçalho Content-Length obrigatório.", HTTPStatus.LENGTH_REQUIRED
        try:
            length = int(raw_len)
        except ValueError:
            return None, "Content-Length inválido.", HTTPStatus.BAD_REQUEST
        if length <= 0:
            return None, "Corpo da requisição vazio.", HTTPStatus.BAD_REQUEST
        if length > max_bytes:
            return (
                None,
                f"Arquivo excede o limite local permitido ({max_bytes // (1024 * 1024)} MiB).",
                HTTPStatus.REQUEST_ENTITY_TOO_LARGE,
            )
        return length, None, HTTPStatus.OK

    def do_OPTIONS(self) -> None:
        ok, cors_origin = self._check_host_and_origin()
        if not ok:
            return
        self.close_connection = True
        self.send_response(HTTPStatus.NO_CONTENT)
        self.send_header("Connection", "close")
        self.send_header("Content-Length", "0")
        if cors_origin is not None:
            self.send_header("Access-Control-Allow-Origin", cors_origin)
            self.send_header("Vary", "Origin")
            self.send_header(
                "Access-Control-Allow-Headers",
                "Content-Type, X-Ginga-Session-Token",
            )
            self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
            self.send_header("Access-Control-Max-Age", "300")
        self.end_headers()

    def do_GET(self) -> None:
        ok, cors_origin = self._check_host_and_origin()
        if not ok:
            return
        if not self._check_auth(cors_origin):
            return

        parsed = urlparse(self.path)
        path = parsed.path.rstrip("/")

        if path == "/v1/health":
            report = self.server.build_health_report()
            self._send_json(
                HTTPStatus.OK, report.model_dump(mode="json"), cors_origin=cors_origin
            )
            return

        if path.startswith("/v1/jobs/"):
            job_id = path.split("/")[-1]
            status = self.server.job_manager.get_status(job_id)
            if status is None:
                self._send_json(
                    HTTPStatus.NOT_FOUND,
                    {"error": "Job não encontrado."},
                    cors_origin=cors_origin,
                )
                return
            self._send_json(
                HTTPStatus.OK, status.model_dump(mode="json"), cors_origin=cors_origin
            )
            return

        self._send_json(
            HTTPStatus.NOT_FOUND,
            {"error": "Rota não encontrada no GINGA Vision Engine."},
            cors_origin=cors_origin,
        )

    def do_POST(self) -> None:
        ok, cors_origin = self._check_host_and_origin()
        if not ok:
            return
        if not self._check_auth(cors_origin):
            return

        parsed = urlparse(self.path)
        path = parsed.path.rstrip("/")
        qs = parse_qs(parsed.query)

        if path == "/v1/jobs/detect-moment":
            self._handle_detect_moment(qs, cors_origin)
            return

        if path == "/v1/jobs/track-segment":
            self._handle_track_segment(qs, cors_origin)
            return

        if path.startswith("/v1/jobs/") and path.endswith("/cancel"):
            parts = path.split("/")
            if len(parts) == 5 and parts[1] == "v1" and parts[2] == "jobs":
                job_id = parts[3]
                status = self.server.job_manager.cancel(job_id)
                if status is None:
                    self._send_json(
                        HTTPStatus.NOT_FOUND,
                        {"error": "Job não encontrado para cancelamento."},
                        cors_origin=cors_origin,
                    )
                    return
                self._send_json(
                    HTTPStatus.OK,
                    status.model_dump(mode="json"),
                    cors_origin=cors_origin,
                )
                return

        self._send_json(
            HTTPStatus.NOT_FOUND,
            {"error": "Rota POST não encontrada."},
            cors_origin=cors_origin,
        )

    def _handle_detect_moment(
        self, qs: dict[str, list[str]], cors_origin: str | None
    ) -> None:
        avail, reason = self.server.detector.is_available()
        if not avail:
            self._send_json(
                HTTPStatus.SERVICE_UNAVAILABLE,
                {"error": reason or "Detector local indisponível (pesos ausentes)."},
                cors_origin=cors_origin,
            )
            return

        length, err, err_code = self._parse_content_length(
            self.server.security_config.max_image_bytes
        )
        if err is not None or length is None:
            self._send_json(err_code, {"error": err}, cors_origin=cors_origin)
            return

        chunks: list[bytes] = []
        remaining = length
        while remaining > 0:
            part = self.rfile.read(min(CHUNK_SIZE, remaining))
            if not part:
                break
            chunks.append(part)
            remaining -= len(part)
        raw_bytes = b"".join(chunks)

        if detect_image_magic(raw_bytes) is None:
            self._send_json(
                HTTPStatus.UNSUPPORTED_MEDIA_TYPE,
                {"error": "Quadro inválido: envie JPEG, PNG ou WebP válido."},
                cors_origin=cors_origin,
            )
            return

        arr = np.frombuffer(raw_bytes, dtype=np.uint8)
        frame_bgr = cv2.imdecode(arr, cv2.IMREAD_COLOR)
        if frame_bgr is None or frame_bgr.size == 0:
            self._send_json(
                HTTPStatus.BAD_REQUEST,
                {"error": "Não foi possível decodificar a imagem do momento."},
                cors_origin=cors_origin,
            )
            return

        clip_id = sanitize_identifier(qs.get("clip_id", [None])[0], "clip_local")
        camera_shot_id = sanitize_identifier(
            qs.get("camera_shot_id", [None])[0], "shot_01"
        )
        moment_id = sanitize_identifier(qs.get("moment_id", [None])[0], "mom_local")

        try:
            timestamp_ms = max(0.0, float(qs.get("timestamp_ms", ["0"])[0]))
        except ValueError:
            timestamp_ms = 0.0

        raw_fidx = qs.get("frame_index", [None])[0]
        frame_index: int | None = None
        if raw_fidx is not None and raw_fidx.strip() != "":
            try:
                parsed_idx = int(raw_fidx)
                if parsed_idx >= 0:
                    frame_index = parsed_idx
            except ValueError:
                frame_index = None

        raw_prec = qs.get("timing_precision", ["approximate"])[0]
        timing_precision: FrameTimingPrecision = (
            raw_prec
            if raw_prec in ("exact_rvfc", "mp4_index", "approximate")
            else "approximate"
        )

        detector = self.server.detector

        try:
            status = self.server.job_manager.submit(
                kind="detect_moment",
                timeout_s=self.server.moment_timeout_s,
                worker=lambda job_id, cancel_event, on_progress: self._run_detect_moment(
                    job_id=job_id,
                    clip_id=clip_id,
                    camera_shot_id=camera_shot_id,
                    moment_id=moment_id,
                    timestamp_ms=timestamp_ms,
                    frame_index=frame_index,
                    timing_precision=timing_precision,
                    frame_bgr=frame_bgr,
                    detector=detector,
                    cancel_event=cancel_event,
                    on_progress=on_progress,
                ),
            )
        except JobBusyError as exc:
            self._send_json(
                HTTPStatus.CONFLICT, {"error": str(exc)}, cors_origin=cors_origin
            )
            return

        self._send_json(
            HTTPStatus.ACCEPTED, status.model_dump(mode="json"), cors_origin=cors_origin
        )

    @staticmethod
    def _run_detect_moment(
        *,
        job_id: str,
        clip_id: str,
        camera_shot_id: str,
        moment_id: str,
        timestamp_ms: float,
        frame_index: int | None,
        timing_precision: FrameTimingPrecision,
        frame_bgr: np.ndarray,
        detector: BasePlayerDetector,
        cancel_event: Any,
        on_progress: Any,
    ) -> Any:
        if cancel_event.is_set():
            raise InterruptedError("Cancelado antes da inferência.")
        on_progress(25.0, "Executando detecção RF-DETR Small no momento...")
        res = process_single_moment(
            job_id=job_id,
            clip_id=clip_id,
            camera_shot_id=camera_shot_id,
            moment_id=moment_id,
            timestamp_ms=timestamp_ms,
            frame_index=frame_index,
            timing_precision=timing_precision,
            frame_bgr=frame_bgr,
            detector=detector,
        )
        if cancel_event.is_set():
            raise InterruptedError("Cancelado após inferência.")
        on_progress(95.0, "Finalizando sugestões de equipe CIELAB...")
        return res

    def _handle_track_segment(
        self, qs: dict[str, list[str]], cors_origin: str | None
    ) -> None:
        avail, reason = self.server.detector.is_available()
        if not avail:
            self._send_json(
                HTTPStatus.SERVICE_UNAVAILABLE,
                {"error": reason or "Detector local indisponível (pesos ausentes)."},
                cors_origin=cors_origin,
            )
            return

        length, err, err_code = self._parse_content_length(
            self.server.security_config.max_clip_bytes
        )
        if err is not None or length is None:
            self._send_json(err_code, {"error": err}, cors_origin=cors_origin)
            return

        try:
            start_ms = max(0.0, float(qs.get("start_ms", ["0"])[0]))
            end_ms = float(qs.get("end_ms", ["5000"])[0])
            sample_fps = float(qs.get("sample_fps", ["4"])[0])
        except ValueError:
            self._send_json(
                HTTPStatus.BAD_REQUEST,
                {"error": "Parâmetros start_ms, end_ms ou sample_fps inválidos."},
                cors_origin=cors_origin,
            )
            return

        max_seg_s = self.server.security_config.max_segment_duration_s
        if end_ms <= start_ms or ((end_ms - start_ms) / 1000.0) > max_seg_s:
            self._send_json(
                HTTPStatus.BAD_REQUEST,
                {
                    "error": f"Trecho deve ter duração entre 0,1s e {max_seg_s:.0f}s."
                },
                cors_origin=cors_origin,
            )
            return

        clip_id = sanitize_identifier(qs.get("clip_id", [None])[0], "clip_local")
        camera_shot_id = sanitize_identifier(
            qs.get("camera_shot_id", [None])[0], "shot_01"
        )

        work_dir = EphemeralWorkDir(prefix="ginga_seg_")
        video_file = work_dir.file_path("segment.mp4")

        try:
            first_bytes = bytearray()
            bytes_written = 0
            remaining = length
            with open(video_file, "wb") as fh:
                while remaining > 0:
                    chunk = self.rfile.read(min(CHUNK_SIZE, remaining))
                    if not chunk:
                        break
                    if len(first_bytes) < 16:
                        first_bytes.extend(chunk[: 16 - len(first_bytes)])
                    bytes_written += len(chunk)
                    if bytes_written > self.server.security_config.max_clip_bytes:
                        raise OverflowError("Limite de bytes do clipe excedido.")
                    fh.write(chunk)
                    remaining -= len(chunk)

            if detect_video_magic(bytes(first_bytes)) is None:
                work_dir.cleanup()
                self._send_json(
                    HTTPStatus.UNSUPPORTED_MEDIA_TYPE,
                    {"error": "Arquivo de vídeo inválido: envie MP4, MOV ou WebM válido."},
                    cors_origin=cors_origin,
                )
                return
        except OverflowError as exc:
            work_dir.cleanup()
            self._send_json(
                HTTPStatus.REQUEST_ENTITY_TOO_LARGE,
                {"error": str(exc)},
                cors_origin=cors_origin,
            )
            return
        except Exception:
            work_dir.cleanup()
            self._send_json(
                HTTPStatus.BAD_REQUEST,
                {"error": "Falha ao receber o vídeo local."},
                cors_origin=cors_origin,
            )
            return

        detector = self.server.detector
        try:
            status = self.server.job_manager.submit(
                kind="track_segment",
                work_dir=work_dir,
                timeout_s=self.server.segment_timeout_s,
                worker=lambda job_id, cancel_event, on_progress: process_video_segment(
                    job_id=job_id,
                    clip_id=clip_id,
                    video_path=video_file,
                    initial_camera_shot_id=camera_shot_id,
                    start_ms=start_ms,
                    end_ms=end_ms,
                    sample_fps=sample_fps,
                    detector=detector,
                    cancel_event=cancel_event,
                    on_progress=on_progress,
                    max_segment_duration_s=max_seg_s,
                ),
            )
        except JobBusyError as exc:
            self._send_json(
                HTTPStatus.CONFLICT, {"error": str(exc)}, cors_origin=cors_origin
            )
            return

        self._send_json(
            HTTPStatus.ACCEPTED, status.model_dump(mode="json"), cors_origin=cors_origin
        )


def create_server(
    *,
    port: int = DEFAULT_PORT,
    session_token: str | None = None,
    allowed_origins: frozenset[str] | None = None,
    weights_path: Path | None = None,
    detector: BasePlayerDetector | None = None,
    max_image_bytes: int | None = None,
    max_clip_bytes: int | None = None,
    max_segment_duration_s: float | None = None,
    moment_timeout_s: float = 45.0,
    segment_timeout_s: float = 120.0,
) -> VisionEngineHTTPServer:
    cfg_kwargs: dict[str, Any] = {
        "host": DEFAULT_HOST,
        "port": port,
        "allowed_origins": (
            allowed_origins
            if allowed_origins is not None
            else parse_allowed_origins_env(os.environ.get("GINGA_VISION_ALLOWED_ORIGINS"))
        ),
    }
    if session_token is not None:
        cfg_kwargs["session_token"] = session_token
    if max_image_bytes is not None:
        cfg_kwargs["max_image_bytes"] = max_image_bytes
    if max_clip_bytes is not None:
        cfg_kwargs["max_clip_bytes"] = max_clip_bytes
    if max_segment_duration_s is not None:
        cfg_kwargs["max_segment_duration_s"] = max_segment_duration_s

    sec_cfg = SecurityConfig(**cfg_kwargs)
    det = detector if detector is not None else LazyRFDETRSmallDetector(weights_path=weights_path)
    return VisionEngineHTTPServer(
        (DEFAULT_HOST, port),
        security_config=sec_cfg,
        detector=det,
        moment_timeout_s=moment_timeout_s,
        segment_timeout_s=segment_timeout_s,
    )


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="GINGA Vision Engine — Servidor local opcional (127.0.0.1)"
    )
    parser.add_argument(
        "--port",
        type=int,
        default=int(os.environ.get("GINGA_VISION_PORT", str(DEFAULT_PORT))),
        help=f"Porta loopback local (padrão: {DEFAULT_PORT})",
    )
    parser.add_argument(
        "--weights",
        type=str,
        default=os.environ.get("GINGA_VISION_WEIGHTS_PATH"),
        help="Caminho local dos pesos rf-detr-small.pth (opcional; padrão data/models/rf-detr-small.pth)",
    )
    args = parser.parse_args(argv)

    env_token = os.environ.get("GINGA_VISION_SESSION_TOKEN")
    server = create_server(
        port=args.port,
        session_token=env_token if env_token else None,
        weights_path=Path(args.weights) if args.weights else None,
    )

    health = server.build_health_report()
    actual_port = server.server_address[1]

    print("=" * 64)
    print("GINGA Vision Engine — Motor Local Opcional (Modo 01 · Vídeo)")
    print(f"Endereço loopback : http://127.0.0.1:{actual_port}")
    print(f"Token da sessão   : {server.security_config.session_token}")
    print(f"Dispositivo       : {health.device}")
    print(f"Status inicial    : {health.status} (pesos locais: {'OK' if health.weights_present else 'AUSENTES'})")
    if health.degraded_reason:
        print(f"Aviso             : {health.degraded_reason}")
    print("Cole o Token da sessão na aba 'Assistência IA' do GINGA Vision para conectar.")
    print("Pressione Ctrl+C para encerrar com segurança.")
    print("=" * 64)
    sys.stdout.flush()

    def _handle_sig(_signum: int, _frame: Any) -> None:
        server.job_manager.shutdown_cleanup()
        raise KeyboardInterrupt

    signal.signal(signal.SIGINT, _handle_sig)
    signal.signal(signal.SIGTERM, _handle_sig)

    try:
        server.serve_forever(poll_interval=0.25)
    except KeyboardInterrupt:
        pass
    finally:
        server.job_manager.shutdown_cleanup()
        server.server_close()

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
