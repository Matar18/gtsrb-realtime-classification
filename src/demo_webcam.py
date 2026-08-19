"""
Démonstrateur temps réel — reconnaissance de panneaux sur flux webcam.

Prouve que la chaîne complète tient la contrainte temps réel, avant même le
développement du front Angular. Affiche en continu la classe reconnue, la
confiance, la latence par image et les FPS réellement mesurés.

    python src/demo_webcam.py
    python src/demo_webcam.py --modele models/modele_cnn_quantifie.tflite
    python src/demo_webcam.py --camera 1 --seuil 0.80
    python src/demo_webcam.py --video chemin/vers/sequence.mp4

Touches :
    q ou Échap   quitter proprement
    e            enregistrer une capture dans reports/figures/
    p            mettre en pause

Conception
----------
Trois décisions méritent explication.

**La zone d'intérêt.** Le modèle classe un panneau déjà cadré ; il ne sait pas le
localiser dans une scène. On affiche donc un cadre au centre de l'image et on ne
classe que son contenu. C'est une limite assumée du projet, pas un raccourci :
sans détecteur en amont, la classification d'une scène entière n'aurait aucun
sens. L'utilisateur présente le panneau dans le cadre.

**Le seuil d'abstention.** En dessous du seuil, l'outil affiche « incertain »
plutôt qu'une classe. C'est le comportement attendu d'un système d'aide à la
conduite : mieux vaut ne rien annoncer qu'annoncer une limitation erronée.

**La mesure des FPS.** Deux chiffres distincts sont affichés. La latence de
traitement mesure le prétraitement plus l'inférence. Les FPS mesurent la cadence
réelle de la boucle, capture et affichage compris. Le second est toujours plus
bas que 1000 / latence : c'est la caméra qui impose son rythme, pas le modèle.
"""

import argparse
import json
import sys
import time
from collections import deque
from pathlib import Path

import cv2
import numpy as np

RACINE = Path(__file__).resolve().parent.parent
DOSSIER_MODELES = RACINE / "models"
DOSSIER_FIGURES = RACINE / "reports" / "figures"

# Ordre de préférence : le modèle le plus léger d'abord.
MODELES_PAR_DEFAUT = [
    DOSSIER_MODELES / "cnn_int8.tflite",
    DOSSIER_MODELES / "modele_cnn_quantifie.tflite",
    DOSSIER_MODELES / "cnn_dynamique.tflite",
    DOSSIER_MODELES / "modele_cnn_float32.tflite",
]

VERT = (0, 180, 0)
ROUGE = (0, 0, 200)
GRIS = (150, 150, 150)
BLANC = (255, 255, 255)
NOIR = (0, 0, 0)


# ---------------------------------------------------------------------------
# Modèle
# ---------------------------------------------------------------------------

def charger_interpreteur(chemin):
    """Charge un modèle TensorFlow Lite, avec le moteur le plus léger disponible."""
    try:
        from ai_edge_litert.interpreter import Interpreter
    except ImportError:
        try:
            from tflite_runtime.interpreter import Interpreter
        except ImportError:
            try:
                import tensorflow as tf
                Interpreter = tf.lite.Interpreter
            except ImportError:
                sys.exit(
                    "Aucun moteur TensorFlow Lite trouvé.\n"
                    "Installez-en un : pip install ai-edge-litert"
                )

    interpreteur = Interpreter(model_path=str(chemin))
    interpreteur.allocate_tensors()
    return interpreteur


