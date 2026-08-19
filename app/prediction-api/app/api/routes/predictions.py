"""Endpoints de reconnaissance de panneaux."""

import logging

from fastapi import APIRouter, Depends, File, UploadFile, status

from app.api.deps import get_prediction_service
from app.api.schemas import (
    ClassOut,
    ClassScoreOut,
    ErrorResponse,
    FrameRequest,
    PredictionResponse,
)
from app.core.config import Settings, get_settings
from app.core.exceptions import InvalidImageError
from app.domain.entities import Prediction
from app.services.prediction_service import PredictionService

journal = logging.getLogger(__name__)

router = APIRouter(tags=["Prédiction"])

REPONSES_ERREUR = {
    status.HTTP_401_UNAUTHORIZED: {"model": ErrorResponse, "description": "Clé d'API invalide"},
    status.HTTP_413_REQUEST_ENTITY_TOO_LARGE: {"model": ErrorResponse, "description": "Image trop lourde"},
    status.HTTP_422_UNPROCESSABLE_ENTITY: {"model": ErrorResponse, "description": "Image illisible"},
    status.HTTP_503_SERVICE_UNAVAILABLE: {"model": ErrorResponse, "description": "Modèle indisponible"},
}


def _vers_reponse(prediction: Prediction, seuil: float) -> PredictionResponse:
    """Convertit une entité du domaine en contrat d'API."""
    return PredictionResponse(
        class_id=prediction.class_id,
        label=prediction.label,
        confidence=prediction.confidence,
        reliable=prediction.reliable,
        threshold=seuil,
        candidates=[
            ClassScoreOut(class_id=c.class_id, label=c.label, confidence=c.confidence)
            for c in prediction.candidates
        ],
        inference_ms=prediction.inference_ms,
    )


@router.post(
    "/predict",
    response_model=PredictionResponse,
    responses=REPONSES_ERREUR,
    summary="Reconnaître le panneau d'une image téléversée",
)
async def predict(
    file: UploadFile = File(description="Image du panneau (PNG, JPEG, WebP ou BMP)."),
    service: PredictionService = Depends(get_prediction_service),
    settings: Settings = Depends(get_settings),
) -> PredictionResponse:
    """Reçoit une image en multipart et renvoie la classe reconnue."""
    if file.content_type not in settings.allowed_content_types:
        raise InvalidImageError(
            f"Type '{file.content_type}' non pris en charge. "
            f"Types acceptés : {', '.join(settings.allowed_content_types)}."
        )

    contenu = await file.read()
    prediction = service.predict_from_bytes(contenu)

    journal.info(
        "Prédiction effectuée",
        extra={
            "contexte": {
                "source": "upload",
                "classe": prediction.class_id,
                "confiance": round(prediction.confidence, 4),
                "fiable": prediction.reliable,
                "inference_ms": prediction.inference_ms,
            }
        },
    )

    return _vers_reponse(prediction, service.confidence_threshold)


@router.post(
    "/predict/frame",
    response_model=PredictionResponse,
    responses=REPONSES_ERREUR,
    summary="Reconnaître le panneau d'une image de flux vidéo",
)
async def predict_frame(
    payload: FrameRequest,
    service: PredictionService = Depends(get_prediction_service),
) -> PredictionResponse:
    """Variante base64 destinée au flux webcam.

    Appelée plusieurs fois par seconde, elle ne journalise pas chaque appel :
    le volume rendrait les journaux inexploitables et coûterait plus cher que
    l'inférence elle-même.
    """
    prediction = service.predict_from_base64(payload.image)
    return _vers_reponse(prediction, service.confidence_threshold)


@router.get(
    "/classes",
    response_model=list[ClassOut],
    summary="Lister les 43 classes de panneaux",
)
async def list_classes(
    service: PredictionService = Depends(get_prediction_service),
) -> list[ClassOut]:
    """Référentiel des classes, consommé par le front pour l'affichage."""
    libelles = service.available_labels()
    return [ClassOut(class_id=numero, label=libelles[numero]) for numero in sorted(libelles)]
