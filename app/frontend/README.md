# Front — React 18 + Vite

Interface de l'application de reconnaissance de panneaux. Elle consomme
uniquement le backend Django ; elle n'appelle jamais le service d'inférence
FastAPI directement.

```
React    ──►  Django          ──(httpx)──►  FastAPI  ──►  modèle TFLite
   :4200         :8080                          :8000
```

**React 18 · TypeScript · react-router-dom 6 · Vite**

> Cette interface est une réécriture à l'identique de la version Angular 22
> d'origine : mêmes écrans, mêmes textes, même thème visuel, même
> comportement — y compris ses quelques particularités documentées plus bas.
> Seul le framework a changé ; le contrat avec le backend n'a pas bougé.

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
src/
├── api/
│   ├── types.ts                 interfaces reflétant les DTO du backend
│   └── predictionService.ts     unique point d'accès HTTP + traduction des erreurs
├── pages/
│   ├── Upload.tsx                téléversement
│   ├── Webcam.tsx                 flux temps réel
│   ├── Historique.tsx             liste paginée
│   └── Statistiques.tsx           tableau de bord
├── components/
│   └── CartePrediction.tsx        affichage d'un résultat
├── icons.tsx                      icônes SVG partagées
├── format.ts                       formatage nombres/pourcentages en locale fr-FR
├── App.tsx                          mise en page, navigation (NavLink/Outlet)
└── main.tsx                          point d'entrée, montage du routeur
```

Chaque page est chargée par React Router ; le découpage en chunks est géré par
Vite au build (`vite build` scinde automatiquement par import dynamique — la
configuration actuelle charge tout en un seul bundle, comme la majorité des
SPA de cette taille).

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

**La caméra est libérée à la sortie de la page** (nettoyage dans un `useEffect`).
Sans cela, le voyant de la webcam reste allumé après avoir quitté la page. Les
utilisateurs le remarquent immédiatement, et à juste titre.

**Le drapeau `reliable` gouverne l'affichage.** Sous le seuil, on n'annonce pas
la classe : cadre rouge, mention « Incertain », message d'explication. C'est le
comportement attendu d'un système d'aide à la conduite — mieux vaut ne rien
afficher qu'afficher une limitation erronée.

**Deux cadences distinctes sont affichées.** La latence de traitement mesure
l'aller-retour vers le serveur ; les images par seconde mesurent le rythme réel
de la boucle. La seconde est toujours bien inférieure à l'inverse de la
première : c'est la caméra qui impose son rythme, pas le modèle.

**Le seuil d'abstention est lu via une ref, pas directement depuis le state.**
La boucle d'analyse webcam capture son callback une fois au démarrage
(`requestAnimationFrame`) ; sans cette ref, un changement de seuil en cours de
séance ne serait pris en compte qu'à la prochaine ouverture de caméra — un
piège classique de fermeture (closure) obsolète en React.

**La locale française est appliquée via `Intl.NumberFormat('fr-FR', …)`.** Sans
cela, les nombres s'afficheraient « 96.9% » au lieu de « 96,9 % ».

**Les erreurs du backend sont réutilisées telles quelles.** Le service traduit
`{ error: { code, message } }` en message lisible, plutôt que d'afficher un
message générique qui ne dit rien à l'utilisateur.

---

## Démarrage

**Prérequis** : Node 22, le backend Django sur le port 8080, et le service
FastAPI sur le port 8000.

```bash
cd app/frontend
npm install
npm run dev
```

L'application est servie sur `http://localhost:5173` en développement (port
Vite par défaut) et sur `http://localhost:4200` une fois construite et servie
par le conteneur nginx fourni. `vite.config.ts` renvoie `/api` vers
`http://localhost:8080` : le navigateur ne voit qu'une seule origine, il n'y a
donc pas de question de CORS en développement.

**Attention pour la webcam** : les navigateurs n'autorisent `getUserMedia` que
sur une origine sécurisée. `localhost` est considéré comme sûr, mais une
adresse IP de réseau local ne l'est pas — il faudrait alors du HTTPS.

### Tests

```bash
npm test
```

27 tests, exécutés par Vitest en quelques secondes.

| Fichier | Ce qu'il vérifie |
|---|---|
| `api/predictionService.test.ts` | le champ `file` du multipart, le corps JSON du flux, les paramètres de pagination, la reprise du message d'erreur du backend, le cas serveur injoignable |
| `components/CartePrediction.test.tsx` | l'affichage bascule bien sur « Incertain » sous le seuil, et n'annonce alors aucune certitude |
| `pages/Upload.test.tsx` | un fichier non-image est refusé **sans appel réseau** ; le résultat et l'erreur du backend s'affichent |
| `pages/Historique.test.tsx` | état vide, pagination, désactivation des boutons en bordure |
| `pages/Statistiques.test.tsx` | les agrégats se rendent, et une base vide n'écrase pas l'affichage sur des moyennes nulles |
| `format.test.ts` | formatage des nombres et pourcentages en locale française |

### Production

```bash
npm run build
```

Le résultat est dans `dist/`, à servir par n'importe quel serveur statique.
L'image Docker fournie utilise nginx et relaie `/api` vers le backend.

```bash
cd app && docker compose up --build     # base + FastAPI + backend + front
```

---

## Deux particularités conservées à l'identique

Cette réécriture visait une fidélité totale au rendu et au comportement
d'origine — y compris deux points qui, dans l'absolu, mériteraient d'être
corrigés mais n'ont **volontairement pas** été touchés pour ne rien changer au
site actuel :

**Une moyenne exactement à 0 s'affiche comme « — ».** `Statistiques.tsx` teste
la valeur avec `valeur ? formatter(valeur) : '—'` : `0` étant falsy en
JavaScript, il est traité comme une absence de donnée, au même titre que
`null`. C'est le comportement de la version Angular d'origine, reproduit tel
quel.

**Les couleurs de l'état « incertain » restent celles de l'ancien thème clair.**
`CartePrediction.css` conserve une teinte rouge et un fond clair qui
détonent avec le thème sombre du reste de l'interface — un résidu non nettoyé
de la feuille de style Angular d'origine, repris à l'identique plutôt que
« corrigé » à l'insu de l'utilisateur.

---

## Un point de vigilance sur la pagination

L'interface `Page<T>` reflète le format **plat** exposé par le backend :
`content`, `totalElements`, `totalPages`, `number`, `first`, `last`. C'est le
même contrat que consommait déjà la version Angular ; il n'a pas changé avec
la réécriture du backend en Django.
