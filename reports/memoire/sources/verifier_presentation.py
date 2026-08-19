"""
Détecte les cadres de texte qui se chevauchent dans la présentation.

    node generer_presentation.js
    python verifier_presentation.py

pptxgenjs place chaque bloc à des coordonnées absolues et ne vérifie rien : un
texte trop long déborde de sa boîte et passe sous le voisin, sans erreur ni
avertissement. Le défaut ne se voit qu'à l'ouverture du fichier — ou pas du
tout, si l'on ne relit pas les vingt diapositives une par une.

Le seuil ignore les contacts de quelques centièmes de pouce : la mise en page
fait volontairement se toucher certains éléments, comme les flèches du schéma
d'architecture ou les grands chiffres et leurs étiquettes.
"""

import re
import sys
import zipfile
from pathlib import Path
from xml.etree import ElementTree as ET

MEMOIRE = Path(__file__).resolve().parent.parent
PPTX = MEMOIRE / "Presentation_soutenance.pptx"

NS = {
    "a": "http://schemas.openxmlformats.org/drawingml/2006/main",
    "p": "http://schemas.openxmlformats.org/presentationml/2006/main",
}
EMU = 914400          # unités OpenXML par pouce
SEUIL = 0.10          # pouces — en deçà, on considère que les blocs se touchent


def hauteur_utile(forme, hauteur_boite: float) -> float:
    """Hauteur à comparer : celle de la boîte déclarée, sauf pour les grands chiffres.

    On garde délibérément la boîte déclarée dans le cas général. Estimer la
    hauteur réelle du texte a été tenté : cela faisait taire trois faux
    positifs, mais laissait aussi passer un vrai chevauchement. Un vérificateur
    qui rate un défaut est pire qu'un vérificateur un peu bavard.

    Seule exception, étroite et vérifiable : un grand chiffre — 28 points ou
    plus, sur une seule ligne — est posé dans une boîte volontairement haute,
    et son étiquette vient se loger dans la partie basse restée vide. Là, et
    seulement là, on compare l'encombrement du glyphe.
    """
    tailles = [int(rpr.get("sz")) / 100
               for rpr in forme.iter(f"{{{NS['a']}}}rPr") if rpr.get("sz")]
    paragraphes = list(forme.iter(f"{{{NS['a']}}}p"))

    if not tailles or len(paragraphes) != 1:
        return hauteur_boite

    corps = max(tailles)
    if corps < 28:
        return hauteur_boite

    return min(hauteur_boite, corps / 72 * 1.2)


def cadres(xml: bytes) -> list[tuple[float, float, float, float, str]]:
    """Cadres de texte non vides d'une diapositive : (x, y, largeur, hauteur, texte)."""
    racine = ET.fromstring(xml)
    trouves = []

    for forme in racine.iter(f"{{{NS['p']}}}sp"):
        position = forme.find(".//a:xfrm", NS)
        texte = "".join(t.text or "" for t in forme.iter(f"{{{NS['a']}}}t")).strip()

        if position is None or not texte:
            continue

        origine, taille = position.find("a:off", NS), position.find("a:ext", NS)
        if origine is None or taille is None:
            continue

        trouves.append((
            int(origine.get("x")) / EMU, int(origine.get("y")) / EMU,
            int(taille.get("cx")) / EMU,
            hauteur_utile(forme, int(taille.get("cy")) / EMU),
            " ".join(texte.split()),
        ))

    return trouves


def chevauchement(a, b) -> tuple[float, float] | None:
    ax, ay, aw, ah, _ = a
    bx, by, bw, bh, _ = b
    dx = min(ax + aw, bx + bw) - max(ax, bx)
    dy = min(ay + ah, by + bh) - max(ay, by)
    return (dx, dy) if dx > SEUIL and dy > SEUIL else None


def main() -> int:
    if not PPTX.exists():
        sys.exit(f"{PPTX.name} absent — lancer node generer_presentation.js d'abord.")

    archive = zipfile.ZipFile(PPTX)
    diapos = sorted(
        (n for n in archive.namelist() if re.match(r"ppt/slides/slide\d+\.xml$", n)),
        key=lambda n: int(re.search(r"\d+", n.split("/")[-1]).group()),
    )

    problemes = 0
    for numero, nom in enumerate(diapos, start=1):
        blocs = cadres(archive.read(nom))
        for i in range(len(blocs)):
            for j in range(i + 1, len(blocs)):
                zone = chevauchement(blocs[i], blocs[j])
                if zone is None:
                    continue
                problemes += 1
                print(f"  diapo {numero:>2} — chevauchement {zone[0]:.2f}\" x {zone[1]:.2f}\"")
                print(f"      « {blocs[i][4][:60]} »")
                print(f"      « {blocs[j][4][:60]} »")

    if problemes:
        print(f"\n{problemes} chevauchement(s) sur {len(diapos)} diapositives.")
        return 1

    print(f"{len(diapos)} diapositives, aucun chevauchement au-delà de {SEUIL}\".")
    return 0


if __name__ == "__main__":
    sys.exit(main())
