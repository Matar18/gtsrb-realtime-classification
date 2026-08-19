"""Accès aux libellés des 43 classes de panneaux."""

import json
from pathlib import Path

from app.domain.ports import LabelProvider


class JsonLabelRepository(LabelProvider):
    """Charge les libellés depuis un fichier JSON, une fois pour toutes."""

    def __init__(self, chemin: Path) -> None:
        with open(chemin, encoding="utf-8") as fichier:
            brut: dict[str, str] = json.load(fichier)

        self._labels: dict[int, str] = {int(cle): valeur for cle, valeur in brut.items()}

        if not self._labels:
            raise ValueError(f"Aucun libellé trouvé dans {chemin}")

    def label_for(self, class_id: int) -> str:
        return self._labels.get(class_id, f"Classe inconnue ({class_id})")

    def all_labels(self) -> dict[int, str]:
        return dict(self._labels)

    def __len__(self) -> int:
        return len(self._labels)
