#!/usr/bin/env bash
#
# Construit le mémoire : DOCX, pagination du sommaire, PDF.
#
#   ./construire.sh
#
# Le sommaire modifie la pagination qu'il décrit. Il faut donc générer une
# première fois, relever les pages réelles dans le PDF, puis régénérer. Faire
# cet enchaînement à la main mène tôt ou tard à livrer un PDF dont le sommaire
# décrit la version précédente — c'est déjà arrivé.

set -euo pipefail

SOURCES="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
MEMOIRE="$(dirname "$SOURCES")"

convertir() {
  soffice --headless --convert-to pdf --outdir "$MEMOIRE" \
          "$MEMOIRE/Memoire_DL_GTSRB.docx" >/dev/null 2>&1
}

cd "$SOURCES"

# docx n'est pas dans la bibliothèque standard de Node : sans cette étape, le
# script échoue avec « Cannot find module 'docx' » sur une machine où l'on n'a
# jamais lancé npm install.
if [ ! -d node_modules ]; then
  echo "0/4  installation des dépendances Node (une seule fois)"
  npm install --silent
fi

echo "1/4  premier passage"
node generer_memoire.js

echo "2/4  conversion PDF"
convertir

echo "3/4  pagination du sommaire"
python3 calculer_sommaire.py | tail -3

echo "4/4  second passage et PDF définitif"
node generer_memoire.js
convertir

pages=$(pdfinfo "$MEMOIRE/Memoire_DL_GTSRB.pdf" | awk '/^Pages/ {print $2}')
restants=$(pdftotext -layout "$MEMOIRE/Memoire_DL_GTSRB.pdf" - | grep -c "À COMPLÉTER" || true)

echo
echo "Memoire_DL_GTSRB.pdf — $pages pages, $restants bloc(s) à compléter"
