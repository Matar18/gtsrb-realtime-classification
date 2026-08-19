"""Interfaces attendues par le domaine — les « ports » de l'architecture.

Le service de prédiction dépend de ces abstractions, jamais des
implémentations concrètes. On peut ainsi remplacer TensorFlow Lite par un
autre moteur, ou par un objet factice dans les tests, sans toucher au métier.
"""

from typing import Protocol, runtime_checkable

import numpy as np

from app.domain.entities import ModelInfo


@runtime_checkable
class SignClassifier(Protocol):
    """Moteur capable de classer une image de panneau déjà prétraitée."""

    def predict(self, image: np.ndarray) -> np.ndarray:
        """Renvoie le vecteur de probabilités des 43 classes.

        Args:
            image: tableau (hauteur, largeur, 3) de flottants entre 0 et 1.
        """
        ...

    def info(self) -> ModelInfo:
        """Décrit le modèle chargé."""
        ...


@runtime_checkable
class LabelProvider(Protocol):
    """Source des libellés lisibles associés aux numéros de classe."""

    def label_for(self, class_id: int) -> str: ...

    def all_labels(self) -> dict[int, str]: ...
