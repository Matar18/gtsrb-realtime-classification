"""
Équivalent de PredictionRepositoryTest.java : agrégations réelles en base.
"""

import pytest
from django.utils import timezone

from predictions import services
from predictions.models import Prediction, PredictionSource

pytestmark = pytest.mark.django_db


def _creer(class_id, label, confidence, reliable):
    return Prediction.objects.create(
        class_id=class_id,
        label=label,
        confidence=confidence,
        reliable=reliable,
        source=PredictionSource.UPLOAD,
        inference_ms=0.3,
        round_trip_ms=4.0,
    )


@pytest.fixture
def jeu_de_donnees():
    _creer(14, "Stop", 0.99, True)
    _creer(14, "Stop", 0.95, True)
    _creer(1, "Limitation à 30 km/h", 0.55, False)


def test_comptage_par_classe_trie_par_frequence(jeu_de_donnees):
    stats = services.get_stats()
    by_class = stats["byClass"]

    assert by_class[0]["classId"] == 14
    assert by_class[0]["count"] == 2
    assert by_class[0]["averageConfidence"] == pytest.approx(0.97, abs=0.001)


def test_comptage_des_non_fiables(jeu_de_donnees):
    assert Prediction.objects.filter(reliable=False).count() == 1


def test_moyennes_globales(jeu_de_donnees):
    stats = services.get_stats()

    assert stats["averageInferenceMs"] == pytest.approx(0.3, abs=0.001)
    assert stats["averageRoundTripMs"] == pytest.approx(4.0, abs=0.001)
    assert stats["averageConfidence"] == pytest.approx(0.83, abs=0.001)


def test_fenetre_24h(jeu_de_donnees):
    stats = services.get_stats()
    assert stats["last24h"] == 3


def test_horodatage_automatique(jeu_de_donnees):
    for prediction in Prediction.objects.all():
        assert prediction.created_at is not None
        assert prediction.created_at <= timezone.now()
