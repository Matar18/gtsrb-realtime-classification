"""Prétraitement des images — la partie qui doit rester alignée sur le notebook."""

import base64

import cv2
import numpy as np
import pytest

from app.core.exceptions import ImageTooLargeError, InvalidImageError
from app.infrastructure.image_loader import decode_base64_image, decode_image


def _png(largeur: int, hauteur: int, couleur=(0, 0, 255)) -> bytes:
    """Image unie ; couleur donnée en BGR, comme l'attend OpenCV à l'encodage."""
    tableau = np.full((hauteur, largeur, 3), couleur, dtype=np.uint8)
    ok, encodee = cv2.imencode(".png", tableau)
    assert ok
    return encodee.tobytes()


def test_decode_produit_la_forme_attendue():
    resultat = decode_image(_png(120, 80), taille=32, max_bytes=10**6)

    assert resultat.shape == (32, 32, 3)
    assert resultat.dtype == np.float32


def test_decode_normalise_entre_zero_et_un():
    resultat = decode_image(_png(64, 64), taille=32, max_bytes=10**6)

    assert 0.0 <= resultat.min() <= resultat.max() <= 1.0


def test_decode_convertit_bgr_en_rgb():
    """Une image encodée en bleu pur doit ressortir bleue, pas rouge.

    C'est le test qui protège contre le bug d'inversion des canaux : sans la
    conversion, le modèle verrait tous les panneaux rouges en bleu.
    """
    # (255, 0, 0) en BGR = bleu pur
    resultat = decode_image(_png(32, 32, couleur=(255, 0, 0)), taille=32, max_bytes=10**6)

    rouge, vert, bleu = resultat[16, 16]

    assert bleu == pytest.approx(1.0, abs=1e-3)
    assert rouge == pytest.approx(0.0, abs=1e-3)
    assert vert == pytest.approx(0.0, abs=1e-3)


def test_decode_refuse_un_contenu_vide():
    with pytest.raises(InvalidImageError):
        decode_image(b"", taille=32, max_bytes=10**6)


def test_decode_refuse_un_contenu_non_image():
    with pytest.raises(InvalidImageError):
        decode_image(b"bonjour", taille=32, max_bytes=10**6)


def test_decode_refuse_une_image_trop_lourde():
    with pytest.raises(ImageTooLargeError):
        decode_image(_png(64, 64), taille=32, max_bytes=10)


def test_base64_et_binaire_donnent_le_meme_resultat():
    contenu = _png(64, 64)

    depuis_binaire = decode_image(contenu, taille=32, max_bytes=10**6)
    depuis_base64 = decode_base64_image(
        base64.b64encode(contenu).decode(), taille=32, max_bytes=10**6
    )

    assert np.array_equal(depuis_binaire, depuis_base64)


def test_base64_accepte_le_prefixe_data_url():
    contenu = _png(48, 48)
    data_url = "data:image/png;base64," + base64.b64encode(contenu).decode()

    resultat = decode_base64_image(data_url, taille=32, max_bytes=10**6)

    assert resultat.shape == (32, 32, 3)
