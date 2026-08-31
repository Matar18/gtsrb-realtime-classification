"""
Client HTTP vers le service de prédiction FastAPI — équivalent de
client/PredictionClient.java (OpenFeign) + client/error/PredictionErrorDecoder.java,
avec le coupe-circuit (Resilience4j → SlidingWindowCircuitBreaker) câblé autour.
"""

from __future__ import annotations

import httpx
from django.conf import settings

from .circuitbreaker import CircuitBreakerOpenError, SlidingWindowCircuitBreaker
from .exceptions import (
    PredictionServiceException,
    PredictionServiceUnavailable,
    PredictionServiceUnreachable,
)

_breaker = SlidingWindowCircuitBreaker(
    sliding_window_size=settings.CIRCUIT_BREAKER_SLIDING_WINDOW_SIZE,
    failure_rate_threshold=settings.CIRCUIT_BREAKER_FAILURE_RATE_THRESHOLD,
    wait_duration_open_state=settings.CIRCUIT_BREAKER_WAIT_DURATION_OPEN_STATE,
    permitted_calls_half_open=settings.CIRCUIT_BREAKER_PERMITTED_CALLS_HALF_OPEN,
)


def _headers() -> dict[str, str]:
    if settings.PREDICTION_API_KEY:
        return {"X-API-Key": settings.PREDICTION_API_KEY}
    return {}


def _timeout() -> httpx.Timeout:
    return httpx.Timeout(
        connect=settings.PREDICTION_API_CONNECT_TIMEOUT,
        read=settings.PREDICTION_API_READ_TIMEOUT,
        write=settings.PREDICTION_API_READ_TIMEOUT,
        pool=settings.PREDICTION_API_READ_TIMEOUT,
    )


def _decode_error(response: httpx.Response) -> PredictionServiceException:
    """Reproduit PredictionErrorDecoder.java : lit {"error": {code, message}},
    valeurs par défaut si le corps est absent ou illisible."""
    code = "prediction_service_error"
    message = "Le service de prédiction a renvoyé une erreur."
    try:
        body = response.json()
        error = body.get("error") if isinstance(body, dict) else None
        if isinstance(error, dict):
            code = error.get("code", code)
            message = error.get("message", message)
    except ValueError:
        pass
    client_fault = 400 <= response.status_code < 500
    return PredictionServiceException(code=code, message=message, client_fault=client_fault)


def _handle_response(response: httpx.Response) -> dict:
    if response.status_code >= 400:
        raise _decode_error(response)
    return response.json()


def _do_predict_upload(file_bytes: bytes, filename: str, content_type: str) -> dict:
    with httpx.Client(base_url=settings.PREDICTION_API_URL, timeout=_timeout()) as client:
        response = client.post(
            "/api/v1/predict",
            files={"file": (filename or "image", file_bytes, content_type or "application/octet-stream")},
            headers=_headers(),
        )
        return _handle_response(response)


def _do_predict_frame(image_data_url: str) -> dict:
    with httpx.Client(base_url=settings.PREDICTION_API_URL, timeout=_timeout()) as client:
        response = client.post(
            "/api/v1/predict/frame",
            json={"image": image_data_url},
            headers=_headers(),
        )
        return _handle_response(response)


def _do_list_classes() -> list[dict]:
    with httpx.Client(base_url=settings.PREDICTION_API_URL, timeout=_timeout()) as client:
        response = client.get("/api/v1/classes", headers=_headers())
        return _handle_response(response)


def _call_with_breaker(func, *args, **kwargs):
    try:
        return _breaker.call(func, *args, **kwargs)
    except CircuitBreakerOpenError:
        raise PredictionServiceUnavailable()
    except PredictionServiceException:
        # Erreur métier connue (4xx/5xx FastAPI) : laisser remonter telle quelle,
        # comme le code Java qui déballe NoFallbackAvailableException pour
        # retrouver la cause réelle plutôt que masquer derrière le coupe-circuit.
        raise
    except httpx.TransportError:
        # Regroupe toutes les pannes réseau (connexion refusée, DNS, timeout,
        # proxy, TLS...) — équivalent de RetryableException côté Feign.
        raise PredictionServiceUnreachable()


def predict_upload(file_bytes: bytes, filename: str, content_type: str) -> dict:
    """Appelle POST /api/v1/predict de FastAPI avec le fichier téléversé."""
    return _call_with_breaker(_do_predict_upload, file_bytes, filename, content_type)


def predict_frame(image_data_url: str) -> dict:
    """Appelle POST /api/v1/predict/frame de FastAPI avec une image base64."""
    return _call_with_breaker(_do_predict_frame, image_data_url)


def list_classes() -> list[dict]:
    """Appelle GET /api/v1/classes de FastAPI (relayé sans cache ni tri supplémentaire)."""
    return _call_with_breaker(_do_list_classes)
