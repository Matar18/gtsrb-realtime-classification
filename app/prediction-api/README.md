# Service de prédiction — FastAPI

Service d'inférence pour la reconnaissance de panneaux de signalisation (GTSRB,
43 classes). Il sert le modèle convolutif quantifié sur 8 bits produit par
`notebooks/01_projet_dl.ipynb`, et n'expose que cela.

Il est consommé par le backend Spring Boot via OpenFeign. Le front Angular ne
l'appelle jamais directement.

```
Angular  ──►  Spring Boot  ──(OpenFeign)──►  FastAPI  ──►  modèle TFLite
                    │
                    └──►  base de données (historique)
```

---

## Architecture

Le code suit une **architecture hexagonale** (ports et adaptateurs). Le sens des
dépendances va toujours de l'extérieur vers le domaine, jamais l'inverse.

```
app/
├── domain/              le métier — ne dépend que de la bibliothèque standard
│   ├── entities.py          Prediction, ClassScore, ModelInfo
│   └── ports.py             SignClassifier, LabelProvider (interfaces)
├── services/            orchestration
│   └── prediction_service.py
├── infrastructure/      adaptateurs concrets
│   ├── tflite_classifier.py     implémente SignClassifier
│   ├── label_repository.py      implémente LabelProvider
│   └── image_loader.py          décodage et prétraitement
├── api/                 la couche HTTP
│   ├── routes/              endpoints
│   ├── schemas.py           contrats d'entrée / sortie
│   └── deps.py              injection de dépendances
├── core/                transverse
│   ├── config.py            réglages (12-factor)
│   ├── logging.py           journaux JSON
│   ├── security.py          clé d'API
│   └── exceptions.py        erreurs métier → réponses HTTP
└── main.py              assemblage, cycle de vie, middlewares
```

**Ce que cette séparation apporte concrètement.** Le port `SignClassifier` permet
de remplacer le moteur d'inférence sans toucher au métier — et surtout, la suite
de tests tourne en moins d'une seconde avec un classifieur factice, sans charger
le moindre modèle. Sans cette abstraction, chaque exécution des tests coûterait
un chargement de TensorFlow.

**Décisions notables**

| Décision | Raison |
|---|---|
| Modèle chargé au démarrage (`lifespan`), pas par requête | un chargement coûte des centaines de ms, l'inférence 0,3 ms |
| Rodage de 3 inférences à vide au démarrage | la première inférence est toujours la plus lente |
| `ai-edge-litert` plutôt que TensorFlow | quelques Mo au lieu de plusieurs centaines ; le service n'a besoin ni de Keras ni de l'optimiseur |
| Démarrage en mode dégradé si le modèle manque | `/health` répond, `/ready` échoue : un orchestrateur peut diagnostiquer au lieu de boucler sur des redémarrages |
| Schémas d'API distincts des entités du domaine | le contrat public ne bouge pas quand une structure interne change |
| Prétraitement OpenCV identique au notebook | une interpolation ou un ordre de canaux différent dégrade les prédictions **sans lever d'erreur** |

---

## Endpoints

Tous préfixés par `/api/v1`. Documentation interactive sur `/docs`, schéma
OpenAPI sur `/openapi.json`.

| Méthode | Route | Rôle |
|---|---|---|
| `GET` | `/health` | Vivacité. Répond même sans modèle. |
| `GET` | `/ready` | Disponibilité. `503` tant que le modèle n'est pas chargé. |
| `GET` | `/info` | Modèle servi : nom, format, forme d'entrée, taille, seuil. |
| `GET` | `/classes` | Les 43 classes et leurs libellés. |
| `POST` | `/predict` | Image en `multipart/form-data`. |
| `POST` | `/predict/frame` | Image en base64 — flux webcam. Accepte les data-URL. |

Toute réponse porte l'en-tête `X-Process-Time-Ms` (traitement complet), à
distinguer du champ `inferenceMs` du corps (inférence pure). L'écart entre les
deux mesure le coût du transport et du décodage.

**Réponse de `/predict`**

