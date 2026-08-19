# Backend — Spring Boot 4.1

Backend de l'application de reconnaissance de panneaux. Il appelle le service
d'inférence FastAPI via **OpenFeign**, conserve l'historique des prédictions et
expose des statistiques au front Angular.

```
Angular  ──►  Spring Boot  ──(OpenFeign)──►  FastAPI  ──►  modèle TFLite
   :4200          :8080                        :8000
                    │
                    └──►  PostgreSQL  (historique)
```

**Java 21 · Spring Boot 4.1.0 · Spring Cloud 2025.1.2 · PostgreSQL · Flyway**

---

## Architecture

Découpage en couches, avec un sens de dépendance unique : `web → service → domain`,
et `client` isolé pour tout ce qui sort vers l'extérieur.

```
sn.ism.gtsrb
├── client/              appel du service de prédiction
│   ├── PredictionClient.java        interface OpenFeign
│   ├── dto/                         contrat de FastAPI, jamais exposé au front
│   └── error/                       décodeur d'erreurs → exceptions métier
├── domain/              le métier
│   ├── model/                       entités JPA
│   └── repository/                  accès aux données et agrégations
├── service/             orchestration
│   ├── PredictionService.java
│   └── PredictionMapper.java        conversions MapStruct
├── web/                 la couche HTTP
│   ├── controller/                  endpoints
│   ├── dto/                         contrat du front
│   └── error/                       traduction centralisée des exceptions
└── config/              Feign, CORS, OpenAPI, audit JPA
```

**Trois jeux de DTO, et c'est délibéré.** Celui de FastAPI (`client/dto`), l'entité
conservée (`domain/model`) et celui du front (`web/dto`). Les fusionner ferait
qu'un changement dans l'API du modèle se propagerait jusqu'à Angular. MapStruct
engendre les conversions à la compilation : une correspondance manquante devient
une erreur de compilation, pas un champ nul en production.

**Décisions notables**

| Décision | Raison |
|---|---|
| Les prédictions webcam ne sont **pas** conservées | un flux produit plusieurs prédictions par seconde ; la base deviendrait le goulot d'une fonctionnalité dont l'intérêt est la vitesse |
| Agrégations en SQL, pas en mémoire | remonter des milliers de lignes pour les compter côté application est un gaspillage |
| `ddl-auto: validate` + Flyway | le schéma est versionné ; Hibernate ne fait que vérifier la concordance au démarrage |
| Coupe-circuit Resilience4j | sans lui, chaque requête attendrait le délai complet et le backend s'effondrerait avec le service de prédiction |
| `@EnableJpaAuditing` dans `JpaConfig`, pas sur la classe principale | sur la classe principale, un `@WebMvcTest` échouerait sur « JPA metamodel must not be empty » |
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
| `GET` | `/actuator/health` | Supervision. |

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

**Prérequis** : Java 21, Maven, et le service FastAPI en écoute sur le port 8000.

```bash
# Base de données
docker compose up -d db          # depuis app/

# Backend
cd app/backend
./mvnw spring-boot:run
```

Variables d'environnement utiles :

| Variable | Défaut |
|---|---|
| `DB_URL` | `jdbc:postgresql://localhost:5432/gtsrb` |
| `DB_USERNAME` / `DB_PASSWORD` | `gtsrb` / `gtsrb` |
| `PREDICTION_API_URL` | `http://localhost:8000` |
| `PREDICTION_API_KEY` | vide |
| `CORS_ORIGINS` | `http://localhost:4200` |
| `SERVER_PORT` | `8080` |

**Toute la pile en une commande** (base + FastAPI + backend) :

```bash
cd app && docker compose up --build
```

---

## Tests

```bash
./mvnw test          # 16 tests
```

| Classe | Portée |
|---|---|
| `PredictionServiceTest` | logique métier, client et dépôt simulés |
| `PredictionControllerTest` | tranche `@WebMvcTest`, codes HTTP et format d'erreur |
| `PredictionRepositoryTest` | tranche `@DataJpaTest` sur H2, requêtes d'agrégation |

---

## Points d'attention propres à Spring Boot 4

Trois écueils rencontrés lors du développement, tous liés au passage de la
version 3 à la version 4. Ils valent d'être connus.

**1. Les tranches de test ont changé de module et de paquet.** `@WebMvcTest` et
`@DataJpaTest` ne sont plus dans `spring-boot-starter-test`.

```xml
<dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-webmvc-test</artifactId>
    <scope>test</scope>
</dependency>
```

```java
// Spring Boot 3
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
// Spring Boot 4
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
```

`spring-boot-starter-test-classic` restaure l'ancien comportement, mais c'est une
aide à la migration, pas un choix pour un projet neuf.

**2. Jackson 3 est la version par défaut.** Ses classes vivent dans `tools.jackson`,
et Spring Boot n'expose donc plus de bean `com.fasterxml.jackson.databind.ObjectMapper`.
Feign utilise encore Jackson 2. `PredictionErrorDecoder` construit sa propre
instance plutôt que de se faire injecter un bean qui n'existe plus.

**3. Le coupe-circuit enveloppe les exceptions.** Avec
`spring.cloud.openfeign.circuitbreaker.enabled: true`, toute exception remonte
dans un `NoFallbackAvailableException`. Sans déballage, une image illisible
arrive au front en 500 au lieu de 422. Les tests unitaires ne le voient pas :
ils simulent le service et court-circuitent Feign. C'est un test de bout en bout
qui l'a révélé.

---

## Pour la suite — côté Angular

Le front consomme uniquement le backend, jamais FastAPI. Les champs JSON sont en
`camelCase`, directement exploitables.

```typescript
// Téléversement
const formData = new FormData();
formData.append('file', fichier);
this.http.post<PredictionResponse>('/api/v1/predictions', formData);

// Flux webcam — le résultat de canvas.toDataURL() est accepté tel quel
this.http.post<PredictionResponse>('/api/v1/predictions/frame', {
  image: canvas.toDataURL('image/jpeg', 0.8)
});
```

Ne pas afficher de résultat lorsque `reliable` vaut `false` : c'est le
comportement attendu d'un système d'aide à la conduite, qui doit savoir rendre la
main plutôt que proposer une lecture douteuse.