class Reconnaisseur:
    """Encapsule le modèle et son prétraitement."""

    def __init__(self, chemin_modele, chemin_classes, seuil):
        self.interpreteur = charger_interpreteur(chemin_modele)
        self.entree = self.interpreteur.get_input_details()[0]
        self.sortie = self.interpreteur.get_output_details()[0]

        self.taille = int(self.entree["shape"][1])
        self.quantifie = self.entree["dtype"] == np.int8
        self.seuil = seuil

        with open(chemin_classes, encoding="utf-8") as fichier:
            self.classes = {int(k): v for k, v in json.load(fichier).items()}

        self.nom_modele = Path(chemin_modele).name
        self._chauffer()

    def _chauffer(self, passages=5):
        """La première inférence est toujours la plus lente : on la consomme ici."""
        factice = np.zeros((self.taille, self.taille, 3), dtype=np.uint8)
        for _ in range(passages):
            self.reconnaitre(factice)

    def reconnaitre(self, imagette_bgr):
        """Classe une imagette BGR. Renvoie (classe, nom, confiance, ms_prétrait, ms_inférence)."""
        debut = time.perf_counter()

        image = cv2.cvtColor(imagette_bgr, cv2.COLOR_BGR2RGB)
        image = cv2.resize(image, (self.taille, self.taille))
        lot = image.astype(np.float32)[None, ...] / 255.0

        if self.quantifie:
            echelle, zero = self.entree["quantization"]
            lot = np.clip(np.round(lot / echelle + zero), -128, 127).astype(np.int8)
        else:
            lot = lot.astype(self.entree["dtype"])

        milieu = time.perf_counter()

        self.interpreteur.set_tensor(self.entree["index"], lot)
        self.interpreteur.invoke()
        scores = self.interpreteur.get_tensor(self.sortie["index"])[0]

        if self.sortie["dtype"] == np.int8:
            echelle_s, zero_s = self.sortie["quantization"]
            scores = (scores.astype(np.float32) - zero_s) * echelle_s

        fin = time.perf_counter()

        classe = int(scores.argmax())
        return (
            classe,
            self.classes.get(classe, f"Classe {classe}"),
            float(scores[classe]),
            (milieu - debut) * 1000,
            (fin - milieu) * 1000,
        )


# ---------------------------------------------------------------------------
# Affichage
# ---------------------------------------------------------------------------

def texte(image, contenu, position, couleur=BLANC, echelle=0.6, epaisseur=2):
    """Écrit du texte avec un contour noir, lisible sur tout arrière-plan."""
    cv2.putText(image, contenu, position, cv2.FONT_HERSHEY_SIMPLEX, echelle,
                NOIR, epaisseur + 2, cv2.LINE_AA)
    cv2.putText(image, contenu, position, cv2.FONT_HERSHEY_SIMPLEX, echelle,
                couleur, epaisseur, cv2.LINE_AA)


def dessiner_bandeau(image, lignes, hauteur_ligne=26):
    """Bandeau semi-transparent en haut de l'image."""
    hauteur = 14 + hauteur_ligne * len(lignes)
    calque = image.copy()
    cv2.rectangle(calque, (0, 0), (image.shape[1], hauteur), NOIR, -1)
    cv2.addWeighted(calque, 0.55, image, 0.45, 0, image)

    for rang, (contenu, couleur, echelle) in enumerate(lignes):
        texte(image, contenu, (14, 26 + rang * hauteur_ligne), couleur, echelle)


def calculer_zone(largeur, hauteur, proportion=0.45):
    """Carré centré occupant une fraction du plus petit côté."""
    cote = int(min(largeur, hauteur) * proportion)
    x = (largeur - cote) // 2
    y = (hauteur - cote) // 2
    return x, y, cote


# ---------------------------------------------------------------------------
# Boucle principale
# ---------------------------------------------------------------------------