```json
{
  "classId": 14,
  "label": "Stop",
  "confidence": 0.9871,
  "reliable": true,
  "threshold": 0.7,
  "candidates": [
    { "classId": 14, "label": "Stop", "confidence": 0.9871 },
    { "classId": 17, "label": "Sens interdit", "confidence": 0.0074 },
    { "classId": 13, "label": "Cédez le passage", "confidence": 0.0031 }
  ],
  "inferenceMs": 0.326
}
```

Le champ `reliable` vaut `false` lorsque la confiance passe sous le seuil. Ce
n'est pas une erreur : l'appelant doit alors **s'abstenir** d'afficher une
réponse plutôt que d'en proposer une douteuse. C'est le comportement attendu d'un
système d'aide à la conduite.

**Erreurs** — format unique, quel que soit le cas.

```json
{ "error": { "code": "invalid_image", "message": "..." } }
```

| Code HTTP | `code` | Cas |
|---|---|---|
| 401 | `invalid_api_key` | En-tête `X-API-Key` absent ou faux |
| 413 | `image_too_large` | Au-delà de `MAX_UPLOAD_BYTES` |
| 422 | `invalid_image` | Type non supporté, contenu illisible, base64 invalide |
| 503 | `model_not_ready` | Modèle non chargé |

---

## Démarrage

```bash
cd app/prediction-api

python -m venv .venv
source .venv/bin/activate           # Windows : .venv\Scripts\activate
pip install -r requirements-dev.txt

cp .env.example .env                # puis adapter si besoin

uvicorn app.main:app --reload --port 8000
```

Le modèle est cherché par défaut dans `../../models/modele_cnn_quantifie.tflite`.
Il faut donc avoir exécuté `notebooks/01_projet_dl.ipynb` au moins une fois, ou
renseigner `MODEL_PATH` dans `.env`.

Vérification :

```bash
curl http://localhost:8000/api/v1/ready
curl -F "file=@panneau.png;type=image/png" http://localhost:8000/api/v1/predict
```

### Docker

```bash
# Depuis la racine du projet, pour que le modèle soit dans le contexte de build
docker build -f app/prediction-api/Dockerfile -t gtsrb-prediction-api .
docker run -p 8000:8000 gtsrb-prediction-api
```

L'image tourne sous un utilisateur non privilégié et embarque le modèle : elle
démarre sans volume monté.

---

## Tests

```bash
pytest -q          # 24 tests, moins d'une seconde
ruff check .
```

Les tests couvrent les endpoints, le format des erreurs, le mode dégradé sans
modèle, et le prétraitement d'images — dont un test qui vérifie explicitement la
conversion BGR → RGB. C'est le genre de bug qui ne lève aucune exception et
dégrade les prédictions en silence.

---

## Configuration

Toutes les variables sont documentées dans `.env.example`.

| Variable | Défaut | Rôle |
|---|---|---|
| `MODEL_PATH` | `../../models/modele_cnn_quantifie.tflite` | Modèle servi |
| `IMAGE_SIZE` | `32` | Doit correspondre à l'entrée du modèle, vérifié au démarrage |
| `CONFIDENCE_THRESHOLD` | `0.70` | Seuil du drapeau `reliable` |
| `TOP_K` | `3` | Nombre de candidats retournés |
| `MAX_UPLOAD_BYTES` | `5242880` | Limite de taille |
| `API_KEY` | vide | Si renseignée, `X-API-Key` devient obligatoire |
| `CORS_ORIGINS` | `localhost:4200`, `localhost:8080` | Origines autorisées |
| `LOG_LEVEL` | `INFO` | Niveau de journalisation |

---

## Pour la suite — côté Spring Boot

Le client OpenFeign se calquera sur ce contrat :

```java
@FeignClient(name = "prediction-api", url = "${prediction.api.url}")
public interface PredictionClient {

    @PostMapping(value = "/api/v1/predict", consumes = MULTIPART_FORM_DATA_VALUE)
    PredictionResponse predict(@RequestPart("file") MultipartFile file);

    @PostMapping("/api/v1/predict/frame")
    PredictionResponse predictFrame(@RequestBody FrameRequest request);

    @GetMapping("/api/v1/classes")
    List<TrafficSignClass> listClasses();
}
```

Les noms de champs sont déjà en `camelCase` côté JSON : aucune configuration
Jackson particulière ne sera nécessaire.
