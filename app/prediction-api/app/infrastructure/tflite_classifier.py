"""Implémentation du classifieur au-dessus de TensorFlow Lite.

Le moteur d'exécution est cherché par ordre de légèreté : `ai-edge-litert`
puis `tflite-runtime` — quelques mégaoctets — et enfin TensorFlow complet en
dernier recours. Un service d'inférence n'a besoin ni du graphe
d'entraînement, ni de l'optimiseur, ni de Keras.
"""

import logging
import time
from pathlib import Path

import numpy as np

from app.core.exceptions import ModelNotReadyError
from app.domain.entities import ModelInfo
from app.domain.ports import SignClassifier

journal = logging.getLogger(__name__)


def _importer_ai_edge_litert():
    from ai_edge_litert.interpreter import Interpreter  # type: ignore

    return Interpreter


def _importer_tflite_runtime():
    from tflite_runtime.interpreter import Interpreter  # type: ignore

    return Interpreter


def _importer_tensorflow():
    import tensorflow as tf  # type: ignore

    return tf.lite.Interpreter


# Par ordre de légèreté : quelques mégaoctets pour les deux premiers, plusieurs
# centaines pour TensorFlow complet.
MOTEURS = (
    ("ai-edge-litert", _importer_ai_edge_litert),
    ("tflite-runtime", _importer_tflite_runtime),
    ("tensorflow", _importer_tensorflow),
)


def _charger_interpreteur_classe():
    """Renvoie la classe Interpreter du premier moteur disponible, et son nom.

    Chaque échec est journalisé avec sa cause. Une version antérieure se
    contentait d'un `except ImportError: pass`, et le message final disait
    « aucun moteur disponible » quelle que soit la raison — paquet absent,
    bibliothèque système manquante ou extension native illisible. Ces trois
    causes appellent trois corrections différentes ; les confondre a coûté une
    séance de débogage entière.
    """
    echecs: list[str] = []

    for nom, importer in MOTEURS:
        try:
            return importer(), nom
        except ImportError as erreur:
            # ImportError couvre aussi bien le paquet absent (ModuleNotFoundError)
            # que l'extension native présente mais impossible à charger.
            echecs.append(f"{nom} : {erreur}")
            journal.warning("Moteur %s indisponible : %s", nom, erreur)

    raise ModelNotReadyError(
        "Aucun moteur TensorFlow Lite disponible. Détail par moteur — "
        + " | ".join(echecs)
    )


class TFLiteSignClassifier(SignClassifier):
    """Classifieur de panneaux servi par un modèle TensorFlow Lite quantifié."""

    def __init__(self, chemin_modele: Path, image_size: int) -> None:
        if not chemin_modele.exists():
            raise ModelNotReadyError(f"Modèle introuvable : {chemin_modele}")

        classe_interpreteur, self._moteur = _charger_interpreteur_classe()

        debut = time.perf_counter()
        self._interpreteur = classe_interpreteur(model_path=str(chemin_modele))
        self._interpreteur.allocate_tensors()

        self._entree = self._interpreteur.get_input_details()[0]
        self._sortie = self._interpreteur.get_output_details()[0]

        self._chemin = chemin_modele
        self._image_size = image_size
        self._num_classes = int(self._sortie["shape"][-1])

        self._verifier_compatibilite()

        journal.info(
            "Modèle chargé",
            extra={
                "contexte": {
                    "chemin": str(chemin_modele),
                    "moteur": self._moteur,
                    "classes": self._num_classes,
                    "duree_ms": round((time.perf_counter() - debut) * 1000, 1),
                }
            },
        )

        self._chauffer()

    def _verifier_compatibilite(self) -> None:
        """Échoue au démarrage plutôt qu'à la première requête."""
        forme = tuple(int(v) for v in self._entree["shape"])
        attendue = (1, self._image_size, self._image_size, 3)

        if forme != attendue:
            raise ModelNotReadyError(
                f"Le modèle attend une entrée {forme}, or le service est configuré "
                f"pour {attendue}. Vérifiez IMAGE_SIZE ou le fichier de modèle."
            )

    def _chauffer(self, passages: int = 3) -> None:
        """Quelques inférences à vide : la première est toujours la plus lente."""
        factice = np.zeros((self._image_size, self._image_size, 3), dtype=np.float32)
        for _ in range(passages):
            self.predict(factice)

    def predict(self, image: np.ndarray) -> np.ndarray:
        """Renvoie le vecteur de probabilités pour une image prétraitée."""
        lot = np.expand_dims(image, axis=0).astype(self._entree["dtype"])

        self._interpreteur.set_tensor(self._entree["index"], lot)
        self._interpreteur.invoke()

        return self._interpreteur.get_tensor(self._sortie["index"])[0]

    def info(self) -> ModelInfo:
        return ModelInfo(
            name=self._chemin.name,
            format=f"TensorFlow Lite ({self._moteur})",
            input_shape=tuple(int(v) for v in self._entree["shape"]),
            input_dtype=str(np.dtype(self._entree["dtype"])),
            size_bytes=self._chemin.stat().st_size,
            num_classes=self._num_classes,
        )
