"""Décodage et prétraitement des images reçues.

Point critique : ce prétraitement doit reproduire **exactement** celui du
notebook d'entraînement. Un écart, même minime — une interpolation
différente, un ordre de canaux inversé — dégrade silencieusement les
prédictions sans provoquer la moindre erreur. C'est la raison pour laquelle on
utilise ici OpenCV avec les mêmes réglages que dans `01_projet_dl.ipynb` :

    cv2.imread -> cv2.cvtColor(BGR -> RGB) -> cv2.resize -> / 255.0
"""

import base64
import binascii

import cv2
import numpy as np

from app.core.exceptions import ImageTooLargeError, InvalidImageError

PREFIXE_DATA_URL = "base64,"


def decode_image(contenu: bytes, taille: int, max_bytes: int) -> np.ndarray:
    """Transforme des octets d'image en tableau prêt pour le réseau.

    Args:
        contenu: octets bruts du fichier image.
        taille: côté de l'image attendue par le modèle.
        max_bytes: taille maximale acceptée.

    Returns:
        Tableau (taille, taille, 3) de float32 entre 0 et 1, en RGB.

    Raises:
        ImageTooLargeError: si le contenu dépasse la limite.
        InvalidImageError: si les octets ne forment pas une image lisible.
    """
    if not contenu:
        raise InvalidImageError("Le fichier reçu est vide.")

    if len(contenu) > max_bytes:
        raise ImageTooLargeError(
            f"Image de {len(contenu)} octets ; la limite est de {max_bytes} octets."
        )

    tampon = np.frombuffer(contenu, dtype=np.uint8)
    image = cv2.imdecode(tampon, cv2.IMREAD_COLOR)

    if image is None:
        raise InvalidImageError("Le contenu reçu n'est pas une image exploitable.")

    # OpenCV décode en BGR : sans cette conversion le modèle verrait les
    # panneaux rouges en bleu, exactement comme à l'entraînement s'il avait
    # été entraîné sans elle.
    image = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
    image = cv2.resize(image, (taille, taille))

    return image.astype(np.float32) / 255.0


def decode_base64_image(donnees: str, taille: int, max_bytes: int) -> np.ndarray:
    """Décode une image transmise en base64, éventuellement en data-URL.

    Accepte aussi bien `iVBORw0K...` que `data:image/png;base64,iVBORw0K...`,
    ce qui évite au client Angular d'avoir à découper la chaîne renvoyée par
    `canvas.toDataURL()`.
    """
    if not donnees:
        raise InvalidImageError("Aucune donnée d'image transmise.")

    if PREFIXE_DATA_URL in donnees:
        donnees = donnees.split(PREFIXE_DATA_URL, 1)[1]

    try:
        contenu = base64.b64decode(donnees, validate=True)
    except (binascii.Error, ValueError) as erreur:
        raise InvalidImageError("La chaîne transmise n'est pas du base64 valide.") from erreur

    return decode_image(contenu, taille, max_bytes)
