"""
Calcule les numéros de page du sommaire du mémoire.

    node generer_memoire.js          # 1er passage : sommaire sans numéros
    soffice --headless --convert-to pdf --outdir .. ../Memoire_DL_GTSRB.docx
    python calculer_sommaire.py      # relève les pages réelles
    node generer_memoire.js          # 2e passage : sommaire paginé
    soffice --headless --convert-to pdf --outdir .. ../Memoire_DL_GTSRB.docx

Un sommaire modifie la pagination qu'il décrit : deux passages sont donc
nécessaires. Le champ de table des matières de Word ferait cela tout seul, mais
LibreOffice ne le calcule pas à la conversion et le PDF sortait avec des points
d'interrogation à la place des numéros.

Le script cherche chaque titre en début de ligne, en ignorant les pages du
sommaire lui-même — sans quoi tous les titres seraient trouvés page 2.
"""

import json
import re
import subprocess
import sys
from pathlib import Path

SOURCES = Path(__file__).resolve().parent
MEMOIRE = SOURCES.parent
PDF = MEMOIRE / "Memoire_DL_GTSRB.pdf"

# Première phrase du corps. Tout ce qui précède est page de garde, résumé et
# sommaire : y chercher un titre donnerait la page du sommaire, pas celle de la
# section. Ancrer sur une phrase du texte est plus robuste que compter les
# pages, qui changent à chaque révision.
ANCRE = "La reconnaissance automatique des panneaux de signalisation"


def pages_du_pdf() -> list[str]:
    if not PDF.exists():
        sys.exit(f"{PDF.name} absent — convertir le .docx en PDF d'abord.")

    sortie = subprocess.run(
        ["pdftotext", "-layout", str(PDF), "-"],
        capture_output=True, text=True, check=True,
    )
    return sortie.stdout.split("\f")


def premiere_page_du_corps(pages: list[str]) -> int:
    for numero, contenu in enumerate(pages, start=1):
        if ANCRE in contenu:
            return numero
    sys.exit(
        "Phrase d'ancrage introuvable dans le PDF.\n"
        f"Attendue : « {ANCRE} »\n"
        "Si l'introduction a été réécrite, mettre ANCRE à jour."
    )


def trouver(titre: str, pages: list[str], depart: int) -> int | None:
    """Numéro de la première page où le titre ouvre une ligne."""
    motif = re.compile(r"^\s*" + re.escape(titre) + r"\s*$", re.MULTILINE)

    for numero in range(depart, len(pages) + 1):
        if motif.search(pages[numero - 1]):
            return numero
    return None


def main() -> int:
    chemin_titres = SOURCES / "titres.json"
    if not chemin_titres.exists():
        sys.exit("titres.json absent — lancer d'abord node generer_memoire.js.")

    titres = json.loads(chemin_titres.read_text(encoding="utf-8"))
    pages = pages_du_pdf()
    depart = premiere_page_du_corps(pages)

    print(f"{len(pages) - 1} pages, corps à partir de la page {depart}.\n")

    numeros, introuvables = {}, []
    for entree in titres:
        page = trouver(entree["texte"], pages, depart)
        if page is None:
            introuvables.append(entree["texte"])
        else:
            numeros[entree["texte"]] = page

    (SOURCES / "pages_sommaire.json").write_text(
        json.dumps(numeros, ensure_ascii=False, indent=2), encoding="utf-8"
    )

    for texte, page in numeros.items():
        print(f"  {page:>3}  {texte}")

    if introuvables:
        # Un titre introuvable s'affichera « – » dans le sommaire. Mieux vaut le
        # signaler bruyamment que de livrer un sommaire incomplet sans le voir.
        print(f"\n{len(introuvables)} titre(s) introuvable(s) — le sommaire affichera « – » :")
        for texte in introuvables:
            print(f"  {texte}")
        return 1

    print(f"\n{len(numeros)} titres paginés → pages_sommaire.json")
    print("Relancer node generer_memoire.js puis la conversion PDF.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
