"""Sondes de supervision."""


def test_health_repond_toujours(client_sans_modele):
    """La vivacité ne doit pas dépendre du modèle."""
    reponse = client_sans_modele.get("/api/v1/health")

    assert reponse.status_code == 200
    assert reponse.json()["status"] == "ok"


def test_ready_echoue_sans_modele(client_sans_modele):
    """Sans modèle, le service doit se déclarer indisponible, pas en bonne santé."""
    reponse = client_sans_modele.get("/api/v1/ready")

    assert reponse.status_code == 503
    assert reponse.json()["error"]["code"] == "model_not_ready"


def test_ready_ok_avec_modele(client):
    reponse = client.get("/api/v1/ready")

    assert reponse.status_code == 200
    assert reponse.json()["status"] == "ready"


def test_info_decrit_le_modele(client):
    reponse = client.get("/api/v1/info")
    corps = reponse.json()

    assert reponse.status_code == 200
    assert corps["numClasses"] == 43
    assert corps["inputShape"] == [1, 32, 32, 3]
    assert 0.0 <= corps["confidenceThreshold"] <= 1.0


def test_entete_de_duree_present(client):
    """Le middleware doit exposer le temps de traitement complet."""
    reponse = client.get("/api/v1/health")

    assert "X-Process-Time-Ms" in reponse.headers
    assert float(reponse.headers["X-Process-Time-Ms"]) >= 0
