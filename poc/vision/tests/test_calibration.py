"""Testes unitários de calibração espacial, validação geométrica e cortes de cena (Etapa 0.4)."""

from __future__ import annotations

import numpy as np

from ginga_vision.calibration import (
    DynamicFieldCalibrator,
    KeyframeAnchor,
    compute_manual_homography,
    project_points,
    validate_homography_geometry,
)


def _make_clean_anchor() -> KeyframeAnchor:
    # Projeção afim conhecida: x_m = x_px * 0.05, y_m = y_px * 0.05
    img_pts = np.array(
        [
            [200.0, 200.0],
            [1200.0, 200.0],
            [1200.0, 900.0],
            [200.0, 900.0],
            [700.0, 550.0],
        ],
        dtype=np.float64,
    )
    pitch_pts = img_pts * 0.05
    return KeyframeAnchor(frame_index=0, image_points_px=img_pts, pitch_points_m=pitch_pts)


def test_manual_homography_exact_recovery() -> None:
    anchor = _make_clean_anchor()
    H, metrics = compute_manual_homography(anchor)
    assert metrics["reproj_error_m_max"] < 1e-6
    assert metrics["reproj_error_px_median"] < 1e-5
    pred = project_points(H, np.array([[1050.0, 680.0]]))
    np.testing.assert_allclose(pred[0], [52.5, 34.0], atol=1e-4)


def test_validate_homography_rejects_mirrored_and_jump() -> None:
    # Homografia válida
    H_ok = np.array([[0.05, 0.0, 0.0], [0.0, 0.05, 0.0], [0.0, 0.0, 1.0]], dtype=np.float64)
    ok, _, reason, center = validate_homography_geometry(H_ok, 1920, 1080)
    assert ok and reason is None and center is not None

    # Homografia espelhada (área negativa)
    H_flip = np.array([[-0.05, 0.0, 100.0], [0.0, 0.05, 0.0], [0.0, 0.0, 1.0]], dtype=np.float64)
    ok_f, _, reason_f, _ = validate_homography_geometry(H_flip, 1920, 1080)
    assert not ok_f and reason_f is not None

    # Salto fisicamente impossível entre frames consecutivos
    H_jump = np.array([[0.05, 0.0, 30.0], [0.0, 0.05, 0.0], [0.0, 0.0, 1.0]], dtype=np.float64)
    ok_j, _, reason_j, _ = validate_homography_geometry(H_jump, 1920, 1080, prev_center_m=center, max_center_jump_m=4.5)
    assert not ok_j and reason_j is not None and "unphysical_camera_jump" in reason_j


def test_scene_cut_invalidates_dynamic_calibration() -> None:
    anchor = _make_clean_anchor()
    cal = DynamicFieldCalibrator(anchors=[anchor])

    # Frame 0: campo verde sintético com textura
    rng = np.random.default_rng(42)
    f0 = np.zeros((1080, 1920, 3), dtype=np.uint8)
    f0[:, :] = (40, 140, 50)
    noise = rng.integers(0, 30, size=(1080, 1920, 1), dtype=np.uint8)
    f0 = np.clip(f0.astype(np.int32) + noise, 0, 255).astype(np.uint8)

    s0 = cal.step(0, f0)
    assert s0.status == "valid"
    assert s0.method == "manual_reference"

    # Frame 1: corte brusco de cena (frame vermelho brilhante completamente distinto)
    f1 = np.full((1080, 1920, 3), (20, 30, 220), dtype=np.uint8)
    s1 = cal.step(1, f1)
    assert s1.status == "unavailable"
    assert s1.scene_cut_detected is True
    assert s1.homography_img_to_pitch is None


def test_real_calibration_configs_meet_submeter_reprojection() -> None:
    from pathlib import Path
    from ginga_vision.calibration import load_calibration_anchors

    cfg_dir = Path(__file__).resolve().parents[1] / "configs"
    for cfg_name in ("clip01_calibration.json", "clip02_calibration.json"):
        anchors = load_calibration_anchors(cfg_dir / cfg_name)
        assert len(anchors) >= 2
        for anc in anchors:
            _, metrics = compute_manual_homography(anc)
            assert metrics["reproj_error_m_median"] < 0.35, f"{cfg_name} f={anc.frame_index}: {metrics}"