def executer(arguments):
    if arguments.modele:
        chemin_modele = Path(arguments.modele)
        if not chemin_modele.exists():
            sys.exit(f"Modèle introuvable : {chemin_modele}")
    else:
        chemin_modele = next((c for c in MODELES_PAR_DEFAUT if c.exists()), None)
        if chemin_modele is None:
            sys.exit(
                "Aucun modèle TensorFlow Lite dans models/.\n"
                "Exécutez d'abord notebooks/01_projet_dl.ipynb."
            )

    chemin_classes = DOSSIER_MODELES / "classes.json"
    if not chemin_classes.exists():
        sys.exit(f"Fichier de classes introuvable : {chemin_classes}")

    reconnaisseur = Reconnaisseur(chemin_modele, chemin_classes, arguments.seuil)

    source = arguments.video if arguments.video else arguments.camera
    capture = cv2.VideoCapture(source)

    if not capture.isOpened():
        sys.exit(
            f"Impossible d'ouvrir la source vidéo ({source}).\n"
            "Vérifiez que la caméra n'est pas déjà utilisée, ou essayez --camera 1."
        )

    print(f"Modèle  : {reconnaisseur.nom_modele} "
          f"(entrée {reconnaisseur.taille}x{reconnaisseur.taille}, "
          f"{'int8' if reconnaisseur.quantifie else 'float32'})")
    print(f"Seuil   : {arguments.seuil:.0%}")
    print("Touches : q pour quitter, e pour enregistrer une capture, p pour pause\n")

    # Fenêtres glissantes : les FPS instantanés sont trop instables pour être lus.
    fenetre_fps = deque(maxlen=30)
    fenetre_latence = deque(maxlen=30)

    en_pause = False
    captures = 0
    derniere_image = None
    instant_precedent = time.perf_counter()

    try:
        while True:
            if not en_pause:
                lu, image = capture.read()
                if not lu:
                    print("Fin du flux vidéo.")
                    break
                derniere_image = image
            else:
                image = derniere_image.copy()

            hauteur, largeur = image.shape[:2]
            x, y, cote = calculer_zone(largeur, hauteur, arguments.zone)

            imagette = image[y:y + cote, x:x + cote]
            classe, nom, confiance, ms_pre, ms_inf = reconnaisseur.reconnaitre(imagette)

            fiable = confiance >= arguments.seuil
            couleur = VERT if fiable else ROUGE

            if not en_pause:
                maintenant = time.perf_counter()
                fenetre_fps.append(1.0 / max(maintenant - instant_precedent, 1e-6))
                instant_precedent = maintenant
                fenetre_latence.append(ms_pre + ms_inf)

            fps = np.mean(fenetre_fps) if fenetre_fps else 0.0
            latence = np.mean(fenetre_latence) if fenetre_latence else 0.0

            cv2.rectangle(image, (x, y), (x + cote, y + cote), couleur, 2)

            dessiner_bandeau(image, [
                (nom if fiable else "Incertain — présentez le panneau dans le cadre",
                 couleur if fiable else GRIS, 0.75),
                (f"Confiance {confiance:.0%}   |   seuil {arguments.seuil:.0%}",
                 BLANC, 0.55),
                (f"Latence {latence:.2f} ms  (prétrait. {ms_pre:.2f} + inférence {ms_inf:.2f})"
                 f"   |   {fps:.1f} FPS", BLANC, 0.55),
                (f"{reconnaisseur.nom_modele}"
                 + ("   [PAUSE]" if en_pause else ""), GRIS, 0.5),
            ])

            texte(image, "q quitter   e capturer   p pause",
                  (14, hauteur - 14), GRIS, 0.5, 1)

            cv2.imshow("Reconnaissance de panneaux — GTSRB", image)

            touche = cv2.waitKey(1) & 0xFF

            if touche in (ord("q"), 27):
                break

            if touche == ord("p"):
                en_pause = not en_pause

            if touche == ord("e"):
                DOSSIER_FIGURES.mkdir(parents=True, exist_ok=True)
                captures += 1
                chemin = DOSSIER_FIGURES / f"demo_webcam_{captures:02d}.png"
                cv2.imwrite(str(chemin), image)
                print(f"Capture enregistrée : {chemin.relative_to(RACINE)}")

    except KeyboardInterrupt:
        print("\nInterruption clavier.")

    finally:
        # Libération systématique : sans cela, la caméra reste verrouillée et
        # le prochain lancement échoue sans message clair.
        capture.release()
        cv2.destroyAllWindows()

        if fenetre_latence:
            print(f"\nLatence moyenne de traitement : {np.mean(fenetre_latence):.2f} ms")
            print(f"Cadence moyenne observée      : {np.mean(fenetre_fps):.1f} FPS")
        if captures:
            print(f"{captures} capture(s) dans reports/figures/")


def analyser_arguments():
    analyseur = argparse.ArgumentParser(
        description="Reconnaissance de panneaux de signalisation en temps réel.",
        formatter_class=argparse.RawDescriptionHelpFormatter,
    )
    analyseur.add_argument("--modele", help="Chemin d'un fichier .tflite.")
    analyseur.add_argument("--camera", type=int, default=0,
                           help="Indice de la caméra (défaut : 0).")
    analyseur.add_argument("--video", help="Fichier vidéo à traiter au lieu de la caméra.")
    analyseur.add_argument("--seuil", type=float, default=0.70,
                           help="Seuil d'abstention, entre 0 et 1 (défaut : 0.70).")
    analyseur.add_argument("--zone", type=float, default=0.45,
                           help="Taille du cadre central, en fraction (défaut : 0.45).")
    return analyseur.parse_args()


if __name__ == "__main__":
    executer(analyser_arguments())
