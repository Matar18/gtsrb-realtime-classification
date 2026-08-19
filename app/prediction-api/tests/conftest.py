"""Fixtures partagées.

Les tests n'ont besoin ni du fichier de modèle ni de TensorFlow : le
classifieur est remplacé par un objet factice. C'est précisément ce que permet
le port `SignClassifier` défini dans le domaine — sans cette abstraction, il
faudrait charger un vrai modèle à chaque exécution de la suite.
"""

import cv2
import numpy as np
import pytest
from fastapi.testclient import TestClient

from app.core.config import get_settings
from app.domain.entities import ModelInfo
from app.domain.ports import SignClassifier
from app.infrastructure.label_repository import JsonLabelRepository
from app.main import create_app
from app.services.prediction_service import PredictionService

NOMBRE_CLASSES = 43


class FakeClassifier(SignClassifier):
    """Classifieur déterministe : renvoie toujours la classe demandée."""

    def __init__(self, classe_gagnante: int = 14, confiance: float = 0.93) -> None:
        self.classe_gagnante = classe_gagnante
        self.confiance = confiance
        self.appels = 0

    def predict(self, image: np.ndarray) -> np.ndarray:
        self.appels += 1

        restant = (1.0 - self.confiance) / (NOMBRE_CLASSES - 1)
        probabilites = np.full(NOMBRE_CLASSES, restant, dtype=np.float32)
        probabilites[self.classe_gagnante] = self.confiance
        return probabilites

    def info(self) -> ModelInfo:
        return ModelInfo(
            name="fake.tflite",
            format="TensorFlow Lite (factice)",
            input_shape=(1, 32, 32, 3),
            input_dtype="float32",
            size_bytes=1234,
            num_classes=NOMBRE_CLASSES,
        )


@pytest.fixture
def settings():
    return get_settings()


@pytest.fixture
def classifieur():
    return FakeClassifier()


@pytest.fixture
def client(classifieur, settings):
    """Client de test dont le service utilise le classifieur factice."""
    application = create_app()

    with TestClient(application) as client_test:
        client_test.app.state.prediction_service = PredictionService(
            classifier=classifieur,
            labels=JsonLabelRepository(settings.classes_path),
            image_size=settings.image_size,
            confidence_threshold=settings.confidence_threshold,
            top_k=settings.top_k,
            max_upload_bytes=settings.max_upload_bytes,
        )
        yield client_test


@pytest.fixture
def client_sans_modele():
    """Client dont le chargement du modèle a échoué, pour tester le mode dégradé."""
    application = create_app()

    with TestClient(application) as client_test:
        client_test.app.state.prediction_service = None
        yield client_test


def _image_png(largeur: int = 64, hauteur: int = 64) -> bytes:
    """Fabrique une petite image PNG valide, sans dépendre d'un fichier."""
    tableau = np.random.default_rng(42).integers(0, 255, (hauteur, largeur, 3), dtype=np.uint8)
    ok, encodee = cv2.imencode(".png", tableau)
    assert ok
    return encodee.tobytes()


@pytest.fixture
def image_png() -> bytes:
    return _image_png()
