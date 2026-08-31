"""
Sérialiseurs — équivalent des DTO web/dto/*.java (contrat exposé au front) et
de la validation Bean Validation de FrameRequest.java.
"""

from rest_framework import serializers

from .models import Prediction


class ClassScoreSerializer(serializers.Serializer):
    """Équivalent de ClassScoreResponse.java.

    Les candidats proviennent tels quels de la réponse JSON de FastAPI (déjà
    en camelCase : {"classId", "label", "confidence"}) — pas de renommage de
    clé ici, contrairement à PredictionSerializer qui lit un dict interne en
    snake_case.
    """

    classId = serializers.IntegerField()
    label = serializers.CharField()
    confidence = serializers.FloatField()


class PredictionSerializer(serializers.Serializer):
    """Équivalent de PredictionResponse.java (contrat exposé au front Angular/React)."""

    id = serializers.UUIDField(allow_null=True)
    classId = serializers.IntegerField(source="class_id")
    label = serializers.CharField()
    confidence = serializers.FloatField()
    reliable = serializers.BooleanField()
    candidates = ClassScoreSerializer(many=True)
    inferenceMs = serializers.FloatField(source="inference_ms")
    roundTripMs = serializers.FloatField(source="round_trip_ms")
    source = serializers.CharField()
    createdAt = serializers.DateTimeField(source="created_at")


class PredictionModelSerializer(serializers.ModelSerializer):
    """Sérialisation d'une entité Prediction relue depuis la base (Historique).

    Important, comme côté Java (PredictionMapper avec
    @Mapping(target="candidates", ignore=true)) : une prédiction relue depuis
    la base n'a jamais de `candidates` — l'entité stockée ne conserve pas les
    scores candidats bruts de FastAPI ; seule la réponse immédiate d'un
    POST /predictions (juste après l'inférence) les porte.
    """

    classId = serializers.IntegerField(source="class_id")
    inferenceMs = serializers.FloatField(source="inference_ms")
    roundTripMs = serializers.FloatField(source="round_trip_ms")
    createdAt = serializers.DateTimeField(source="created_at")
    candidates = serializers.SerializerMethodField()

    class Meta:
        model = Prediction
        fields = [
            "id",
            "classId",
            "label",
            "confidence",
            "reliable",
            "candidates",
            "inferenceMs",
            "roundTripMs",
            "source",
            "createdAt",
        ]

    def get_candidates(self, obj) -> list:
        return []


class ClassStatsSerializer(serializers.Serializer):
    """Équivalent de ClassStatsResponse.java."""

    classId = serializers.IntegerField()
    label = serializers.CharField()
    count = serializers.IntegerField()
    averageConfidence = serializers.FloatField(allow_null=True)


class StatsSerializer(serializers.Serializer):
    """Équivalent de PredictionStatsResponse.java."""

    total = serializers.IntegerField()
    last24h = serializers.IntegerField()
    unreliableCount = serializers.IntegerField()
    unreliableRate = serializers.FloatField()
    averageConfidence = serializers.FloatField(allow_null=True)
    averageInferenceMs = serializers.FloatField(allow_null=True)
    averageRoundTripMs = serializers.FloatField(allow_null=True)
    byClass = ClassStatsSerializer(many=True)


class TrafficSignClassSerializer(serializers.Serializer):
    """Équivalent de TrafficSignClassResponse.java."""

    classId = serializers.IntegerField()
    label = serializers.CharField()


class FrameRequestSerializer(serializers.Serializer):
    """Équivalent de FrameRequest.java (@NotBlank, @Size(min=16, max=10_000_000)).

    Les messages d'erreur sont volontairement identiques au texte français
    d'origine, pour que le front affiche exactement le même message.
    """

    image = serializers.CharField(
        allow_blank=False,
        min_length=16,
        max_length=10_000_000,
        error_messages={
            "blank": "L'image est obligatoire.",
            "required": "L'image est obligatoire.",
            "min_length": "Taille d'image invalide.",
            "max_length": "Taille d'image invalide.",
        },
    )
