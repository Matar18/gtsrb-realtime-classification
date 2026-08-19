"""Point d'entrée du service de prédiction.

Le modèle est chargé **une seule fois**, au démarrage, via le gestionnaire de
cycle de vie. Le charger à chaque requête coûterait plusieurs centaines de
millisecondes pour une inférence qui en prend une fraction — l'essentiel du
gain obtenu par la quantification serait perdu.
"""

import logging
import time
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import health, predictions
from app.core.config import get_settings
from app.core.exceptions import register_exception_handlers
from app.core.logging import configure_logging
from app.core.security import require_api_key
from app.infrastructure.label_repository import JsonLabelRepository
from app.infrastructure.tflite_classifier import TFLiteSignClassifier
from app.services.prediction_service import PredictionService

journal = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(application: FastAPI):
    """Charge le modèle au démarrage, le libère à l'arrêt."""
    settings = get_settings()
    configure_logging(settings.log_level)

    journal.info(
        "Démarrage du service",
        extra={"contexte": {"version": settings.app_version, "env": settings.environment}},
    )

    application.state.prediction_service = None

    try:
        classifieur = TFLiteSignClassifier(settings.model_path, settings.image_size)
        libelles = JsonLabelRepository(settings.classes_path)

        application.state.prediction_service = PredictionService(
            classifier=classifieur,
            labels=libelles,
            image_size=settings.image_size,
            confidence_threshold=settings.confidence_threshold,
            top_k=settings.top_k,
            max_upload_bytes=settings.max_upload_bytes,
        )
        journal.info("Service prêt à recevoir du trafic.")

    except Exception as erreur:  # noqa: BLE001 - on veut démarrer quand même
        # Le processus démarre malgré tout : /health répondra, /ready non.
        # Un orchestrateur peut ainsi diagnostiquer au lieu de boucler sur des
        # redémarrages sans journaux exploitables.
        journal.error(
            "Chargement du modèle impossible : le service démarre en mode dégradé.",
            exc_info=erreur,
        )

    yield

    journal.info("Arrêt du service.")
    application.state.prediction_service = None


def create_app() -> FastAPI:
    """Fabrique l'application — permet d'en instancier une neuve dans les tests."""
    settings = get_settings()

    application = FastAPI(
        title=settings.app_name,
        version=settings.app_version,
        description=(
            "Service d'inférence pour la reconnaissance de panneaux de signalisation "
            "(GTSRB, 43 classes). Modèle convolutif quantifié sur 8 bits, servi par "
            "TensorFlow Lite. Consommé par le backend Spring Boot via OpenFeign."
        ),
        docs_url="/docs",
        openapi_url="/openapi.json",
        lifespan=lifespan,
    )

    application.add_middleware(
        CORSMiddleware,
        allow_origins=list(settings.cors_origins),
        allow_credentials=False,
        allow_methods=["GET", "POST"],
        allow_headers=["*"],
    )

    @application.middleware("http")
    async def mesurer_duree(request: Request, call_next):
        """Expose le temps de traitement complet dans un en-tête.

        Distinct du temps d'inférence renvoyé dans le corps : la différence
        mesure le coût du transport et du décodage d'image, qui domine
        largement l'inférence elle-même.
        """
        debut = time.perf_counter()
        reponse = await call_next(request)
        reponse.headers["X-Process-Time-Ms"] = f"{(time.perf_counter() - debut) * 1000:.2f}"
        return reponse

    register_exception_handlers(application)

    application.include_router(health.router, prefix="/api/v1")
    application.include_router(
        predictions.router,
        prefix="/api/v1",
        dependencies=[Depends(require_api_key)],
    )

    return application


app = create_app()
