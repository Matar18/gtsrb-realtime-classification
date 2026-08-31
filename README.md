# Reconnaissance de panneaux de signalisation sous contrainte temps réel

Mini-projet de Deep Learning — **M1 Intelligence Artificielle & Data Science, ISM**
Sujet 12 : reconnaissance de panneaux (GTSRB) sous contrainte de latence et de mémoire.

**Elolo Nelsam Kudzo GUMEDZOE-HOSETO** · **Matar NDOYE**
Encadré par **Monsieur Ahmeth Bachir DIOUF** — année universitaire 2025-2026

> **Question posée.** Un système embarqué doit décider en quelques millisecondes,
> avec une mémoire limitée. Quel prix paie-t-on en exactitude pour gagner en vitesse ?

---

## Résultats

| | |
|---|---|
| Exactitude sur le test officiel GTSRB | **96,92 %** (12 630 images) |
| Paramètres du réseau | 235 627 |
| Taille après quantification | 0,24 Mo (contre 2,74 Mo) |
| Temps d'inférence | 0,057 ms par image |
| Durée d'entraînement | 10,8 minutes sur processeur |

**Trois conclusions, toutes contre-intuitives.**

**Le protocole d'évaluation déplace le résultat de 2,66 points.** Le même modèle
obtient 99,58 % par découpage aléatoire et 96,92 % sur le jeu de test officiel.
GTSRB photographie chaque panneau trente fois de suite ; un tirage au hasard
répartit ces quasi-doublons des deux côtés et gonfle le score. C'est ce qui
explique une bonne part des 97 à 99 % annoncés en ligne sur ce jeu de données.

**La compression ne coûte rien.** Quantifier les poids sur 8 bits réduit le
fichier de 91 % et laisse l'exactitude inchangée.

**L'apprentissage par transfert échoue.** MobileNetV2 pré-entraîné sur ImageNet
plafonne à 79,41 % après réglage fin, contre 96,92 % pour un réseau dix fois plus
petit entraîné à partir de zéro. Les panneaux sont trop éloignés du domaine
d'ImageNet.

---

## Documents

| Document | Contenu |
|---|---|
| [`reports/memoire/Memoire_DL_GTSRB.pdf`](reports/memoire/Memoire_DL_GTSRB.pdf) | le mémoire — 20 pages de corps, 29 avec les annexes |
| [`reports/memoire/Guide_synthese_projet.pdf`](reports/memoire/Guide_synthese_projet.pdf) | guide de synthèse : ce que fait chaque élément et pourquoi |
| [`reports/references/Revue_litterature.pdf`](reports/references/Revue_litterature.pdf) | une fiche de lecture par article de la bibliographie |

Le mémoire se reconstruit en une commande. Le sommaire modifie la pagination
qu'il décrit : le script fait donc les deux passages nécessaires.

```bash
cd reports/memoire/sources && ./construire.sh
```

---

## Arborescence

```
projet_dl/
├── data/raw/gtsrb/              les 51 839 images et leurs annotations
├── notebooks/
│   ├── 01_projet_dl.ipynb              entraînement, double évaluation, compression
│   ├── 02_analyse_erreurs.ipynb        classes, confusions, seuil d'abstention
│   ├── 03_transfert_fine_tuning.ipynb  MobileNetV2 : transfert puis réglage fin
│   ├── 04_gradcam.ipynb                où le réseau regarde-t-il ?
│   └── 05_benchmark.ipynb              protocole unique + quantification int8
├── src/
│   └── demo_webcam.py           démonstrateur temps réel, sans navigateur
├── models/                      modèles entraînés et leurs versions compressées
├── app/
│   ├── prediction-api/          service d'inférence — FastAPI
│   ├── backend/                 backend — Django 5 + Django REST Framework
│   ├── frontend/                interface — React 18 + Vite
│   └── docker-compose.yml       toute la pile en une commande
└── reports/
    ├── figures/                 figures produites par les notebooks
    ├── memoire/                 mémoire, guide de synthèse et leurs sources
    ├── references/              consignes, BibTeX, les 11 articles et leur revue
    └── *.csv                    résultats chiffrés, régénérés à chaque exécution
```

---

## Installation

```bash
python -m venv .venv
source .venv/bin/activate          # Windows : .venv\Scripts\activate
pip install -r requirements.txt
```

Les données sont attendues dans `data/raw/gtsrb/`. Si le dossier est absent :

```bash
unzip data/raw/gtsrb-german-traffic-sign.zip -d data/raw/gtsrb/
```

---

## Les notebooks

