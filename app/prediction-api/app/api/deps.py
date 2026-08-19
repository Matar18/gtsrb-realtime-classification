"""Dépendances injectées dans les routes.

Le service de prédiction est construit une seule fois au démarrage et déposé
dans `app.state`. Les routes le reçoivent par injection, ce qui permet de le
remplacer par un objet factice dans les tests sans monkey-patching.
"""

from fastapi import Request

from app.core.exceptions import ModelNotReadyError
from app.services.prediction_service import PredictionService


def get_prediction_service(request: Request) -> PredictionService:
    """Récupère le service construit au démarrage, ou signale l'indisponibilité."""
    service = getattr(request.app.state, "prediction_service", None)

    if service is None:
        raise ModelNotReadyError(
            "Le modèle n'a pas pu être chargé au démarrage. "
            "Vérifiez MODEL_PATH et consultez les journaux du service."
        )

    return service
