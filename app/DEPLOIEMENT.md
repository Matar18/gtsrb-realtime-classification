# Déploiement gratuit — GTSRB

> **À vérifier avant chaque démonstration :** Supabase peut mettre un projet
> gratuit en pause après une semaine de faible activité. Le reprendre depuis le
> tableau de bord, puis réveiller séparément les deux services Render. Un service
> Render gratuit s'endort après 15 minutes sans trafic et son redémarrage prend
> environ une minute ; le premier appel applicatif peut donc cumuler deux réveils.

Cette procédure publie le front React sur Vercel, les API Django et
FastAPI sur Render, et PostgreSQL sur Supabase. Le navigateur reste sur l'origine
Vercel : `/api/*` est relayé par Vercel vers Django, comme le proxy Vite en local.

## 1. Préparer les comptes et le dépôt

1. Pousser la racine de ce dépôt sur GitHub, GitLab ou Bitbucket.
2. Créer des comptes gratuits sur [Supabase](https://supabase.com),
   [Render](https://render.com) et [Vercel](https://vercel.com).
3. Générer une clé partagée forte, par exemple avec `openssl rand -base64 32`.
   Elle sera saisie comme `API_KEY` côté FastAPI et comme
   `PREDICTION_API_KEY` côté Django. Ne jamais la committer.

Les noms de services du Blueprint déterminent les URL utilisées par les fichiers
de configuration :

- `https://gtsrb-prediction-api-ism.onrender.com`
- `https://gtsrb-backend-ism.onrender.com`

Si Render impose un autre nom (par exemple parce qu'un nom est déjà pris),
modifier avant le déploiement `PREDICTION_API_URL` dans `render.yaml` et la
`destination` dans `frontend/vercel.json` pour reprendre les URL réellement
affichées par Render.

## 2. Créer PostgreSQL sur Supabase

1. Dans Supabase, créer une organisation puis un projet Free. Conserver le mot
   de passe de base de données choisi à cette étape.
2. Ouvrir le projet, cliquer **Connect**, puis sélectionner **Session pooler**.
3. Relever l'hôte, la région, la référence du projet et le mot de passe choisi
   à l'étape 1. Utiliser exclusivement le pooler Supavisor en mode session, sur
   le port `5432`, assemblés en une seule URL au format attendu par
   `config/settings.py` :

   ```text
   DB_URL=postgresql://postgres.<ref-du-projet>:<mot-de-passe-du-projet>@aws-0-<region>.pooler.supabase.com:5432/postgres
   ```

Ne pas utiliser `db.<ref>.supabase.co` : la connexion directe du plan gratuit est
IPv6. Ne pas utiliser non plus le port `6543` du mode transaction : les
migrations Django ont besoin de conserver la même session pour leur verrou.

Il n'y a pas de schéma à importer manuellement. Au démarrage du conteneur,
`python manage.py migrate` crée les tables avant que gunicorn ne démarre (voir
la commande `CMD` du `Dockerfile` du backend).

## 3. Déployer les deux services Render

1. Dans Render, choisir **New > Blueprint** et connecter le dépôt.
2. Indiquer `app/render.yaml` comme chemin du Blueprint (le fichier n'est pas à
   la racine du dépôt), puis lancer sa création.
3. Saisir les valeurs marquées `sync: false` lorsque Render les demande :

   | Service | Variable | Valeur à saisir |
   |---|---|---|
   | `gtsrb-prediction-api-ism` | `API_KEY` | la clé partagée générée à l'étape 1 |
   | `gtsrb-backend-ism` | `DB_URL` | URL `postgresql://` du pooler session ci-dessus |
   | `gtsrb-backend-ism` | `PREDICTION_API_KEY` | exactement la même clé partagée |
   | `gtsrb-backend-ism` | `CORS_ORIGINS` | URL HTTPS Vercel finale ; une URL provisoire acceptable au premier déploiement |

Le Blueprint fournit déjà les autres valeurs :

- FastAPI : `ENVIRONMENT=production`, `CONFIDENCE_THRESHOLD=0.70`,
  `MODEL_PATH=/srv/models/modele_cnn_quantifie.tflite` ;
- Django : `PREDICTION_API_URL`, `DJANGO_DEBUG=false`,
  `DJANGO_ALLOWED_HOSTS=*`, et `DJANGO_SECRET_KEY` généré automatiquement par
  Render (`generateValue: true`) — aucune saisie manuelle nécessaire.

Le contexte Docker de FastAPI est volontairement `.` (racine du dépôt), car son
Dockerfile copie `models/`. Celui du backend est `./app/backend`.

### Vérifier Render

Attendre que les deux déploiements soient verts, puis ouvrir :

```text
https://gtsrb-prediction-api-ism.onrender.com/api/v1/ready
https://gtsrb-backend-ism.onrender.com/actuator/health
```

La première URL doit répondre avec un état `ready`; la seconde avec un état
`UP`. Dans les journaux du backend, vérifier aussi que `python manage.py
migrate` a bien appliqué ses migrations au démarrage et qu'aucune erreur de
connexion PostgreSQL n'apparaît.

## 4. Déployer le front sur Vercel

1. Dans Vercel, choisir **Add New > Project**, importer le même dépôt et définir
   **Root Directory** à `app/frontend`.
2. Vercel doit détecter Vite. Conserver `npm run build` comme commande de
   build ; `vercel.json` fixe la sortie à `dist`.
3. Aucune variable d'environnement Vercel n'est requise : le front continue
   d'appeler le chemin relatif `/api`, et la destination Render est déclarée dans
   `vercel.json`.
4. Déployer et relever l'URL HTTPS `https://<projet>.vercel.app`.
5. Dans Render, remplacer la valeur de `CORS_ORIGINS` du backend par cette URL
   exacte, sans barre finale, puis redéployer le backend. Le proxy Vercel rend
   normalement CORS inutile pour le navigateur, mais cette valeur garde la
   configuration explicite et sûre pour d'éventuels accès directs.

Le second rewrite de `vercel.json` renvoie les routes React (`/webcam`, etc.)
vers `index.html`; le rewrite `/api` doit rester placé avant celui-ci.

## 5. Recette de bout en bout

1. Ouvrir directement les deux URL Render ci-dessus pour réveiller les services.
2. Ouvrir l'URL Vercel et vérifier l'historique ou l'état exposé par le backend.
3. Envoyer une image et confirmer qu'une prédiction est renvoyée et enregistrée.
4. Ouvrir `https://<projet>.vercel.app/webcam`, autoriser la caméra et lancer une
   prédiction. L'URL doit commencer par `https://`, condition de `getUserMedia`.
5. Dans les outils réseau du navigateur, confirmer que les appels ciblent
   `https://<projet>.vercel.app/api/...`, et non directement `onrender.com`.

## Limites gratuites vérifiées en août 2026

- Render met les web services Free en veille après 15 minutes sans requête ; le
  réveil prend environ une minute. Les 750 heures gratuites mensuelles sont
  partagées par workspace. Render PostgreSQL gratuit expire après 30 jours : il
  n'est volontairement pas utilisé ici.
- Supabase Free comprend 500 Mo de base et peut mettre en pause un projet après
  une semaine de faible activité. La documentation actuelle annonce une fenêtre
  d'un an pour la restauration en un clic depuis le tableau de bord (l'ancienne
  limite de 90 jours n'est plus actuelle).
- Vercel Hobby convient à ce bundle statique et fournit automatiquement une URL
  HTTPS. Ses quotas restent soumis aux limites du plan Hobby.

Les offres évoluent : relire les pages officielles [Render Free](https://render.com/docs/free),
[Supabase Pricing](https://supabase.com/pricing), [Supabase Project Pausing](https://supabase.com/docs/guides/platform/free-project-pausing)
et [Vercel Limits](https://vercel.com/docs/limits) avant une soutenance.
