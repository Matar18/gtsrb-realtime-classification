"""
Gestion d'erreurs centralisée — équivalent de web/error/ApiError.java et
web/error/GlobalExceptionHandler.java.

Format de réponse toujours enveloppé sous la clé "error" :

    {"error": {"code": "...", "message": "...", "timestamp": "...", "details": null}}

Ce format reprend volontairement celui de FastAPI ({"error": {"code", "message"}}),
en y ajoutant "timestamp" et "details" : le front n'a ainsi qu'une seule forme
d'erreur à interpréter, quelle que soit la couche qui a échoué.
"""

from __future__ import annotations

from django.utils import timezone
from rest_framework import exceptions as drf_exceptions
from rest_framework.response import Response
from rest_framework.views import exception_handler as drf_default_handler

from .circuitbreaker import CircuitBreakerOpenError


class ApiException(Exception):
    """Exception métier portant tout ce qu'il faut pour construire une ApiError."""

    def __init__(
        self,
        code: str,
        message: str,
        status_code: int,
        details: dict[str, str] | None = None,
    ):
        super().__init__(message)
        self.code = code
        self.message = message
        self.status_code = status_code
        self.details = details


class PredictionServiceException(ApiException):
    """Erreur métier relayée depuis le service de prédiction (FastAPI).

    Équivalent de client/error/PredictionServiceException.java : client_fault=True
    pour une faute côté utilisateur (image invalide, 4xx FastAPI) → 422 ;
    client_fault=False pour une panne du service (5xx FastAPI, réponse
    incomplète) → 503.
    """

    def __init__(self, code: str, message: str, client_fault: bool):
        status_code = 422 if client_fault else 503
        super().__init__(code=code, message=message, status_code=status_code)
        self.client_fault = client_fault


class PredictionServiceUnreachable(ApiException):
    """FastAPI injoignable : timeout de connexion, connexion refusée."""

    def __init__(self):
        super().__init__(
            code="prediction_service_unreachable",
            message="Le service de prédiction est injoignable.",
            status_code=503,
        )


class PredictionServiceUnavailable(ApiException):
    """Coupe-circuit ouvert."""

    def __init__(self):
        super().__init__(
            code="prediction_service_unavailable",
            message="Le service de prédiction est momentanément indisponible.",
            status_code=503,
        )


class MissingFileError(ApiException):
    def __init__(self):
        super().__init__(
            code="missing_file",
            message="Aucun fichier reçu. Le champ attendu est « file ».",
            status_code=400,
        )


class UnsupportedMediaTypeError(ApiException):
    def __init__(self):
        super().__init__(
            code="unsupported_media_type",
            message="Le corps de la requête doit être multipart/form-data.",
            status_code=415,
        )


class ImageTooLargeError(ApiException):
    def __init__(self):
        super().__init__(
            code="image_too_large",
            message="Le fichier dépasse la taille maximale autorisée (5 Mo).",
            status_code=413,
        )


def _error_body(code: str, message: str, details: dict[str, str] | None = None) -> dict:
    return {
        "error": {
            "code": code,
            "message": message,
            "timestamp": timezone.now().isoformat().replace("+00:00", "Z"),
            "details": details,
        }
    }


def api_exception_handler(exc, context):
    """Exception handler DRF global (REST_FRAMEWORK.EXCEPTION_HANDLER).

    Ne fuit jamais de message d'exception brut ni de trace (équivalent
    server.error.include-message/include-stacktrace: never côté Spring).
    """

    # 1. Nos propres exceptions métier (déjà entièrement formées).
    if isinstance(exc, ApiException):
        return Response(
            _error_body(exc.code, exc.message, exc.details), status=exc.status_code
        )

    # 2. Coupe-circuit ouvert (si jamais il remonte non traduit jusqu'ici).
    if isinstance(exc, CircuitBreakerOpenError):
        body = _error_body(
            "prediction_service_unavailable",
            "Le service de prédiction est momentanément indisponible.",
        )
        return Response(body, status=503)

    # 3. Erreurs de validation DRF standard (serializers) → validation_error + details.
    if isinstance(exc, drf_exceptions.ValidationError):
        details: dict[str, str] = {}
        data = exc.detail
        if isinstance(data, dict):
            for field, messages in data.items():
                if isinstance(messages, (list, tuple)) and messages:
                    details[field] = str(messages[0])
                else:
                    details[field] = str(messages)
        body = _error_body("validation_error", "Requête invalide.", details or None)
        return Response(body, status=400)

    if isinstance(exc, drf_exceptions.ParseError):
        body = _error_body("validation_error", "Requête invalide.")
        return Response(body, status=400)

    if isinstance(exc, drf_exceptions.UnsupportedMediaType):
        body = _error_body(
            "unsupported_media_type",
            "Le corps de la requête doit être multipart/form-data.",
        )
        return Response(body, status=415)

    if isinstance(exc, drf_exceptions.NotFound):
        body = _error_body("not_found", "Ressource introuvable.")
        return Response(body, status=404)

    # 4. Laisser DRF gérer le reste de ses exceptions connues (405, throttle, etc.),
    #    mais reformater le corps dans notre enveloppe standard.
    drf_response = drf_default_handler(exc, context)
    if drf_response is not None:
        message = "Erreur de requête."
        if isinstance(drf_response.data, dict) and "detail" in drf_response.data:
            message = str(drf_response.data["detail"])
        body = _error_body("request_error", message)
        return Response(body, status=drf_response.status_code)

    # 5. Filet de sécurité : toute exception non prévue → 500, message générique
    #    (jamais de message d'exception brut ni de trace exposée au client).
    import logging

    logging.getLogger("django.request").exception(
        "Erreur non gérée dans une vue de l'API", exc_info=exc
    )
    body = _error_body("internal_error", "Une erreur interne est survenue.")
    return Response(body, status=500)
