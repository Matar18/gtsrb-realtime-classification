"""Objets du domaine.

Ils ne dépendent ni de FastAPI, ni de TensorFlow, ni d'aucune bibliothèque
d'entrée-sortie : uniquement de la bibliothèque standard. C'est ce qui permet
de les tester et de les réutiliser sans monter tout le service.
"""

from dataclasses import dataclass


@dataclass(frozen=True, slots=True)
class ClassScore:
    """Score attribué à une classe de panneau."""

    class_id: int
    label: str
    confidence: float


@dataclass(frozen=True, slots=True)
class Prediction:
    """Résultat complet d'une reconnaissance."""

    top: ClassScore
    candidates: tuple[ClassScore, ...]
    reliable: bool
    inference_ms: float

    @property
    def class_id(self) -> int:
        return self.top.class_id

    @property
    def label(self) -> str:
        return self.top.label

    @property
    def confidence(self) -> float:
        return self.top.confidence


@dataclass(frozen=True, slots=True)
class ModelInfo:
    """Description du modèle servi, exposée pour la traçabilité."""

    name: str
    format: str
    input_shape: tuple[int, ...]
    input_dtype: str
    size_bytes: int
    num_classes: int
