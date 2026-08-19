# Prompt de passation — déploiement

À copier tel quel dans Claude Code ou Codex, depuis la racine du dépôt.
Tout ce qui suit la ligne de séparation est le prompt.

---

## Contexte

Mini-projet de Deep Learning, M1 IA & Data Science à l'ISM Dakar : reconnaissance
de panneaux de signalisation GTSRB sous contrainte temps réel. Le dépôt contient
un mémoire, cinq notebooks et une application en quatre services qui **fonctionne
déjà entièrement en local** via `cd app && docker compose up --build`.

Architecture actuelle :

```
Angular 22  ──►  Spring Boot 4.1 / Java 21  ──(OpenFeign)──►  FastAPI  ──►  modèle TFLite
  :4200              :8080                                      :8000
                       │
                       └──►  PostgreSQL 17
```

En production locale, nginx sert le bundle Angular et relaie `/api` vers le
backend : le navigateur ne voit qu'une seule origine, il n'y a donc aucune
configuration CORS.

## Objectif

Déployer sur des offres **gratuites**, avec une URL publique en **HTTPS**, selon
cette répartition déjà arbitrée :

| Composant | Hébergeur | Remarque |
|---|---|---|
| Front Angular | **Vercel** | build statique, HTTPS automatique |
| Backend Spring Boot | **Render** | service web gratuit, 512 Mo |
| Service FastAPI | **Render** | service web gratuit, 512 Mo |
| PostgreSQL | **Supabase** | plan gratuit, 500 Mo |

**Ne pas utiliser la base PostgreSQL gratuite de Render** : elle expire trente
jours après sa création, sans notification.

### Supabase — deux points de raccordement à ne pas manquer

**Utiliser le pooler en mode session, pas la connexion directe.** La connexion
directe de Supabase est **exclusivement IPv6**, et Render n'a pas de sortie IPv6.
La chaîne échouera sur un `UnknownHostException` ou un délai d'attente, sans
message expliquant la cause. Le pooler Supavisor, lui, répond en IPv4 : c'est
l'hôte `aws-0-<region>.pooler.supabase.com`, avec un nom d'utilisateur de la
forme `postgres.<ref-du-projet>`.

**Mode session (port 5432 du pooler), pas mode transaction (port 6543).** Flyway
pose un verrou consultatif PostgreSQL — `pg_advisory_lock` — pour sérialiser ses
migrations, et ce verrou est lié à la session. En mode transaction le pooler
redistribue les connexions entre les requêtes : le verrou est posé sur une
session et libéré sur une autre, ce qui produit des migrations qui échouent ou
restent bloquées de façon intermittente. HikariCP pose en outre des instructions
préparées que le mode transaction ne supporte pas sans `prepareThreshold=0`.

La chaîne JDBC ressemble donc à ceci, `sslmode=require` compris :

```
jdbc:postgresql://aws-0-<region>.pooler.supabase.com:5432/postgres?sslmode=require
```

## Contrainte structurante

La page `/webcam` utilise `getUserMedia`, que les navigateurs **interdisent hors
origine sécurisée**. Sans HTTPS, l'écran « Live » ne fonctionnera pas — c'est la
raison d'être de ce déploiement. `localhost` fait exception, d'où le fait que la
démonstration locale fonctionne sans certificat.

## Travail attendu

1. **`app/frontend/vercel.json`** — des *rewrites* renvoyant `/api/*` vers le
   backend Render. Cela reproduit le rôle de nginx et conserve l'origine unique.
   **Ne modifie pas le code Angular** : `PredictionService` doit continuer
   d'appeler `/api` en chemin relatif, exactement comme en local. Configure aussi
   le répertoire de sortie : `dist/frontend/browser`.

2. **`app/render.yaml`** — les deux services web, construits depuis leurs
   Dockerfile existants. Attention au contexte de build du service de prédiction :
   il est **la racine du dépôt**, pas `app/prediction-api/`, parce que l'image
   doit embarquer `models/`. Le `dockerfilePath` doit en tenir compte.

3. **Réglage mémoire du JVM.** Spring Boot 4 avec JPA, Feign, Resilience4j et
   Actuator ne tient pas dans 512 Mo avec les réglages par défaut : la JVM se
   croit sur une grosse machine et se fait tuer par l'orchestrateur. Impose
   `JAVA_TOOL_OPTIONS` avec `-XX:MaxRAMPercentage=70` et le ramasse-miettes série.

