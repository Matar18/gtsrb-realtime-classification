"""Contrats d'entrée et de sortie de l'API.

Ces modèles sont volontairement distincts des entités du domaine : ils
constituent la surface publique du service et ne doivent pas changer parce
qu'une structure interne évolue. C'est aussi ce que consommera OpenFeign côté
Spring Boot, via le schéma OpenAPI généré à partir d'eux.
"""

from pydantic import BaseModel, ConfigDict, Field


class ClassScoreOut(BaseModel):
    """Score attribué à une classe."""

    model_config = ConfigDict(
        populate_by_name=True,
        json_schema_extra={"example": {"classId": 14, "label": "Stop", "confidence": 0.987}},
    )

    class_id: int = Field(alias="classId", description="Numéro de la classe, de 0 à 42.")
    label: str = Field(description="Nom du panneau en français.")
    confidence: float = Field(ge=0.0, le=1.0, description="Probabilité entre 0 et 1.")


class PredictionResponse(BaseModel):
    """Résultat d'une reconnaissance."""

    model_config = ConfigDict(populate_by_name=True)

    class_id: int = Field(alias="classId")
    label: str
    confidence: float = Field(ge=0.0, le=1.0)
    reliable: bool = Field(
        description="Faux si la confiance est sous le seuil : l'appelant doit s'abstenir."
    )
    threshold: float = Field(description="Seuil de fiabilité appliqué.")
    candidates: list[ClassScoreOut] = Field(
        description="Classes les plus probables, par ordre décroissant."
    )
    inference_ms: float = Field(
        alias="inferenceMs", description="Temps d'inférence pur, en millisecondes."
    )


class FrameRequest(BaseModel):
    """Image d'un flux vidéo, transmise en base64."""

    model_config = ConfigDict(
        json_schema_extra={"example": {"image": "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ..."}}
    )

    image: str = Field(
        min_length=16,
        description="Image encodée en base64. Le préfixe data-URL est accepté.",
    )


class ClassOut(BaseModel):
    """Une classe du référentiel."""

    model_config = ConfigDict(populate_by_name=True)

    class_id: int = Field(alias="classId")
    label: str


class HealthResponse(BaseModel):
    """État de santé du service."""

    status: str = Field(description="'ok' si le service accepte du trafic.")
    version: str
    environment: str


class ModelInfoResponse(BaseModel):
    """Description du modèle servi."""

    model_config = ConfigDict(populate_by_name=True, protected_namespaces=())

    name: str
    format: str
    input_shape: list[int] = Field(alias="inputShape")
    input_dtype: str = Field(alias="inputDtype")
    size_bytes: int = Field(alias="sizeBytes")
    num_classes: int = Field(alias="numClasses")
    confidence_threshold: float = Field(alias="confidenceThreshold")


class ErrorDetail(BaseModel):
    code: str
    message: str


class ErrorResponse(BaseModel):
    """Format unique de toutes les erreurs renvoyées par le service."""

    error: ErrorDetail
