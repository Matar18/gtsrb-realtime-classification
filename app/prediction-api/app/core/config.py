"""Configuration de l'application, chargée depuis l'environnement.

On suit le principe 12-factor : aucune valeur d'environnement n'est écrite en
dur dans le code. Les réglages sont lus une seule fois et mis en cache.
"""

from functools import lru_cache
from pathlib import Path

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

# prediction-api/app/core/config.py -> remonter jusqu'à la racine du projet
RACINE_SERVICE = Path(__file__).resolve().parents[2]
RACINE_PROJET = RACINE_SERVICE.parents[1]


class Settings(BaseSettings):
    """Réglages du service de prédiction."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        protected_namespaces=(),
    )

    # --- Identité du service ---------------------------------------------
    app_name: str = "API de reconnaissance de panneaux"
    app_version: str = "1.0.0"
    environment: str = Field(default="development")
    debug: bool = Field(default=False)

    # --- Modèle ----------------------------------------------------------
    model_path: Path = Field(
        default=RACINE_PROJET / "models" / "modele_cnn_quantifie.tflite",
        description="Chemin du modèle TensorFlow Lite servi.",
    )
    image_size: int = Field(default=32, description="Côté de l'image attendue par le réseau.")
    confidence_threshold: float = Field(
        default=0.70,
        ge=0.0,
        le=1.0,
        description="En dessous de ce seuil, la prédiction est marquée non fiable.",
    )
    top_k: int = Field(default=3, ge=1, le=43, description="Nombre de classes retournées.")

    # --- Limites d'entrée ------------------------------------------------
    max_upload_bytes: int = Field(default=5 * 1024 * 1024)
    allowed_content_types: tuple[str, ...] = ("image/png", "image/jpeg", "image/webp", "image/bmp")

    # --- Sécurité et réseau ----------------------------------------------
    api_key: str | None = Field(
        default=None,
        description="Si renseignée, chaque requête doit porter l'en-tête X-API-Key.",
    )

    @field_validator("api_key", mode="after")
    @classmethod
    def _cle_vide_vaut_absente(cls, valeur: str | None) -> str | None:
        """Une clé vide désactive le contrôle, comme une clé absente.

        Docker Compose écrit ``API_KEY=`` quand la variable n'est pas définie :
        l'idiome ``${PREDICTION_API_KEY:-}`` produit une chaîne vide, non une
        variable absente. Sans cette normalisation, api_key vaut '' — qui n'est
        pas None — le contrôle s'active, et aucun appelant ne peut plus
        satisfaire une clé que personne ne connaît. Tout le service répond 401.
        """
        return valeur.strip() or None if valeur is not None else None
    cors_origins: tuple[str, ...] = ("http://localhost:4200", "http://localhost:8080")

    # --- Journalisation --------------------------------------------------
    log_level: str = Field(default="INFO")

    @property
    def classes_path(self) -> Path:
        """Fichier de référence des 43 classes, embarqué dans le service."""
        return RACINE_SERVICE / "app" / "resources" / "classes.json"


@lru_cache
def get_settings() -> Settings:
    """Renvoie les réglages, chargés une seule fois pour toute la durée de vie."""
    return Settings()