4. **Variables d'environnement**, service par service, avec la liste de ce qui
   doit être saisi à la main dans les interfaces Render et Vercel. Le backend lit
   déjà `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `PREDICTION_API_URL`,
   `PREDICTION_API_KEY`, `CORS_ORIGINS` ; le service de prédiction lit
   `ENVIRONMENT`, `CONFIDENCE_THRESHOLD`, `API_KEY`, `MODEL_PATH`.
   Pour `DB_URL`, reprendre la chaîne du **pooler en mode session** décrite plus
   haut ; `DB_USERNAME` est de la forme `postgres.<ref-du-projet>`.

5. **`app/DEPLOIEMENT.md`** — un mode d'emploi pas à pas : création des comptes,
   ordre de déploiement, où récupérer chaque URL, comment vérifier chaque étage.

## Pièges déjà rencontrés — ne pas les réintroduire

Ces défauts ont tous été corrigés au prix de plusieurs heures. Le code actuel est
juste ; l'enjeu est de ne pas le casser en le portant.

- **`ai-edge-litert` doit rester en `1.4.0` ou plus.** La roue `1.1.0` embarque un
  `.so` dont le segment `GNU_STACK` est marqué exécutable, ce que les noyaux 6.x
  et suivants refusent : `cannot enable executable stack as shared object
  requires`. Les roues `aarch64` existent, un hébergeur ARM ne pose pas problème.

- **Spring Boot 4 a modularisé ses auto-configurations.** `flyway-core` seul ne
  déclenche plus rien ; il faut `spring-boot-starter-flyway`. Sans lui, aucune
  migration ne s'exécute et Hibernate échoue sur `missing table [predictions]`.

- **`COPY --chown=service:service` dans le Dockerfile du service de prédiction.**
  `COPY` conserve les droits du fichier source ; un fichier en 0600 devient
  illisible pour l'utilisateur non-root du conteneur, et le service meurt sur
  `PermissionError` avant sa première ligne de journal.

- **Une clé d'API vide vaut clé absente.** `${VAR:-}` produit une chaîne vide, non
  une variable absente ; `''` n'est pas `None`. La configuration normalise déjà ce
  cas et des tests le couvrent — ne les contourne pas.

- **La sonde de santé doit viser `/api/v1/ready`, pas `/api/v1/health`.** La
  première vérifie que le modèle est chargé, la seconde répond toujours. Sur Render,
  renseigne le `healthCheckPath` en conséquence.

## Ce qu'il ne faut pas faire

- Ne modifie ni le code Angular, ni le code Java, ni le code Python, sauf
  nécessité que tu justifies explicitement. L'application fonctionne.
- Ne touche pas à `app/docker-compose.yml` : il reste la référence pour la
  démonstration locale, qui est le mode retenu le jour de la soutenance.
- N'ajoute pas de configuration CORS si les rewrites Vercel suffisent.

## Vérification attendue

Ne conclus pas sans avoir contrôlé, et dis-moi explicitement ce que tu n'as pas pu
vérifier toi-même :

- `docker compose config` reste valide et la pile locale démarre toujours.
- Les tests passent : `cd app/prediction-api && pytest -q` (38 tests) et
  `cd app/backend && ./mvnw test` (16 tests).
- Les chemins de build déclarés dans `render.yaml` correspondent aux Dockerfile
  réellement présents.
- Le `outputDirectory` de Vercel correspond à ce que produit
  `npm run build -- --configuration production`.

## Avertissement sur les offres gratuites

Ces plans changent souvent. Vérifie leur état actuel avant de t'appuyer sur des
chiffres ; ceux ci-dessous datent d'août 2026.

- Render gratuit : 512 Mo de RAM, mise en veille après 15 minutes d'inactivité,
  environ une minute de réveil. **Les deux services étant en chaîne**, le premier
  appel après une longue pause peut demander deux minutes. Signale-le dans le mode
  d'emploi : il faut réveiller les deux URL avant une démonstration.
- Supabase gratuit : 500 Mo, **projet mis en pause après une semaine sans
  activité**. La reprise se fait à la main depuis le tableau de bord, et les
  projets restent restaurables quatre-vingt-dix jours. Mentionne-le en tête du
  mode d'emploi : c'est le piège du jour de la soutenance, si personne n'a touché
  à l'application depuis quinze jours.
- Vercel gratuit : suffisant pour un bundle statique, HTTPS inclus.
