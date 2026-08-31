"""
Équivalent de PredictionServiceTest.java : logique métier, client de
prédiction mocké.
"""

import pytest

from predictions import services
from predictions.exceptions import ApiException
from predictions.models import Prediction, PredictionSource

pytestmark = pytest.mark.django_db

STOP_RESPONSE = {
    "classId": 14,
    "label": "Stop",
    "confidence": 0.9871,
    "reliable": True,
    "threshold": 0.70,
    "candidates": [
        {"classId": 14, "label": "Stop", "confidence": 0.9871},
        {"classId": 17, "label": "Sens interdit", "confidence": 0.0074},
    ],
    "inferenceMs": 0.326,
}


def test_conserve_un_televersement(monkeypatch):
    monkeypatch.setattr(
        "predictions.prediction_client.predict_upload", lambda *a, **k: dict(STOP_RESPONSE)
    )

    response = services.predict_upload(b"donnees-image", "stop.png", "image/png")

    assert response["label"] == "Stop"
    assert len(response["candidates"]) == 2
    assert response["round_trip_ms"] > 0 or response["round_trip_ms"] >= 0

    entity = Prediction.objects.get(id=response["id"])
    assert entity.class_id == 14
    assert entity.source == PredictionSource.UPLOAD
    assert entity.image_name == "stop.png"


def test_ne_conserve_pas_le_flux_webcam(monkeypatch):
    monkeypatch.setattr(
        "predictions.prediction_client.predict_frame", lambda *a, **k: dict(STOP_RESPONSE)
    )

    response = services.predict_frame("data:image/jpeg;base64,AAAA")

    assert response["class_id"] == 14
    assert response["source"] == PredictionSource.WEBCAM
    assert response["id"] is None
    assert Prediction.objects.count() == 0


def test_refuse_une_reponse_incomplete(monkeypatch):
    incomplete = dict(STOP_RESPONSE)
    incomplete["classId"] = None
    monkeypatch.setattr(
        "predictions.prediction_client.predict_upload", lambda *a, **k: incomplete
    )

    with pytest.raises(ApiException) as exc_info:
        services.predict_upload(b"donnees", "x.png", "image/png")

    assert "incomplète" in exc_info.value.message
    assert Prediction.objects.count() == 0


def test_marque_non_fiable(monkeypatch):
    non_fiable = dict(STOP_RESPONSE)
    non_fiable["reliable"] = False
    monkeypatch.setattr(
        "predictions.prediction_client.predict_upload", lambda *a, **k: non_fiable
    )

    response = services.predict_upload(b"donnees", "x.png", "image/png")

    assert response["reliable"] is False


def test_statistiques_sur_base_vide():
    stats = services.get_stats()

    assert stats["total"] == 0
    assert stats["unreliableRate"] == 0.0
    assert stats["averageConfidence"] is None
    assert stats["averageInferenceMs"] is None
    assert stats["averageRoundTripMs"] is None
    assert stats["byClass"] == []
