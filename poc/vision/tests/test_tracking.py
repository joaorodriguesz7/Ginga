"""Testes unitários de classificação de equipes e overrides manuais (Etapa 0.3)."""

from __future__ import annotations

import numpy as np

from ginga_vision.tracking import RawTrackedEntity, UniformTeamClassifier


def _make_entity(frame_idx: int, tid: str, lab: tuple[float, float, float]) -> RawTrackedEntity:
    return RawTrackedEntity(
        frame_index=frame_idx,
        timestamp_ms=frame_idx * 33.33,
        track_id=tid,
        bbox_xyxy=(100.0, 100.0, 150.0, 220.0),
        foot_xy=(125.0, 220.0),
        detection_confidence=0.9,
        torso_lab=np.array(lab, dtype=np.float32),
        torso_valid_pixels=80,
    )


def test_team_classifier_separates_teams_referee_and_manual_override() -> None:
    frames = []
    for f in range(5):
        ents = [
            # Equipe azul (b* bem negativo em CIELAB)
            _make_entity(f, "trk_001", (45.0, 5.0, -45.0)),
            _make_entity(f, "trk_002", (47.0, 4.0, -42.0)),
            _make_entity(f, "trk_003", (43.0, 6.0, -46.0)),
            # Equipe branca (L* alto, crominância próxima de 0)
            _make_entity(f, "trk_004", (92.0, -1.0, 2.0)),
            _make_entity(f, "trk_005", (90.0, 0.0, 3.0)),
            _make_entity(f, "trk_006", (91.0, -2.0, 1.0)),
            # Árbitro preto (L* baixo, baixa crominância)
            _make_entity(f, "trk_007", (22.0, 0.0, 1.0)),
            # Goleiro vermelho (a* muito alto)
            _make_entity(f, "trk_008", (48.0, 58.0, 35.0)),
            # Jogador ambíguo no meio termo
            _make_entity(f, "trk_009", (68.0, 2.0, -20.0)),
        ]
        frames.append(ents)

    clf = UniformTeamClassifier()
    assignments, _, corrections = clf.fit_and_assign(frames, manual_overrides={"trk_009": "team_a"})

    assert assignments["trk_001"].team_id == assignments["trk_002"].team_id == assignments["trk_003"].team_id
    assert assignments["trk_004"].team_id == assignments["trk_005"].team_id == assignments["trk_006"].team_id
    assert assignments["trk_001"].team_id != assignments["trk_004"].team_id
    assert assignments["trk_007"].team_id == "referee"
    assert assignments["trk_008"].team_id == "goalkeeper"
    assert assignments["trk_009"].team_id == "team_a"
    assert assignments["trk_009"].source == "manual_override"
    assert len(corrections) == 1
