"""
Télécharge les articles de la bibliographie dans reports/references/articles/.

    python reports/references/telecharger_articles.py

Ne télécharge que les versions **librement accessibles** : préprints arXiv et
copies déposées par les auteurs sur leurs pages institutionnelles. Les articles
sous abonnement ne sont pas récupérés — le script indique alors où les obtenir.

Le script est idempotent : un fichier déjà présent n'est pas retéléchargé.
"""

import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

DOSSIER = Path(__file__).resolve().parent / "articles"

# En-tête explicite : certains serveurs refusent les requêtes sans User-Agent.
AGENT = "projet-gtsrb-ism/1.0 (usage academique)"

# (numéro, nom de fichier, URL, note)
# L'URL est None lorsque l'article n'est pas librement accessible.
ARTICLES = [
    (
        "01", "01_Stallkamp_2012_GTSRB_benchmark.pdf", None,
        "Neural Networks 32, 323-332 — Elsevier, accès payant. "
        "Cherchez « Man vs. computer traffic sign » sur Google Scholar : "
        "une copie déposée par les auteurs circule.",
    ),
    (
        "02", "02_Ciresan_2012_multi_column_dnn.pdf",
        "https://people.idsia.ch/~juergen/nn2012traffic.pdf",
        "Copie déposée par Schmidhuber sur sa page IDSIA.",
    ),
    (
        "03", "03_Sermanet_LeCun_2011_multi_scale.pdf",
        "https://sermanet.github.io/papers/sermanet-ijcnn-11.pdf",
        "Copie déposée par Sermanet sur sa page.",
    ),
    (
        "04", "04_Howard_2017_MobileNets.pdf",
        "https://arxiv.org/pdf/1704.04861",
        "Préprint arXiv — identique à la version publiée.",
    ),
    (
        "05", "05_Sandler_2018_MobileNetV2.pdf",
        "https://arxiv.org/pdf/1801.04381",
        "Préprint arXiv de la version CVPR 2018.",
    ),
    (
        "06", "06_Jacob_2018_quantization.pdf",
        "https://arxiv.org/pdf/1712.05877",
        "Préprint arXiv de la version CVPR 2018.",
    ),
    (
        "07", "07_Hinton_2015_distillation.pdf",
        "https://arxiv.org/pdf/1503.02531",
        "Préprint arXiv — l'article n'a jamais eu d'autre forme publiée.",
    ),
    (
        "08", "08_Selvaraju_2017_GradCAM.pdf",
        "https://arxiv.org/pdf/1610.02391",
        "Préprint arXiv de la version ICCV 2017.",
    ),
    (
        "09", "09_Eykholt_2018_physical_attacks.pdf",
        "https://arxiv.org/pdf/1707.08945",
        "Préprint arXiv de la version CVPR 2018. Identifiant vérifié. "
        "Le préprint s'intitule « ... on Deep Learning Models » ; "
        "la version CVPR, citée dans le mémoire, dit « ... Visual Classification ».",
    ),
    (
        "10", "10_Youssouf_2022_classification_detection.pdf", None,
        "Déjà présent dans le dossier — Heliyon, libre accès.",
    ),
    (
        "11", "11_Zhang_2024_lightweight_network.pdf", None,
        "Déjà présent dans le dossier — Springer, libre accès (CC BY).",
    ),
]


def telecharger(url: str, destination: Path) -> tuple[bool, str]:
    """Télécharge un fichier. Renvoie (succès, message)."""
    requete = urllib.request.Request(url, headers={"User-Agent": AGENT})

    try:
        with urllib.request.urlopen(requete, timeout=60) as reponse:
            contenu = reponse.read()
    except urllib.error.HTTPError as erreur:
        return False, f"HTTP {erreur.code}"
    except urllib.error.URLError as erreur:
        return False, f"réseau : {erreur.reason}"
    except Exception as erreur:                       # noqa: BLE001
        return False, f"{type(erreur).__name__}"

    # Un serveur qui renvoie une page d'erreur en HTML produirait un « PDF »
    # illisible. On vérifie la signature avant d'écrire quoi que ce soit.
    if not contenu.startswith(b"%PDF"):
        return False, "la réponse n'est pas un PDF"

    destination.write_bytes(contenu)
    return True, f"{len(contenu) / 1024:.0f} Ko"


def main() -> int:
    DOSSIER.mkdir(parents=True, exist_ok=True)

    recuperes, deja_la, manquants = 0, 0, []

    for numero, nom, url, note in ARTICLES:
        destination = DOSSIER / nom

        if destination.exists():
            print(f"  [{numero}] déjà présent   {nom}")
            deja_la += 1
            continue

        if url is None:
            print(f"  [{numero}] à récupérer    {nom}")
            print(f"           {note}")
            manquants.append((numero, nom, note))
            continue

        ok, detail = telecharger(url, destination)

        if ok:
            print(f"  [{numero}] téléchargé     {nom}  ({detail})")
            recuperes += 1
        else:
            print(f"  [{numero}] ÉCHEC          {nom}  — {detail}")
            print(f"           {url}")
            manquants.append((numero, nom, note))

        time.sleep(1)   # on ne martèle pas les serveurs

    print()
    print(f"{deja_la} déjà présents · {recuperes} téléchargés · {len(manquants)} à traiter à la main")

    if manquants:
        print("\nÀ récupérer manuellement :")
        for numero, nom, note in manquants:
            print(f"  [{numero}] {nom}\n       {note}")

    return 0 if not manquants else 1


if __name__ == "__main__":
    sys.exit(main())
