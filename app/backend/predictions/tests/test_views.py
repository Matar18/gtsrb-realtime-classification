"""
Équivalent de PredictionControllerTest.java : couche HTTP.
"""

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from rest_framework.test import APIClient

from predictions.exceptions import PredictionServiceException

pytestmark = pytest.mark.django_db

STOP_RESPONSE = {
    "classId": 14,
    "label": "Stop",
    "confidence": 0.9871,
    "reliable": True,
    "threshold": 0.70,
    "candidates": [{"classId": 14, "label": "Stop", "confidence": 0.9871}],
    "inferenceMs": 0.326,
}


@pytest.fixture
def client():
    return APIClient()


def test_upload_reussi(client, monkeypatch):
    monkeypatch.setattr(
        "predictions.prediction_client.predict_upload", lambda *a, **k: dict(STOP_RESPONSE)
    )

    fichier = SimpleUploadedFile("stop.png", b"contenu-image", content_type="image/png")
    response = client.post("/api/v1/predictions", {"file": fichier}, format="multipart")

    assert response.status_code == 200
    assert response.data["classId"] == 14
    assert response.data["label"] == "Stop"
    assert response.data["reliable"] is True


def test_requete_multipart_sans_fichier(client):
    response = client.post("/api/v1/predictions", {}, format="multipart")

    assert response.status_code == 400
    assert response.data["error"]["code"] == "missing_file"


def test_frame_avec_image_valide(client, monkeypatch):
    monkeypatch.setattr(
        "predictions.prediction_client.predict_frame", lambda *a, **k: dict(STOP_RESPONSE)
    )

    response = client.post(
        "/api/v1/predictions/frame",
        {"image": "data:image/jpeg;base64,AAAAAAAAAAAAAAAA"},
        format="json",
    )

    assert response.status_code == 200
    assert response.data["classId"] == 14


def test_frame_avec_image_vide(client):
    response = client.post("/api/v1/predictions/frame", {"image": ""}, format="json")

    assert response.status_code == 400
    assert response.data["error"]["code"] == "validation_error"
    assert response.data["error"]["details"]["image"] == "L'image est obligatoire."


def test_service_leve_erreur_client_fault(client, monkeypatch):
    def _raise(*a, **k):
        raise PredictionServiceException("invalid_image", "Image illisible.", client_fault=True)

    monkeypatch.setattr("predictions.prediction_client.predict_upload", _raise)

    fichier = SimpleUploadedFile("x.png", b"x", content_type="image/png")
    response = client.post("/api/v1/predictions", {"file": fichier}, format="multipart")

    assert response.status_code == 422
    assert response.data["error"]["code"] == "invalid_image"


def test_service_leve_panne_serveur(client, monkeypatch):
    def _raise(*a, **k):
        raise PredictionServiceException("model_not_ready", "Modèle indisponible.", client_fault=False)

    monkeypatch.setattr("predictions.prediction_client.predict_upload", _raise)

    fichier = SimpleUploadedFile("x.png", b"x", content_type="image/png")
    response = client.post("/api/v1/predictions", {"file": fichier}, format="multipart")

    assert response.status_code == 503
    assert response.data["error"]["code"] == "model_not_ready"


def test_historique_paginee(client):
    response = client.get("/api/v1/predictions?page=0&size=20&sort=createdAt,desc")

    assert response.status_code == 200
    assert response.data["content"] == []
    assert response.data["totalElements"] == 0
    assert response.data["first"] is True
    assert response.data["last"] is True


def test_statistiques_endpoint(client):
    response = client.get("/api/v1/predictions/stats")

    assert response.status_code == 200
    assert response.data["total"] == 0
    assert response.data["averageConfidence"] is None


def test_classes_endpoint(client, monkeypatch):
    monkeypatch.setattr(
        "predictions.prediction_client.list_classes",
        lambda: [{"classId": 0, "label": "Limitation à 20 km/h"}],
    )

    response = client.get("/api/v1/classes")

    assert response.status_code == 200
    assert response.data[0]["classId"] == 0
