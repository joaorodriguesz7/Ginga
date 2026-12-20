"""Suíte de testes do motor local GINGA Vision Engine (Fase 5 — Bloco B).

Cobre:
- Segurança loopback: bind 127.0.0.1, Host check (anti-DNS-rebinding), allowlist
  exata de Origin (sem '*'), token efêmero (X-Ginga-Session-Token), rejeição de
  mídia inválida/oversized e remoção garantida de arquivos temporários.
- Modo degradado quando pesos locais estão ausentes (sem anunciar capacidades ausentes).
- Contrato 2D estrito: `position_pitch_m=None`, `position_source="unavailable"`,
  `track_id=None` no momento pontual e no quadro zero.
- Rastreamento por trecho: confirmação de tracks, `missing_observations` em
  oclusão/ausência e reinício completo de rastros em corte de câmera.
- Concorrência limitada a 1 job ativo e cancelamento cooperativo.
- Teste real opcional com RF-DETR Small + clipes locais (quando presentes em `data/`).
"""

from __future__ import annotations

import http.client
import json
import os
import threading
import time
from pathlib import Path
from typing import Literal

import cv2
import numpy as np
import pytest

from ginga_vision_engine.detector import BasePlayerDetector, CLASS_PERSON, DetectionBatch, LazyRFDETRSmallDetector
from ginga_vision_engine.security import EphemeralWorkDir, SecurityConfig
from ginga_vision_engine.server import create_server
from ginga_vision_engine.tracker import process_single_moment, process_video_segment

REPO_ROOT = Path(__file__).resolve().parents[3]
REAL_WEIGHTS = REPO_ROOT / "data" / "models" / "rf-detr-small.pth"
REAL_CLIP_01 = REPO_ROOT / "data" / "processed" / "clip01_cru_pal_play1.mp4"
REAL_CLIP_03 = REPO_ROOT / "data" / "processed" / "clip03_cru_pal_with_cut.mp4"


