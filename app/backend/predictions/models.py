"""
Équivalent de domain/model/Prediction.java + domain/model/PredictionSource.java.

Note de conception (reprise du code source d'origine) : l'image elle-même n'est
jamais stockée, seuls le résultat et les mesures de temps le sont — un flux
webcam produit plusieurs prédictions par seconde, stocker les images
saturerait le disque pour une valeur analytique nulle. Corollaire : seules les
prédictions source=UPLOAD sont persistées (voir predictions/services.py).
"""

import uuid

from django.db import models


class PredictionSource(models.TextChoices):
    UPLOAD = "UPLOAD", "Upload"
    WEBCAM = "WEBCAM", "Webcam"


class Prediction(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    class_id = models.IntegerField(db_column="class_id")
    label = models.CharField(max_length=120)
    confidence = models.FloatField()
    reliable = models.BooleanField()
    source = models.CharField(max_length=16, choices=PredictionSource.choices)
    inference_ms = models.FloatField(db_column="inference_ms")
    round_trip_ms = models.FloatField(db_column="round_trip_ms")
    image_name = models.CharField(
        max_length=255, null=True, blank=True, db_column="image_name"
    )
    created_at = models.DateTimeField(auto_now_add=True, db_column="created_at")

    class Meta:
        db_table = "predictions"
        indexes = [
            models.Index(fields=["-created_at"], name="idx_predictions_created_at"),
            models.Index(fields=["class_id"], name="idx_predictions_class_id"),
        ]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(class_id__gte=0) & models.Q(class_id__lte=42),
                name="chk_predictions_class_id",
            ),
            models.CheckConstraint(
                condition=models.Q(confidence__gte=0) & models.Q(confidence__lte=1),
                name="chk_predictions_confidence",
            ),
            models.CheckConstraint(
                condition=models.Q(source__in=["UPLOAD", "WEBCAM"]),
                name="chk_predictions_source",
            ),
        ]

    def __str__(self) -> str:  # pragma: no cover - confort de debug uniquement
        return f"{self.label} ({self.confidence:.2f})"
