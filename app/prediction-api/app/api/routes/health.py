"""Sondes de santé et description du modèle.

`/health` est volontairement sans dépendance : il répond même si le modèle est
absent, pour qu'un orchestrateur puisse distinguer « processus vivant » de
« prêt à recevoir du trafic ». C'est `/ready` qui vérifie le modèle.
"""

from fastapi import APIRouter, Depends, Request, status

from app.api.deps import get_prediction_service
from app.api.schemas import ErrorResponse, HealthResponse, ModelInfoResponse
from app.core.config import Settings, get_settings
from app.core.exceptions import ModelNotReadyError
from app.services.prediction_service import PredictionService

router = APIRouter(tags=["Supervision"])


@router.get("/health", response_model=HealthResponse, summary="Le processus répond-il ?")
async def health(settings: Settings = Depends(get_settings)) -> HealthResponse:
    """Sonde de vivacité : ne dépend d'aucune ressource externe."""
    return HealthResponse(
        status="ok",
        version=settings.app_version,
        environment=settings.environment,
    )


@router.get(
    "/ready",
    response_model=HealthResponse,
    summary="Le modèle est-il chargé ?",
    responses={status.HTTP_503_SERVICE_UNAVAILABLE: {"model": ErrorResponse}},
)
async def ready(request: Request, settings: Settings = Depends(get_settings)) -> HealthResponse:
    """Sonde de disponibilité : échoue tant que le modèle n'est pas en mémoire."""
    if getattr(request.app.state, "prediction_service", None) is None:
        raise ModelNotReadyError("Le modèle n'a pas pu être chargé au démarrage.")

    return HealthResponse(
        status="ready",
        version=settings.app_version,
        environment=settings.environment,
    )


@router.get(
    "/info",
    response_model=ModelInfoResponse,
    responses={status.HTTP_503_SERVICE_UNAVAILABLE: {"model": ErrorResponse}},
    summary="Décrire le modèle servi",
)
async def model_info(
    service: PredictionService = Depends(get_prediction_service),
) -> ModelInfoResponse:
    """Traçabilité : quel fichier de modèle répond réellement en production."""
    infos = service.model_info()

    return ModelInfoResponse(
        name=infos.name,
        format=infos.format,
        input_shape=list(infos.input_shape),
        input_dtype=infos.input_dtype,
        size_bytes=infos.size_bytes,
        num_classes=infos.num_classes,
        confidence_threshold=service.confidence_threshold,
    )
