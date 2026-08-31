"""
Orchestration métier — équivalent de service/PredictionService.java.
"""

from __future__ import annotations

import time
from datetime import timedelta

from django.db.models import Avg, Count
from django.utils import timezone

from . import prediction_client
from .exceptions import ApiException
from .models import Prediction, PredictionSource


def _now_ms() -> float:
    return time.perf_counter() * 1000.0


def _build_response(fastapi_payload: dict, *, source: str, round_trip_ms: float,
                     pred_id=None, created_at=None) -> dict:
    """Construit le dict de réponse commun, à partir de la réponse FastAPI.

    Équivalent de PredictionService.construire() : vérifie que classId n'est
    pas nul (réponse FastAPI incomplète), sinon lève une erreur métier —
    jamais de sauvegarde dans ce cas.
    """
    class_id = fastapi_payload.get("classId")
    if class_id is None:
        raise ApiException(
            code="invalid_prediction_response",
            message="La réponse du service de prédiction est incomplète.",
            status_code=503,
        )

    return {
        "id": pred_id,
        "class_id": class_id,
        "label": fastapi_payload.get("label", ""),
        "confidence": fastapi_payload.get("confidence", 0.0),
        "reliable": fastapi_payload.get("reliable", False),
        "candidates": fastapi_payload.get("candidates", []),
        "inference_ms": fastapi_payload.get("inferenceMs", 0.0),
        "round_trip_ms": round_trip_ms,
        "source": source,
        "created_at": created_at or timezone.now(),
    }


def predict_upload(file_bytes: bytes, filename: str | None, content_type: str) -> dict:
    """Équivalent de PredictionService.predict() (upload).

    La prédiction EST persistée (source=UPLOAD). Le nom de fichier original
    est conservé tel quel (peut être None).
    """
    start = _now_ms()
    payload = prediction_client.predict_upload(file_bytes, filename or "", content_type)
    round_trip_ms = _now_ms() - start

    response = _build_response(payload, source=PredictionSource.UPLOAD, round_trip_ms=round_trip_ms)

    entity = Prediction.objects.create(
        class_id=response["class_id"],
        label=response["label"],
        confidence=response["confidence"],
        reliable=response["reliable"],
        source=PredictionSource.UPLOAD,
        inference_ms=response["inference_ms"],
        round_trip_ms=response["round_trip_ms"],
        image_name=filename or None,
    )

    response["id"] = entity.id
    response["created_at"] = entity.created_at
    return response


def predict_frame(image_data_url: str) -> dict:
    """Équivalent de PredictionService.predictFromFrame().

    Jamais persistée (voir note de conception dans models.py) : un flux
    webcam produit plusieurs prédictions par seconde, la base deviendrait le
    goulot d'une fonctionnalité dont l'intérêt est la vitesse. Fidèlement à
    l'original, `id` reste `None` dans la réponse (aucune sauvegarde ne
    génère d'identifiant).
    """
    start = _now_ms()
    payload = prediction_client.predict_frame(image_data_url)
    round_trip_ms = _now_ms() - start

    return _build_response(
        payload,
        source=PredictionSource.WEBCAM,
        round_trip_ms=round_trip_ms,
        pred_id=None,
        created_at=timezone.now(),
    )


def get_history_queryset(class_id: int | None):
    """Équivalent de PredictionController.history() — filtre optionnel par classe."""
    queryset = Prediction.objects.all()
    if class_id is not None:
        queryset = queryset.filter(class_id=class_id)
    return queryset


def get_stats() -> dict:
    """Équivalent de PredictionService.stats() + les requêtes JPQL d'agrégation
    de PredictionRepository. Sur base vide : total=0, unreliableRate=0.0 (pas
    de division par zéro), moyennes = None (deviennent `null` en JSON)."""
    queryset = Prediction.objects.all()
    total = queryset.count()
    seuil_24h = timezone.now() - timedelta(hours=24)
    last24h = queryset.filter(created_at__gt=seuil_24h).count()
    unreliable_count = queryset.filter(reliable=False).count()
    unreliable_rate = (unreliable_count / total) if total else 0.0

    aggregates = queryset.aggregate(
        avg_confidence=Avg("confidence"),
        avg_inference_ms=Avg("inference_ms"),
        avg_round_trip_ms=Avg("round_trip_ms"),
    )

    by_class = list(
        queryset.values("class_id", "label")
        .annotate(count=Count("id"), average_confidence=Avg("confidence"))
        .order_by("-count")
    )

    return {
        "total": total,
        "last24h": last24h,
        "unreliableCount": unreliable_count,
        "unreliableRate": unreliable_rate,
        "averageConfidence": aggregates["avg_confidence"],
        "averageInferenceMs": aggregates["avg_inference_ms"],
        "averageRoundTripMs": aggregates["avg_round_trip_ms"],
        "byClass": [
            {
                "classId": row["class_id"],
                "label": row["label"],
                "count": row["count"],
                "averageConfidence": row["average_confidence"],
            }
            for row in by_class
        ],
    }


def get_classes() -> list[dict]:
    """Équivalent de TrafficSignClassController.listClasses() : relaie FastAPI
    sans cache ni tri supplémentaire (déjà trié par classId côté FastAPI)."""
    return prediction_client.list_classes()
