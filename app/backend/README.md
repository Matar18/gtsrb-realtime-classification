# Backend — Django 5 + Django REST Framework

Backend de l'application de reconnaissance de panneaux. Il appelle le service
d'inférence FastAPI via **httpx**, conserve l'historique des prédictions et
expose des statistiques au front React.

```
React    ──►  Django          ──(httpx)──►  FastAPI  ──►  modèle TFLite
   :4200         :8080                          :8000
                    │
                    └──►  PostgreSQL  (historique)
```

**Python 3.12 · Django 5.1 · Django REST Framework 3.15 · PostgreSQL**

> Ce backend est une réécriture à l'identique de la version Spring Boot 4.1 +
> OpenFeign d'origine : même contrat d'API, mêmes routes, mêmes codes
> d'erreur, même comportement du coupe-circuit. Rien n'a changé côté React —
> seul le langage du backend a changé.

---

## Architecture

Découpage en modules, avec un sens de dépendance unique : `views → services →
models`, et `prediction_client` isolé pour tout ce qui sort vers l'extérieur.

```
predictions/
├── prediction_client.py    appel HTTP du service de prédiction (httpx)
├── circuitbreaker.py        coupe-circuit maison, à fenêtre glissante
├── models.py                le modèle Django (table predictions)
├── serializers.py           contrat du front — DRF serializers
├── pagination.py             pagination façon Spring Data (content/totalElements/…)
├── services.py               orchestration : historique, upload, flux webcam, stats
├── exceptions.py             erreurs métier + gestionnaire d'exception global DRF
├── views.py                   endpoints
└── urls.py

config/
├── settings.py               équivalent d'application.yml : mêmes variables d'environnement
├── urls.py                   montage des routes, santé, documentation OpenAPI
└── wsgi.py / asgi.py
```

**Le contrat JSON n'a pas bougé.** Les serializers DRF reproduisent exactement
les DTO Java d'origine, champ par champ, en camelCase — le front n'a rien eu à
changer pour s'adapter au backend.

**Décisions notables**

| Décision | Raison |
|---|---|
| Les prédictions webcam ne sont **pas** conservées | un flux produit plusieurs prédictions par seconde ; la base deviendrait le goulot d'une fonctionnalité dont l'intérêt est la vitesse |
| Agrégations en SQL, pas en mémoire | remonter des milliers de lignes pour les compter côté application est un gaspillage |
| Coupe-circuit maison à fenêtre glissante | reproduit le comportement de Resilience4j (côté Spring Boot d'origine) sans dépendance externe : fenêtre de 20 appels, seuil de 60 % d'échecs, ouverture 15 s, 3 appels de sonde en semi-ouvert |
| `httpx.TransportError` regroupe toutes les pannes réseau | connexion refusée, DNS, timeout, proxy, TLS… — équivalent du `RetryableException` côté Feign |
| L'API est entièrement publique (`AllowAny`, pas d'authentification) | comme côté Spring Boot ; `django.contrib.auth` reste installé (requis en interne par DRF) mais aucune route ne l'utilise |
| L'image n'est pas stockée | seuls le résultat et les mesures ont une valeur analytique |

---

## Endpoints

Documentation interactive : `http://localhost:8080/swagger-ui.html`