À exécuter dans l'ordre. Chacun réutilise ce que produit le précédent.

| Notebook | Durée | Ce qu'il produit |
|---|---|---|
| `01_projet_dl` | ~15 min | le modèle, ses versions TFLite, les CSV de base |
| `02_analyse_erreurs` | ~2 min | performance par classe, confusions, seuils |
| `03_transfert_fine_tuning` | 1 h 30 à 2 h 30 | MobileNetV2 et la comparaison des trois modèles |
| `04_gradcam` | ~5 min | cartes de chaleur |
| `05_benchmark` | ~10 min | banc d'essai unifié, quantification int8, matériel |

```bash
jupyter lab notebooks/
```

Les notebooks 03 à 05 s'adaptent automatiquement aux modèles présents dans
`models/` : ils fonctionnent avec le CNN seul comme avec MobileNetV2.

---

## L'application

```
React    ──►  Django       ──(httpx)──────►  FastAPI  ──►  modèle TFLite
 :4200           :8080                         :8000
                   │
                   └──►  PostgreSQL
```

**Tout d'un coup**, pour la démonstration :

```bash
cd app && docker compose up --build
```

Quatre conteneurs démarrent dans l'ordre : PostgreSQL, le service de prédiction,
le backend, puis le front. Chacun attend que le précédent réponde à sa sonde de
santé — le modèle met quelques secondes à se charger, et le backend échouerait
sur ses premiers appels sans cette attente.

| Service | Adresse |
|---|---|
| Interface React | `http://localhost:4200` |
| API Django | `http://localhost:8080/swagger-ui.html` |
| Service de prédiction | `http://localhost:8000/docs` |
| PostgreSQL | `localhost:5432` — base, utilisateur et mot de passe `gtsrb` |

Comptez quelques minutes au premier lancement : pip résout ses dépendances
et npm construit le bundle React. Les fois suivantes, les couches sont
réutilisées. `docker compose down -v` supprime aussi l'historique en base.

```bash
docker compose ps          # état et santé des quatre conteneurs
docker compose logs -f backend
docker compose down        # arrêt, en conservant les données
```

**Service par service**, pour développer — trois terminaux :

```bash
cd app/prediction-api && uvicorn app.main:app --port 8000
cd app/backend        && python manage.py runserver 8080
cd app/frontend       && npm install && npm run dev
```

L'interface est sur `http://localhost:4200`, la documentation des API sur
`http://localhost:8000/docs` et `http://localhost:8080/swagger-ui.html`.

Chaque service a son propre README :
[prediction-api](app/prediction-api/README.md) ·
[backend](app/backend/README.md) ·
[frontend](app/frontend/README.md).

**Sans navigateur**, si le réseau pose problème le jour de la démonstration :

```bash
python src/demo_webcam.py
```

---

## Notes méthodologiques

**Double évaluation.** Les notebooks mesurent le même modèle de deux manières :
découpage aléatoire stratifié, puis jeu de test officiel. L'écart mesure la fuite
induite par les séries de trente photos d'un même panneau. C'est un résultat en
soi, discuté dans le mémoire.

**Jeu de test officiel.** Les 12 630 images de `Test.csv` proviennent de panneaux
physiques différents, photographiés lors d'autres trajets. Elles ne servent
qu'à l'évaluation finale, jamais à choisir un hyperparamètre.

**Ordre des canaux.** `cv2.imread` renvoie les images en BGR. Tout le code
convertit en RGB avec `cv2.cvtColor` — sans quoi les panneaux rouges
apparaîtraient bleus et le modèle apprendrait sur des couleurs inversées. Cette
erreur ne lève aucune exception.

**Mesure de latence.** Rodage de vingt inférences, puis deux cents mesures sur
des images différentes. On rapporte moyenne, médiane et 95ᵉ centile, avec le
prétraitement séparé de l'inférence. Le matériel est consigné dans
`reports/environnement_mesure.csv` : sans lui, une latence absolue n'est pas
interprétable.

**Ce que le système ne fait pas.** Il classe un panneau déjà cadré, il ne le
localise pas dans une scène. GTSRB ne fournit que des images recadrées et ne
permet donc pas d'entraîner un détecteur. Traiter une scène complète
demanderait un jeu de données de détection et un modèle en amont.

---

## Tests

```bash
cd app/prediction-api && pytest -q      # 38 tests
cd app/backend        && pytest -q      # 23 tests (nécessite requirements-dev.txt)
cd app/frontend       && npm test        # 27 tests
cd app/frontend       && npm run build  # compilation
```
