# Image en deux étapes : les dépendances sont compilées à part, l'image finale
# ne contient que ce qui est nécessaire à l'exécution.
#
# ATTENTION AUX CHEMINS. Le contexte de construction est la racine du projet,
# et non ce dossier, parce que l'image doit embarquer models/. Tous les COPY
# sont donc relatifs à la racine : « COPY requirements.txt » prendrait celui des
# notebooks, qui installe TensorFlow entier — plusieurs centaines de mégaoctets
# dont le service n'a aucun besoin.
FROM python:3.12-slim AS builder

WORKDIR /build
COPY app/prediction-api/requirements.txt .
RUN pip install --no-cache-dir --prefix=/install -r requirements.txt


FROM python:3.12-slim

# libGL et libglib sont requis par OpenCV, même en version headless.
#
# ForceIPv4 : deb.debian.org ne résout qu'en IPv6 (fastlydns), et de nombreux
# réseaux (dont Docker Desktop/WSL2 selon la config hôte) n'ont pas de route
# IPv6 sortante fonctionnelle — apt échoue alors sur « connection refused »
# sans lien avec un vrai problème réseau côté hôte.
RUN echo 'Acquire::ForceIPv4 "true";' > /etc/apt/apt.conf.d/99force-ipv4 \
    && apt-get update \
    && apt-get install -y --no-install-recommends libgl1 libglib2.0-0 curl \
    && rm -rf /var/lib/apt/lists/*

# Le service ne tourne pas en root.
RUN useradd --create-home --shell /bin/bash service

WORKDIR /srv/prediction-api

COPY --from=builder /install /usr/local

# Le paquet du service, pas le dossier app/ de la racine qui contient les trois
# services. « uvicorn app.main:app » attend app/main.py juste ici.
#
# --chown est indispensable : COPY conserve les droits du fichier source. Un
# fichier créé en 0600 sur la machine de développement arrive en 0600 appartenant
# à root, et le conteneur — qui ne tourne pas en root — ne peut plus le lire. Le
# service s'arrête alors sur PermissionError à l'import, avant même la première
# ligne de journal. L'image ne doit pas dépendre du umask de celui qui la construit.
COPY --chown=service:service app/prediction-api/app ./app

# Le modèle est copié dans l'image : le service doit pouvoir démarrer seul,
# sans dépendre d'un volume monté.
COPY --chown=service:service models/ /srv/models/
ENV MODEL_PATH=/srv/models/modele_cnn_quantifie.tflite

USER service

EXPOSE 8000

# /ready et non /health : la sonde de vivacité répond même quand le modèle n'a
# pas pu être chargé. Le conteneur passait alors « healthy », le backend
# démarrait derrière lui, et l'échec ne se voyait qu'à la première prédiction.
# La sonde de disponibilité, elle, échoue tant que le modèle n'est pas en
# mémoire — c'est ce que depends_on: service_healthy doit attendre.
HEALTHCHECK --interval=30s --timeout=3s --start-period=20s --retries=3 \
    CMD curl --fail http://localhost:8000/api/v1/ready || exit 1

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
