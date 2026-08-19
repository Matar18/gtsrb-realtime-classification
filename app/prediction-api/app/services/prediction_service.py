"""Orchestration d'une reconnaissance de panneau.

Ce service est le cœur métier : il enchaîne décodage, inférence et mise en
forme du résultat. Il ne connaît ni HTTP ni TensorFlow — seulement les ports
définis dans `app.domain.ports`.
"""

import time

import numpy as np

from app.domain.entities import ClassScore, ModelInfo, Prediction
from app.domain.ports import LabelProvider, SignClassifier
from app.infrastructure.image_loader import decode_base64_image, decode_image


class PredictionService:
    """Reconnaît un panneau à partir d'une image et qualifie sa fiabilité."""

    def __init__(
        self,
        classifier: SignClassifier,
        labels: LabelProvider,
        image_size: int,
        confidence_threshold: float,
        top_k: int,
        max_upload_bytes: int,
    ) -> None:
        self._classifier = classifier
        self._labels = labels
        self._image_size = image_size
        self._threshold = confidence_threshold
        self._top_k = top_k
        self._max_bytes = max_upload_bytes

    # -- Points d'entrée ---------------------------------------------------

    def predict_from_bytes(self, contenu: bytes) -> Prediction:
        """Reconnaît le panneau présent sur une image transmise en binaire."""
        image = decode_image(contenu, self._image_size, self._max_bytes)
        return self._predict(image)

    def predict_from_base64(self, donnees: str) -> Prediction:
        """Reconnaît le panneau d'une image transmise en base64 (flux webcam)."""
        image = decode_base64_image(donnees, self._image_size, self._max_bytes)
        return self._predict(image)

    def model_info(self) -> ModelInfo:
        return self._classifier.info()

    def available_labels(self) -> dict[int, str]:
        return self._labels.all_labels()

    @property
    def confidence_threshold(self) -> float:
        return self._threshold

    # -- Interne -----------------------------------------------------------

    def _predict(self, image: np.ndarray) -> Prediction:
        debut = time.perf_counter()
        probabilites = self._classifier.predict(image)
        duree_ms = (time.perf_counter() - debut) * 1000

        candidats = self._meilleurs_scores(probabilites)

        return Prediction(
            top=candidats[0],
            candidates=candidats,
            reliable=candidats[0].confidence >= self._threshold,
            inference_ms=round(duree_ms, 3),
        )

    def _meilleurs_scores(self, probabilites: np.ndarray) -> tuple[ClassScore, ...]:
        """Extrait les `top_k` classes les plus probables, par ordre décroissant."""
        k = min(self._top_k, probabilites.shape[0])
        indices = np.argsort(probabilites)[::-1][:k]

        return tuple(
            ClassScore(
                class_id=int(indice),
                label=self._labels.label_for(int(indice)),
                confidence=float(probabilites[indice]),
            )
            for indice in indices
        )
