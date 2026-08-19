"""Exceptions métier et transformation en réponses HTTP.

Le code métier lève des exceptions qui ne savent rien de HTTP ; ce sont les
gestionnaires enregistrés ici qui décident du statut et du corps de la réponse.
Cela garde le domaine indépendant du protocole.
"""

from fastapi import FastAPI, Request, status
from fastapi.responses import JSONResponse


class PredictionError(Exception):
    """Racine des erreurs du service."""

    code: str = "prediction_error"
    status_code: int = status.HTTP_500_INTERNAL_SERVER_ERROR

    def __init__(self, message: str) -> None:
        super().__init__(message)
        self.message = message


class InvalidImageError(PredictionError):
    """L'image reçue est illisible, vide ou dans un format non pris en charge."""

    code = "invalid_image"
    status_code = status.HTTP_422_UNPROCESSABLE_ENTITY


class ImageTooLargeError(PredictionError):
    """L'image dépasse la taille maximale acceptée."""

    code = "image_too_large"
    status_code = status.HTTP_413_REQUEST_ENTITY_TOO_LARGE


class ModelNotReadyError(PredictionError):
    """Le modèle n'a pas pu être chargé : le service ne peut pas répondre."""

    code = "model_not_ready"
    status_code = status.HTTP_503_SERVICE_UNAVAILABLE


def register_exception_handlers(application: FastAPI) -> None:
    """Branche les exceptions métier sur des réponses HTTP cohérentes."""

    @application.exception_handler(PredictionError)
    async def handle_prediction_error(_: Request, exc: PredictionError) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content={"error": {"code": exc.code, "message": exc.message}},
        )