| Méthode | Route | Rôle |
|---|---|---|
| `POST` | `/api/v1/predictions` | Image en multipart. Résultat **conservé**. |
| `POST` | `/api/v1/predictions/frame` | Image base64 (webcam). **Non conservé**. |
| `GET` | `/api/v1/predictions` | Historique paginé. Filtre `?classId=14`. |
| `GET` | `/api/v1/predictions/stats` | Statistiques agrégées. |
| `GET` | `/api/v1/classes` | Les 43 classes, relayées depuis FastAPI. |
| `GET` | `/actuator/health` | Supervision (route conservée à l'identique pour Docker/Render). |

**Réponse d'une prédiction**

```json
{
  "id": "3f2b...",
  "classId": 12,
  "label": "Route prioritaire",
  "confidence": 0.9966,
  "reliable": true,
  "candidates": [ { "classId": 12, "label": "Route prioritaire", "confidence": 0.9966 } ],
  "inferenceMs": 0.445,
  "roundTripMs": 11.5,
  "source": "UPLOAD",
  "createdAt": "2026-08-13T20:07:22Z"
}
```

L'écart entre `inferenceMs` et `roundTripMs` est instructif : l'inférence prend
0,3 ms, l'aller-retour complet une dizaine. **Le modèle n'est pas le goulot
d'étranglement** — le transport et le décodage d'image dominent largement.

**Erreurs** — format identique à celui de FastAPI, pour que le front n'ait qu'une
seule forme à interpréter.

```json
{ "error": { "code": "invalid_image", "message": "...", "timestamp": "...", "details": null } }
```

| Code | `code` | Cas |
|---|---|---|
| 400 | `validation_error`, `missing_file` | requête mal formée |
| 415 | `unsupported_media_type` | type de contenu absent ou non supporté |
| 422 | `invalid_image` | image illisible — remontée depuis FastAPI |
| 503 | `prediction_service_unreachable` | FastAPI ne répond pas |
| 503 | `model_not_ready` | FastAPI répond mais n'a pas de modèle |

---

## Démarrage

**Prérequis** : Python 3.12, PostgreSQL, et le service FastAPI en écoute sur le
port 8000.

```bash
# Base de données
docker compose up -d db          # depuis app/

# Backend
cd app/backend
python -m venv .venv && source .venv/bin/activate   # Windows : .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env             # puis adapter, notamment DJANGO_SECRET_KEY
python manage.py migrate
python manage.py runserver 8080
```

`config/settings.py` charge automatiquement `app/backend/.env` via
`python-dotenv` s'il existe (développement local uniquement — ignoré par Git).
Une variable déjà présente dans l'environnement réel (Docker, Render, CI)
n'est jamais écrasée par le fichier.

Variables d'environnement utiles :

| Variable | Défaut |
|---|---|
| `DB_URL` | `postgresql://gtsrb:gtsrb@localhost:5432/gtsrb` |
| `PREDICTION_API_URL` | `http://localhost:8000` |
| `PREDICTION_API_KEY` | vide |
| `CORS_ORIGINS` | `http://localhost:4200,http://localhost:5173` |
| `DJANGO_SECRET_KEY` | valeur de développement, à changer en production |
| `DJANGO_DEBUG` | `false` |
| `SERVER_PORT` | `8080` |

`DB_URL` remplace l'ancien `DB_URL` (au format JDBC) + `DB_USERNAME` +
`DB_PASSWORD` de Spring Boot : une seule variable, au format standard
`postgresql://utilisateur:motdepasse@hote:port/base` — exactement le format
que fournit déjà la « Internal Database URL » d'un service PostgreSQL Render.

**Toute la pile en une commande** (base + FastAPI + backend + front) :

```bash
cd app && docker compose up --build
```

---

## Tests

`pytest` et ses plugins (`pytest-django`, `pytest-cov`, `respx`, `ruff`) vivent
dans `requirements-dev.txt`, séparé de `requirements.txt` pour ne pas les
embarquer dans l'image de production.

```bash
pip install -r requirements-dev.txt   # une fois, en plus de requirements.txt
pytest          # 23 tests
```

| Fichier | Portée |
|---|---|
| `predictions/tests/test_service.py` | logique métier, client de prédiction et dépôt simulés |
| `predictions/tests/test_repository.py` | requêtes d'agrégation sur base réelle |
| `predictions/tests/test_views.py` | endpoints, codes HTTP et format d'erreur |
| `predictions/tests/test_circuitbreaker.py` | fenêtre glissante, seuil de basculement, semi-ouverture |

Les noms de tests reprennent volontairement ceux de la suite Java d'origine
(`test_conserve_un_televersement`, `test_marque_non_fiable`…) : même
comportement attendu, même intitulé, langage différent.

---

## Points d'attention propres à la réécriture Django

**Le coupe-circuit n'ouvre qu'une fois la fenêtre pleine.** Resilience4j
(utilisé côté Spring Boot) impose implicitement un nombre minimal d'appels
avant d'évaluer le taux d'échec, plafonné à la taille de la fenêtre glissante.
Une implémentation naïve ouvrirait le circuit dès le premier appel en échec
(100 % d'échecs sur 1 appel ≥ 60 % de seuil) — ce n'est pas le comportement
d'origine. `SlidingWindowCircuitBreaker` reproduit donc fidèlement cette
condition de fenêtre pleine.

**`django.contrib.auth` reste installé sans être utilisé.** DRF accède à
`request.user` en interne dès la phase d'authentification, ce qui échoue avec
une erreur Django si l'application `auth` n'est pas déclarée — même avec
`DEFAULT_AUTHENTICATION_CLASSES` vide. Le garder dans `INSTALLED_APPS` est
donc nécessaire, sans qu'aucune route n'exige de connexion.

**La pagination reproduit le format plat de Spring Data**, volontairement :
`content`, `totalElements`, `totalPages`, `number`, `size`, `first`, `last` —
identique à ce que le front React consomme déjà, sans adaptation nécessaire.

---

## Pour la suite — côté React

Le front consomme uniquement le backend, jamais FastAPI. Les champs JSON sont en
`camelCase`, directement exploitables.

```typescript
// Téléversement
const formData = new FormData();
formData.append('file', fichier);
await fetch('/api/v1/predictions', { method: 'POST', body: formData });

// Flux webcam — le résultat de canvas.toDataURL() est accepté tel quel
await fetch('/api/v1/predictions/frame', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ image: canvas.toDataURL('image/jpeg', 0.8) }),
});
```

Ne pas afficher de résultat lorsque `reliable` vaut `false` : c'est le
comportement attendu d'un système d'aide à la conduite, qui doit savoir rendre la
main plutôt que proposer une lecture douteuse.
