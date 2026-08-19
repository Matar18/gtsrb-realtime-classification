"""Endpoints de reconnaissance."""

import base64

import pytest


def test_predict_upload(client, image_png, classifieur):
    reponse = client.post(
        "/api/v1/predict",
        files={"file": ("panneau.png", image_png, "image/png")},
    )
    corps = reponse.json()

    assert reponse.status_code == 200
    assert corps["classId"] == classifieur.classe_gagnante
    assert corps["label"] == "Stop"
    assert corps["reliable"] is True
    assert corps["inferenceMs"] >= 0
    assert classifieur.appels == 1


def test_predict_renvoie_les_meilleurs_candidats(client, image_png):
    corps = client.post(
        "/api/v1/predict",
        files={"file": ("panneau.png", image_png, "image/png")},
    ).json()

    confiances = [candidat["confidence"] for candidat in corps["candidates"]]

    assert len(corps["candidates"]) == 3
    assert confiances == sorted(confiances, reverse=True)


def test_predict_refuse_un_type_non_image(client):
    reponse = client.post(
        "/api/v1/predict",
        files={"file": ("document.pdf", b"%PDF-1.4", "application/pdf")},
    )

    assert reponse.status_code == 422
    assert reponse.json()["error"]["code"] == "invalid_image"


def test_predict_refuse_un_contenu_illisible(client):
    reponse = client.post(
        "/api/v1/predict",
        files={"file": ("faux.png", b"ceci n'est pas une image", "image/png")},
    )

    assert reponse.status_code == 422
    assert reponse.json()["error"]["code"] == "invalid_image"


def test_predict_refuse_un_fichier_vide(client):
    reponse = client.post(
        "/api/v1/predict",
        files={"file": ("vide.png", b"", "image/png")},
    )

    assert reponse.status_code == 422


def test_predict_frame_base64(client, image_png, classifieur):
    reponse = client.post(
        "/api/v1/predict/frame",
        json={"image": base64.b64encode(image_png).decode()},
    )

    assert reponse.status_code == 200
    assert reponse.json()["classId"] == classifieur.classe_gagnante


def test_predict_frame_accepte_une_data_url(client, image_png):
    """Le front Angular envoie directement le résultat de canvas.toDataURL()."""
    data_url = "data:image/png;base64," + base64.b64encode(image_png).decode()

    reponse = client.post("/api/v1/predict/frame", json={"image": data_url})

    assert reponse.status_code == 200


def test_predict_frame_refuse_du_base64_invalide(client):
    reponse = client.post("/api/v1/predict/frame", json={"image": "pas du base64 !!!!"})

    assert reponse.status_code == 422
    assert reponse.json()["error"]["code"] == "invalid_image"


def test_prediction_sous_le_seuil_est_marquee_non_fiable(client, classifieur):
    """Une confiance basse doit produire reliable=false, pas une erreur."""
    classifieur.confiance = 0.31

    corps = client.post(
        "/api/v1/predict/frame",
        json={"image": base64.b64encode(_png_minimal()).decode()},
    ).json()

    assert corps["reliable"] is False
    assert corps["confidence"] == pytest.approx(0.31, abs=1e-3)


def test_classes_liste_les_43_panneaux(client):
    corps = client.get("/api/v1/classes").json()

    assert len(corps) == 43
    assert corps[0] == {"classId": 0, "label": "Limitation à 20 km/h"}
    assert corps[14]["label"] == "Stop"


def test_predict_indisponible_sans_modele(client_sans_modele, image_png):
    reponse = client_sans_modele.post(
        "/api/v1/predict",
        files={"file": ("panneau.png", image_png, "image/png")},
    )

    assert reponse.status_code == 503
    assert reponse.json()["error"]["code"] == "model_not_ready"


def _png_minimal() -> bytes:
    import cv2
    import numpy as np

    ok, encodee = cv2.imencode(".png", np.zeros((32, 32, 3), dtype=np.uint8))
    assert ok
    return encodee.tobytes()