def _make_pitch_frame(
    width: int = 640,
    height: int = 360,
    players: list[tuple[int, int, tuple[int, int, int]]] | None = None,
    bg_bgr: tuple[int, int, int] = (48, 128, 52),
) -> np.ndarray:
    """Cria quadro sintético com gramado verde e jogadores com camisas coloridas."""
    frame = np.full((height, width, 3), bg_bgr, dtype=np.uint8)
    # Linhas brancas sutis de gramado
    cv2.line(frame, (width // 2, 20), (width // 2, height - 20), (235, 235, 235), 2)
    if players:
        for cx, cy, shirt_bgr in players:
            # Corpo/camisa visível (44x90 px)
            cv2.rectangle(frame, (cx - 18, cy - 82), (cx + 18, cy - 30), shirt_bgr, -1)
            # Calção/pernas
            cv2.rectangle(frame, (cx - 14, cy - 30), (cx + 14, cy), (220, 220, 220), -1)
    return frame


def _encode_jpeg(frame_bgr: np.ndarray) -> bytes:
    ok, buf = cv2.imencode(".jpg", frame_bgr, [int(cv2.IMWRITE_JPEG_QUALITY), 90])
    assert ok
    return buf.tobytes()


def _write_synthetic_mp4(path: Path, frames: list[np.ndarray], fps: float = 10.0) -> None:
    h, w = frames[0].shape[:2]
    fourcc = cv2.VideoWriter_fourcc(*"mp4v")
    writer = cv2.VideoWriter(str(path), fourcc, fps, (w, h))
    assert writer.isOpened()
    for f in frames:
        writer.write(f)
    writer.release()


class FakePlayerDetector(BasePlayerDetector):
    """Detector determinístico para testes rápidos de contrato, rastreamento e cancelamento."""

    def __init__(
        self,
        boxes_per_call: list[list[tuple[float, float, float, float, float]]],
        delay_s: float = 0.0,
        available: bool = True,
    ) -> None:
        self.detector_name = "FakeDetector (test)"
        self.weights_label = "fake-weights.pth"
        self._boxes_per_call = boxes_per_call
        self._delay_s = delay_s
        self._available = available
        self._call_idx = 0

    def is_available(self) -> tuple[bool, str | None]:
        if not self._available:
            return False, "Pesos simulados ausentes para teste."
        return True, None

    def get_device(self) -> Literal["mps", "cpu", "unavailable"]:
        return "cpu" if self._available else "unavailable"

    def detect(self, frame_bgr: np.ndarray, conf_threshold: float = 0.35) -> DetectionBatch:
        if self._delay_s > 0:
            time.sleep(self._delay_s)
        idx = min(self._call_idx, len(self._boxes_per_call) - 1)
        self._call_idx += 1
        entries = self._boxes_per_call[idx] if self._boxes_per_call else []
        if not entries:
            return DetectionBatch(
                xyxy=np.zeros((0, 4), dtype=np.float32),
                confidence=np.zeros((0,), dtype=np.float32),
                class_id=np.zeros((0,), dtype=np.int32),
                inference_ms=1.5,
                backend_used="fake:cpu",
            )
        xyxy = np.array([e[:4] for e in entries], dtype=np.float32)
        conf = np.array([e[4] for e in entries], dtype=np.float32)
        cls = np.full(len(entries), CLASS_PERSON, dtype=np.int32)
        return DetectionBatch(
            xyxy=xyxy,
            confidence=conf,
            class_id=cls,
            inference_ms=1.5,
            backend_used="fake:cpu",
        )


def _start_test_server(
    detector: BasePlayerDetector,
    *,
    session_token: str = "tok_test_secret_12345678",
    max_image_bytes: int | None = None,
    max_clip_bytes: int | None = None,
    moment_timeout_s: float = 20.0,
    segment_timeout_s: float = 20.0,
):
    server = create_server(
        port=0,
        session_token=session_token,
        detector=detector,
        max_image_bytes=max_image_bytes,
        max_clip_bytes=max_clip_bytes,
        moment_timeout_s=moment_timeout_s,
        segment_timeout_s=segment_timeout_s,
    )
    port = server.server_address[1]
    thread = threading.Thread(target=server.serve_forever, kwargs={"poll_interval": 0.05}, daemon=True)
    thread.start()
    return server, port


def _http_request(
    port: int,
    method: str,
    path: str,
    *,
    headers: dict[str, str] | None = None,
    body: bytes | None = None,
) -> tuple[int, dict[str, str], dict]:
    conn = http.client.HTTPConnection("127.0.0.1", port, timeout=10)
    try:
        hdrs = dict(headers or {})
        if body is not None and "Content-Length" not in hdrs:
            hdrs["Content-Length"] = str(len(body))
        conn.request(method, path, body=body, headers=hdrs)
        resp = conn.getresponse()
        raw = resp.read()
        resp_headers = {k.lower(): v for k, v in resp.getheaders()}
        parsed = json.loads(raw.decode("utf-8")) if raw else {}
        return resp.status, resp_headers, parsed
    finally:
        conn.close()


def test_security_config_blocks_non_loopback_and_wildcard_origin():
    with pytest.raises(ValueError, match="127.0.0.1"):
        SecurityConfig(host="0.0.0.0", session_token="tok_valid_1234567890")

    with pytest.raises(ValueError, match="wildcard"):
        SecurityConfig(
            host="127.0.0.1",
            session_token="tok_valid_1234567890",
            allowed_origins=frozenset({"*"}),
        )


def test_http_security_guards_host_origin_token_and_degraded_weights(tmp_path: Path):
    # Pesos ausentes -> estado degradado sem anunciar capacidades ausentes
    missing_weights_detector = LazyRFDETRSmallDetector(
        weights_path=tmp_path / "inexistente.pth",
        preferred_device="cpu",
    )
    token = "tok_security_test_999999"
    server, port = _start_test_server(missing_weights_detector, session_token=token)
    try:
        # 1. Host inválido (anti DNS rebinding) -> 403
        st, _, _ = _http_request(
            port,
            "GET",
            "/v1/health",
            headers={"Host": "evil.example.com:8765", "X-Ginga-Session-Token": token},
        )
        assert st == 403

        # 2. Origin fora da allowlist -> 403 e sem CORS
        st, hdrs, _ = _http_request(
            port,
            "GET",
            "/v1/health",
            headers={
                "Host": f"127.0.0.1:{port}",
                "Origin": "https://malicious.site",
                "X-Ginga-Session-Token": token,
            },
        )
        assert st == 403
        assert "access-control-allow-origin" not in hdrs

        # 3. Token ausente ou inválido -> 401
        st, _, _ = _http_request(
            port,
            "GET",
            "/v1/health",
            headers={
                "Host": f"127.0.0.1:{port}",
                "Origin": "http://localhost:3000",
                "X-Ginga-Session-Token": "wrong_token",
            },
        )
        assert st == 401

        # 4. Origin exata + token válido -> 200 degradado com capabilities=False
        st, hdrs, payload = _http_request(
            port,
            "GET",
            "/v1/health",
            headers={
                "Host": f"127.0.0.1:{port}",
                "Origin": "http://localhost:3000",
                "X-Ginga-Session-Token": token,
            },
        )
        assert st == 200
        assert hdrs.get("access-control-allow-origin") == "http://localhost:3000"
        assert hdrs.get("access-control-allow-origin") != "*"
        assert payload["status"] == "degraded"
        assert payload["weights_present"] is False
        assert payload["capabilities"] == {
            "detect_moment": False,
            "track_segment": False,
            "team_classification": False,
        }
        assert payload["degraded_reason"]

        # 5. Submeter detect-moment sem pesos -> 503
        frame_bytes = _encode_jpeg(_make_pitch_frame())
        st, _, err_body = _http_request(
            port,
            "POST",
            "/v1/jobs/detect-moment?clip_id=c1&moment_id=m1",
            headers={
                "Host": f"127.0.0.1:{port}",
                "Origin": "http://localhost:3000",
                "X-Ginga-Session-Token": token,
                "Content-Type": "image/jpeg",
            },
            body=frame_bytes,
        )
        assert st == 503
        assert "Pesos" in err_body["error"]
    finally:
        server.job_manager.shutdown_cleanup()
        server.shutdown()
        server.server_close()


def test_detect_moment_2d_contract_cielab_and_media_validation():
    # 6 jogadores bem contrastados (3 azul vivo, 3 branco) sobre gramado verde
    players = [
        (100, 260, (220, 40, 20)),
        (180, 270, (215, 45, 25)),
        (260, 250, (225, 35, 18)),
        (380, 260, (245, 245, 245)),
        (460, 270, (240, 242, 245)),
        (540, 255, (248, 246, 240)),
    ]
    frame = _make_pitch_frame(players=players)
    boxes = [
        (cx - 20.0, cy - 84.0, cx + 20.0, float(cy), 0.91)
        for cx, cy, _ in players
    ]
    detector = FakePlayerDetector([boxes])
    token = "tok_moment_test_12345678"
    server, port = _start_test_server(
        detector, session_token=token, max_image_bytes=200_000
    )
    try:
        auth_headers = {
            "Host": f"127.0.0.1:{port}",
            "Origin": "http://localhost:3000",
            "X-Ginga-Session-Token": token,
        }

        # Rejeita payload que não é imagem válida (magic bytes inválidos) -> 415
        st, _, _ = _http_request(
            port,
            "POST",
            "/v1/jobs/detect-moment?clip_id=c1",
            headers=auth_headers,
            body=b"NOT_AN_IMAGE_PAYLOAD_1234567890",
        )
        assert st == 415

        # Rejeita imagem acima do teto -> 413
        st, _, _ = _http_request(
            port,
            "POST",
            "/v1/jobs/detect-moment?clip_id=c1",
            headers=auth_headers,
            body=b"\xff\xd8\xff" + b"0" * 210_000,
        )
        assert st == 413

        # Envia quadro válido -> 202 e polling até completed
        jpg = _encode_jpeg(frame)
        st, _, job = _http_request(
            port,
            "POST",
            "/v1/jobs/detect-moment?clip_id=clip_abc&camera_shot_id=shot_01&moment_id=mom_1&timestamp_ms=4250&timing_precision=approximate",
            headers={**auth_headers, "Content-Type": "image/jpeg"},
            body=jpg,
        )
        assert st == 202
        job_id = job["job_id"]

        final_job = None
        for _ in range(40):
            st, _, polled = _http_request(
                port, "GET", f"/v1/jobs/{job_id}", headers=auth_headers
            )
            assert st == 200
            if polled["status"] == "completed":
                final_job = polled
                break
            time.sleep(0.05)

        assert final_job is not None
        res = final_job["result_moment"]
        assert res["schema_version"] == "1.2.0"
        assert res["clip_id"] == "clip_abc"
        assert res["camera_shot_id"] == "shot_01"
        assert res["frame_index"] is None  # Nunca inventa frame_index se não informado!
        assert len(res["detections"]) == 6
        assert len(res["raw_detections"]) == 6

        team_ids = {d["team_id"] for d in res["detections"]}
        assert "team_a" in team_ids and "team_b" in team_ids

        for det in res["detections"]:
            # Separação rígida 2D vs campo métrico
            assert det["track_id"] is None
            assert det["position_pitch_m"] is None
            assert det["position_source"] == "unavailable"
            assert det["availability_reason"] == "uncalibrated_mode1_pixel_only"
    finally:
        server.job_manager.shutdown_cleanup()
        server.shutdown()
        server.server_close()


def test_track_segment_frame_zero_null_occlusion_missing_and_camera_cut_reset(tmp_path: Path):
    # 6 frames no plano 1 (com jogador 2 ausente no frame 3 -> missing_observations)
    # + corte brusco no frame 6 (fundo totalmente diferente) -> reinicia ByteTrack e muda para shot_02
    shot1_players_full = [
        (120, 260, (220, 40, 20)),
        (220, 265, (215, 45, 25)),
        (380, 260, (245, 245, 245)),
        (480, 265, (242, 242, 245)),
    ]
    shot1_players_occluded = [
        shot1_players_full[0],
        # jogador 2 (x=220) ocluído neste quadro!
        shot1_players_full[2],
        shot1_players_full[3],
    ]
    shot2_players = [
        (160, 250, (30, 30, 220)),
        (260, 250, (28, 34, 215)),
        (420, 255, (240, 240, 20)),
        (520, 255, (238, 238, 25)),
    ]

    frames: list[np.ndarray] = []
    boxes_seq: list[list[tuple[float, float, float, float, float]]] = []

    for f_i in range(6):
        dx = f_i * 4
        plist = shot1_players_occluded if f_i == 4 else shot1_players_full
        shifted = [(cx + dx, cy, col) for cx, cy, col in plist]
        frames.append(_make_pitch_frame(players=shifted, bg_bgr=(45, 130, 50)))
        boxes_seq.append(
            [(cx - 20.0, cy - 84.0, cx + 20.0, float(cy), 0.90) for cx, cy, _ in shifted]
        )

    # Corte de câmera drástico: muda cor/textura de toda a cena (arquibancada/close-up)
    for f_i in range(4):
        dx = f_i * 4
        shifted = [(cx + dx, cy, col) for cx, cy, col in shot2_players]
        cut_frame = _make_pitch_frame(players=shifted, bg_bgr=(90, 95, 200))
        # Desenha faixa superior contrastada para garantir salto HSV + MAD inequívoco
        cv2.rectangle(cut_frame, (0, 0), (640, 120), (15, 15, 30), -1)
        frames.append(cut_frame)
        boxes_seq.append(
            [(cx - 20.0, cy - 84.0, cx + 20.0, float(cy), 0.89) for cx, cy, _ in shifted]
        )

    mp4_path = tmp_path / "synthetic_cut.mp4"
    _write_synthetic_mp4(mp4_path, frames, fps=10.0)

    detector = FakePlayerDetector(boxes_seq)
    res = process_video_segment(
        job_id="job_seg_test",
        clip_id="clip_syn",
        video_path=mp4_path,
        initial_camera_shot_id="shot_01",
        start_ms=0.0,
        end_ms=1000.0,
        sample_fps=10.0,
        detector=detector,
        cancel_event=threading.Event(),
    )

    assert len(res.frames) >= 9
    # 1. Quadro zero aceita track_id=None (ainda não confirmado pelo rastreador)
    assert all(d.track_id is None for d in res.frames[0].detections)
    assert len(res.frames[0].detections) == 4

    # 2. Quadros seguintes no plano 1 confirmam tracks em shot_01
    shot1_confirmed_ids = {
        d.track_id
        for f in res.frames[1:4]
        for d in f.detections
        if d.track_id is not None
    }
    assert len(shot1_confirmed_ids) >= 3
    assert all(tid.startswith("shot_01_trk_") for tid in shot1_confirmed_ids)

    # 3. Frame 4 (jogador ocluído): registra missing_observations e NÃO inventa 4ª detecção!
    frame_occ = res.frames[4]
    assert len(frame_occ.detections) == 3
    assert len(frame_occ.missing_observations) >= 1

    # 4. Corte de câmera detectado: shot muda para shot_02 e nenhuma identidade do shot_01 cruza o corte!
    assert len(res.camera_cuts) >= 1
    first_cut = res.camera_cuts[0]
    assert first_cut.previous_camera_shot_id == "shot_01"
    assert first_cut.new_camera_shot_id == "shot_02"

    post_cut_frames = [f for f in res.frames if f.camera_shot_id == "shot_02"]
    assert len(post_cut_frames) >= 2
    # Primeiro quadro após o corte também começa sem track_id confirmado
    assert all(d.track_id is None for d in post_cut_frames[0].detections)
    post_cut_ids = {
        d.track_id for f in post_cut_frames for d in f.detections if d.track_id is not None
    }
    assert shot1_confirmed_ids.isdisjoint(post_cut_ids)
    assert all(
        d.position_pitch_m is None and d.position_source == "unavailable"
        for f in res.frames
        for d in f.detections
    )


def test_concurrency_limit_and_cancellation_cleans_temp_files(tmp_path: Path):
    # Cria MP4 de 8 frames e detector com pequeno delay para testar 409 + cancelamento + limpeza
    frames = [_make_pitch_frame() for _ in range(8)]
    mp4_path = tmp_path / "slow_clip.mp4"
    _write_synthetic_mp4(mp4_path, frames, fps=10.0)
    video_bytes = mp4_path.read_bytes()

    detector = FakePlayerDetector([[]], delay_s=0.18)
    token = "tok_cancel_test_12345678"
    server, port = _start_test_server(detector, session_token=token)
    auth_headers = {
        "Host": f"127.0.0.1:{port}",
        "Origin": "http://localhost:3000",
        "X-Ginga-Session-Token": token,
    }
    try:
        st1, _, job1 = _http_request(
            port,
            "POST",
            "/v1/jobs/track-segment?clip_id=c1&start_ms=0&end_ms=800&sample_fps=10",
            headers={**auth_headers, "Content-Type": "video/mp4"},
            body=video_bytes,
        )
        assert st1 == 202
        job_id = job1["job_id"]

        # 2º job simultâneo deve receber 409 Conflict (concorrência limitada a 1)
        st2, _, busy_payload = _http_request(
            port,
            "POST",
            "/v1/jobs/track-segment?clip_id=c2&start_ms=0&end_ms=800&sample_fps=10",
            headers={**auth_headers, "Content-Type": "video/mp4"},
            body=video_bytes,
        )
        assert st2 == 409
        assert "andamento" in busy_payload["error"]

        # Cancelar job 1
        st_c, _, cancelled = _http_request(
            port,
            "POST",
            f"/v1/jobs/{job_id}/cancel",
            headers=auth_headers,
        )
        assert st_c == 200
        assert cancelled["status"] == "cancelled"

        # Aguarda worker liberar slot e limpar arquivo temporário
        for _ in range(30):
            if not server.job_manager.is_busy():
                break
            time.sleep(0.05)
        assert not server.job_manager.is_busy()

        # Confirma limpeza direta de EphemeralWorkDir
        with EphemeralWorkDir(prefix="ginga_verify_clean_") as wd:
            temp_file = wd.file_path("x.mp4")
            temp_file.write_bytes(b"1234")
            created_dir = wd.path
            assert created_dir.exists()
        assert not created_dir.exists()
    finally:
        server.job_manager.shutdown_cleanup()
        server.shutdown()
        server.server_close()


@pytest.mark.skipif(
    not (REAL_WEIGHTS.is_file() and REAL_CLIP_01.is_file()),
    reason="Pesos reais (data/models/rf-detr-small.pth) ou clipe real (data/processed/clip01_cru_pal_play1.mp4) ausentes localmente.",
)
def test_real_rfdetr_small_moment_and_camera_cut_clip():
    """Teste de integração real no hardware local com RF-DETR Small e clipes da Fase 0."""
    detector = LazyRFDETRSmallDetector(weights_path=REAL_WEIGHTS)
    avail, reason = detector.is_available()
    assert avail, f"Detector real indisponível: {reason}"

    cap = cv2.VideoCapture(str(REAL_CLIP_01))
    assert cap.isOpened()
    cap.set(cv2.CAP_PROP_POS_FRAMES, 60)
    ok, frame_bgr = cap.read()
    cap.release()
    assert ok and frame_bgr is not None

    moment_res = process_single_moment(
        job_id="job_real_m1",
        clip_id="clip01_cru_pal",
        camera_shot_id="shot_01",
        moment_id="mom_real_60",
        timestamp_ms=2000.0,
        frame_index=60,
        timing_precision="mp4_index",
        frame_bgr=frame_bgr,
        detector=detector,
    )

    assert len(moment_res.detections) >= 8
    assert all(
        d.position_pitch_m is None and d.position_source == "unavailable"
        for d in moment_res.detections
    )

    # Se clip03 (corte real próximo ao frame 311 = ~10.37s) estiver presente, testa reinício no corte
    if REAL_CLIP_03.is_file():
        seg_res = process_video_segment(
            job_id="job_real_cut",
            clip_id="clip03_cru_pal",
            video_path=REAL_CLIP_03,
            initial_camera_shot_id="shot_01",
            start_ms=9800.0,
            end_ms=11200.0,
            sample_fps=4.0,
            detector=detector,
            cancel_event=threading.Event(),
        )
        assert len(seg_res.frames) >= 4
        assert len(seg_res.camera_cuts) >= 1
        assert seg_res.camera_cuts[0].new_camera_shot_id == "shot_02"
