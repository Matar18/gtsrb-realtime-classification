# Front — Angular 22

Interface de l'application de reconnaissance de panneaux. Elle consomme
uniquement le backend Spring Boot ; elle n'appelle jamais le service d'inférence
FastAPI directement.

```
Angular  ──►  Spring Boot  ──(OpenFeign)──►  FastAPI  ──►  modèle TFLite
 :4200           :8080                         :8000
```

**Angular 22 · composants autonomes · signaux · chargement paresseux**

---

## Les quatre écrans

| Route | Rôle |
|---|---|
| `/reconnaitre` | téléverser une image, voir la classe et la confiance. **Historisé.** |
| `/webcam` | démonstration temps réel avec latence et FPS mesurés. **Non historisé.** |
| `/historique` | liste paginée des reconnaissances conservées |
| `/statistiques` | volumétrie, taux d'abstention, répartition par panneau |

---

## Structure

```
src/app/
├── core/
│   ├── models/prediction.model.ts     interfaces reflétant les DTO du backend
│   └── services/prediction.service.ts unique point d'accès HTTP
├── pages/
│   ├── upload/          téléversement
│   ├── webcam/          flux temps réel
│   ├── historique/      liste paginée
│   └── statistiques/    tableau de bord
├── shared/
│   └── carte-prediction.ts            affichage d'un résultat
├── app.routes.ts        routes, toutes en chargement paresseux
└── app.config.ts        HttpClient, routeur, locale française
```

Chaque page est un **chunk séparé** : un utilisateur qui consulte les
statistiques ne télécharge pas le code de la webcam.

```
main            272,82 kB   (75,10 kB transférés)
upload            7,58 kB
webcam            6,97 kB
historique        4,32 kB
statistiques      4,25 kB
```

---

## Décisions de conception

**Une seule requête d'analyse à la fois.** Une caméra produit trente images par
seconde. Sans garde-fou, le composant lancerait trente requêtes par seconde et
saturerait le réseau bien avant le modèle. L'image suivante n'est envoyée
qu'une fois la précédente revenue. La cadence s'ajuste donc d'elle-même à ce que
la chaîne peut absorber.

**Le cadre central.** Le modèle classe un panneau déjà cadré, il ne sait pas le
localiser. On n'envoie que le contenu d'un carré central et l'utilisateur y
présente le panneau. C'est une limite assumée du projet, documentée dans le
mémoire, pas un raccourci d'implémentation.

**La caméra est libérée dans `ngOnDestroy`.** Sans cela, le voyant de la webcam
reste allumé après avoir quitté la page. Les utilisateurs le remarquent
immédiatement, et à juste titre.

**Le drapeau `reliable` gouverne l'affichage.** Sous le seuil, on n'annonce pas
la classe : cadre rouge, mention « Incertain », message d'explication. C'est le
comportement attendu d'un système d'aide à la conduite — mieux vaut ne rien
afficher qu'afficher une limitation erronée.

**Deux cadences distinctes sont affichées.** La latence de traitement mesure
l'aller-retour vers le serveur ; les images par seconde mesurent le rythme réel
de la boucle. La seconde est toujours bien inférieure à l'inverse de la
première : c'est la caméra qui impose son rythme, pas le modèle.

**La locale française est enregistrée explicitement.** Sans
`registerLocaleData(localeFr)`, les pipes afficheraient « 96.9% » au lieu de
« 96,9 % ».

**Les erreurs du backend sont réutilisées telles quelles.** Le service traduit
`{ error: { code, message } }` en message lisible, plutôt que d'afficher le
message générique d'Angular qui ne dit rien à l'utilisateur.

---

## Démarrage

**Prérequis** : Node 22, le backend Spring Boot sur le port 8080, et le service
FastAPI sur le port 8000.

```bash
cd app/frontend
npm install
npm start
```

L'application est servie sur `http://localhost:4200`. Le fichier
`proxy.conf.json` renvoie `/api` vers `http://localhost:8080` : le navigateur ne
voit qu'une seule origine, il n'y a donc pas de question de CORS en
développement.

**Attention pour la webcam** : les navigateurs n'autorisent `getUserMedia` que
sur une origine sécurisée. `localhost` est considéré comme sûr, mais une
adresse IP de réseau local ne l'est pas — il faudrait alors du HTTPS.

### Tests

```bash
npm test
```

15 tests, exécutés par Vitest en moins de trois secondes.

| Fichier | Ce qu'il vérifie |
|---|---|
| `prediction.service.spec.ts` | le champ `file` du multipart, le corps JSON du flux, les paramètres de pagination, la reprise du message d'erreur du backend, le cas serveur injoignable |
| `carte-prediction.spec.ts` | l'affichage bascule bien sur « Incertain » sous le seuil, et n'annonce alors aucune certitude |
| `upload.spec.ts` | un fichier non-image est refusé **sans appel réseau** ; le résultat et l'erreur du backend s'affichent |
| `statistiques.spec.ts` | les agrégats se rendent, et une base vide n'écrase pas l'affichage sur des moyennes nulles |

Le test des statistiques fournit explicitement `LOCALE_ID` : sans lui, les pipes
rendraient « 33.3 % » au lieu de « 33,3 % » et le test laisserait passer une
régression d'affichage.

### Production

```bash
npm run build
```

Le résultat est dans `dist/frontend/browser`, à servir par n'importe quel serveur
statique. L'image Docker fournie utilise nginx et relaie `/api` vers le backend.

```bash
cd app && docker compose up --build     # base + FastAPI + backend + front
```

---

## Un point de vigilance sur la pagination

L'interface `Page<T>` reflète le format **plat** de Spring Data : `content`,
`totalElements`, `totalPages`, `number`, `first`, `last`.

C'est le comportement par défaut de Spring Boot 4.1, mais il est **déprécié**.
Le backend fige explicitement `spring.data.web.pageable.serialization-mode:
direct` pour éviter qu'une montée de version ne change le contrat en silence.

Le jour où l'on migrera vers `via_dto`, ces champs passeront sous un objet
`page` et il faudra adapter l'interface en conséquence. Le commentaire est
présent des deux côtés.
