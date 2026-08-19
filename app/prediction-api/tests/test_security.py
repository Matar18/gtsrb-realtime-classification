"""Contrôle d'accès par clé d'API.

Ces tests existent à cause d'une panne réelle. Docker Compose écrit
``API_KEY=`` quand la variable n'est pas définie — l'idiome
``${PREDICTION_API_KEY:-}`` produit une chaîne vide, non une variable absente.
Le garde testait ``settings.api_key is None`` : la chaîne vide passait le test,
le contrôle s'activait, et le service répondait 401 à toute requête, y compris
à celles du backend. Le symptôme visible était un « Le service de prédiction a
renvoyé une erreur » dans le navigateur, à trois couches de sa cause.

Aucun test ne couvrait ce chemin, d'où sa découverte en production.
"""

import base64

import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings, get_settings
from app.core.security import require_api_key
from app.domain.ports import SignClassifier
from app.infrastructure.label_repository import JsonLabelRepository
from app.main import create_app
from app.services.prediction_service import PredictionService


@pytest.fixture(autouse=True)
def _vider_le_cache():
    """get_settings est mis en cache : sans purge, le premier test fige la clé."""
    get_settings.cache_clear()
    yield
    get_settings.cache_clear()


# --- Normalisation de la clé -----------------------------------------------


@pytest.mark.parametrize(
    "valeur, attendu",
    [
        (None, None),          # variable absente — développement local
        ("", None),            # Docker Compose sans PREDICTION_API_KEY
        ("   ", None),         # variable renseignée avec des espaces
        ("secret", "secret"),  # clé réelle
        ("  secret  ", "secret"),
    ],
)
def test_cle_vide_equivaut_a_absente(monkeypatch, valeur, attendu):
    if valeur is None:
        monkeypatch.delenv("API_KEY", raising=False)
    else:
        monkeypatch.setenv("API_KEY", valeur)

    assert Settings().api_key == attendu


# --- Comportement du garde --------------------------------------------------


async def _appeler_garde(cle_configuree: str | None, cle_fournie: str | None):
    reglages = Settings(api_key=cle_configuree)
    return await require_api_key(cle_fournie=cle_fournie, settings=reglages)


@pytest.mark.anyio
@pytest.mark.parametrize("cle_configuree", [None, "", "   "])
async def test_sans_cle_configuree_tout_passe(cle_configuree):
    """Le mode par défaut : aucun contrôle, y compris sans en-tête."""
    assert await _appeler_garde(cle_configuree, None) is None


@pytest.mark.anyio
async def test_cle_configuree_et_correcte(monkeypatch):
    assert await _appeler_garde("secret", "secret") is None


@pytest.mark.anyio
@pytest.mark.parametrize("cle_fournie", [None, "", "mauvaise"])
async def test_cle_configuree_et_incorrecte(cle_fournie):
    """Le contrôle reste bien actif quand une vraie clé est définie."""
    from fastapi import HTTPException

    with pytest.raises(HTTPException) as erreur:
        await _appeler_garde("secret", cle_fournie)

    assert erreur.value.status_code == 401
    assert erreur.value.detail["code"] == "invalid_api_key"


# --- De bout en bout, à travers une vraie requête ---------------------------


def _client(classifieur: SignClassifier) -> TestClient:
    reglages = get_settings()
    application = create_app()
    client = TestClient(application)
    client.__enter__()
    client.app.state.prediction_service = PredictionService(
        classifier=classifieur,
        labels=JsonLabelRepository(reglages.classes_path),
        image_size=reglages.image_size,
        confidence_threshold=reglages.confidence_threshold,
        top_k=reglages.top_k,
        max_upload_bytes=reglages.max_upload_bytes,
    )
    return client


def test_requete_acceptee_quand_la_cle_est_vide(monkeypatch, classifieur, image_png):
    """La régression elle-même : API_KEY vide ne doit pas fermer le service.

    On vérifie le code 200 et la forme de la réponse, pas la classe prédite :
    le cycle de vie de l'application recharge le vrai modèle au démarrage du
    client, et c'est lui qui répond. Ce qui compte ici est que la requête
    traverse le garde — elle recevait un 401 avant le correctif.
    """
    monkeypatch.setenv("API_KEY", "")
    get_settings.cache_clear()

    client = _client(classifieur)
    try:
        reponse = client.post(
            "/api/v1/predict/frame",
            json={"image": base64.b64encode(image_png).decode()},
        )
    finally:
        client.__exit__(None, None, None)

    assert reponse.status_code == 200, reponse.text
    assert set(reponse.json()) >= {"classId", "label", "confidence", "reliable"}


def test_requete_refusee_quand_une_vraie_cle_est_exigee(monkeypatch, classifieur, image_png):
    """Le pendant du test précédent : le contrôle protège toujours."""
    monkeypatch.setenv("API_KEY", "secret")
    get_settings.cache_clear()

    client = _client(classifieur)
    try:
        reponse = client.post(
            "/api/v1/predict/frame",
            json={"image": base64.b64encode(image_png).decode()},
        )
    finally:
        client.__exit__(None, None, None)

    assert reponse.status_code == 401
    assert reponse.json()["detail"]["code"] == "invalid_api_key"
