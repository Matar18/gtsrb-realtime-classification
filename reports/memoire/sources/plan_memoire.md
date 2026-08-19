# Plan détaillé — Mini-mémoire DL (Sujet 12, GTSRB temps réel)

Cible : 15–20 pages hors annexes. Budget indicatif entre parenthèses.

---

## Où trouver les chiffres

Tous les résultats sont régénérés à chaque exécution des notebooks. **Ne jamais
recopier un chiffre de mémoire** : le prendre dans ces fichiers.

| Fichier | Contenu |
|---|---|
| `reports/synthese_resultats.csv` | tableau récapitulatif complet |
| `reports/comparaison_versions.csv` | Keras / TFLite float32 / TFLite quantifié |
| `reports/performance_par_classe.csv` | précision, rappel, F1 pour les 43 classes |
| `reports/confusions.csv` | toutes les confusions, triées |
| `reports/seuils_abstention.csv` | part traitée / exactitude selon le seuil |
| `reports/figures/` | les 8 figures du notebook principal + celles de l'annexe |

**Faits stables**, indépendants de l'exécution :

- GTSRB : 39 209 images d'apprentissage, 12 630 de test officiel, 43 classes.
- Déséquilibre : 210 images pour la classe la plus rare (Limitation 20 km/h),
  2 250 pour la plus fréquente (Limitation 50 km/h) — rapport 10,7:1.
- Tailles natives : 25×25 à 243×225 px, médiane 43×43.
- Structure en séries : 30 clichés consécutifs par panneau physique, 1 307 séries.
- Entrée du réseau : 32×32, pixels ramenés entre 0 et 1.
- Architecture : `Conv2D(32) → MaxPool → Conv2D(64) → MaxPool → Conv2D(128) →
  MaxPool → Flatten → Dense(256) → Dropout(0,5) → Dense(43, softmax)`.
- Augmentation : rotation ±10°, zoom 15 %, translations 10 %. Pas de symétrie
  horizontale — elle inverserait le sens des flèches directionnelles.
- Optimiseur Adam, perte `categorical_crossentropy`, lots de 64, 15 tours maximum,
  `EarlyStopping` sur la perte de validation (patience 3, meilleurs poids
  restaurés).
- Découpage : `train_test_split`, 20 % de test, stratifié, graine 42.
- Mesure de latence : 20 prédictions de rodage, puis 200 chronométrées ; on
  reporte moyenne et 95ᵉ centile.

---

## 1. Introduction (1,5 p.) — **rédigée**

Contexte ADAS ; la contrainte n'est pas l'exactitude mais le budget de calcul et
la validité de la mesure ; question de recherche ; six contributions ;
organisation.

## 2. État de l'art (2 p.)

- GTSRB et la compétition IJCNN 2011 (Stallkamp et al.).
- Architectures fondatrices : CNN multi-échelle (Sermanet & LeCun), comité de CNN
  (Cireşan et al.), Spatial Transformer Networks (Jaderberg et al.).
- Réseaux efficaces : MobileNet, ShuffleNet, EfficientNet.
- Compression : quantification (Jacob et al.), élagage (Han et al.), distillation
  (Hinton et al.).
- Travaux temps réel sur GTSRB : les deux articles de `reports/references/`.
- **Positionnement.** La littérature vise le SOTA en exactitude sans budget de
  latence, et rapporte souvent des scores obtenus par découpage aléatoire. Nous
  fixons le budget d'abord, et nous mesurons ce que le protocole d'évaluation
  déplace.

## 3. Données (2 p.)

- Source, licence, volumétrie, structure en séries de 30 clichés.
- Distribution des classes → `figures/distribution_classes.png`.
- Aperçu des 43 panneaux → `figures/apercu_classes.png`. Souligner les familles
  visuellement proches : c'est l'hypothèse qui sera vérifiée en section 6.
- Choix du 32×32 et ce qu'il fait perdre.
- Augmentation → `figures/effet_augmentation.png`.
- Limites : images allemandes, cadrage déjà fourni (pas de détection), conditions
  météo et nocturnes sous-représentées, aucune donnée ouest-africaine.

## 4. Méthodologie (2,5 p.)

- Schéma de l'architecture + tableau des paramètres par couche.
- Justification des choix : profondeur croissante des filtres, `Dropout(0,5)`,
  augmentation sans symétrie horizontale.
- Perte, optimiseur, `EarlyStopping`.
- **Les deux protocoles d'évaluation**, exposés côte à côte : découpage aléatoire
  stratifié d'une part, jeu de test officiel d'autre part. Expliquer ici la
  structure en séries et pourquoi elle biaise le premier.
- Protocole de mesure de latence.
- Chaîne de compression : conversion TFLite puis `Optimize.DEFAULT`.
- Détail technique à mentionner : `cv2.imread` renvoie du BGR, converti en RGB —
  sans quoi le modèle apprendrait sur des couleurs inversées.

## 5. Résultats (3 p.)

- Courbes d'apprentissage → `figures/courbes_apprentissage.png`. Commenter le fait
  que la validation dépasse l'apprentissage (effet du dropout et de
  l'augmentation).
- **Tableau 1 — les deux évaluations.** Découpage aléatoire vs test officiel, et
  l'écart en points.
- **Tableau 2 — les trois versions du modèle.** Exactitude, taille, latence
  moyenne, 95ᵉ centile, images/seconde. Source : `comparaison_versions.csv`.
- Décomposition du gain de vitesse : ce qui revient au format TFLite, ce qui
  revient à la quantification.
- Prédictions d'exemples → `figures/predictions_exemples.png`.
- Rapport par classe : 10 meilleures, 10 pires.
- Matrice de confusion → `figures/matrice_confusion.png` + top-12 des confusions.
- Effet du seuil d'abstention → `seuils_abstention.csv`.

## 6. Discussion (2 p.)

- **L'écart entre les deux évaluations.** Les deux chiffres sont exacts, ils ne
  mesurent pas la même chose. Expliquer pourquoi seule la seconde question a un
  sens pour un système embarqué, et pourquoi tant de travaux publient la première.
- **Le compromis vitesse-exactitude est quasi inexistant.** Interpréter les gains
  de taille et de latence face au coût en exactitude. Expliquer la robustesse à la
  quantification par l'argument de l'ordre des scores.
- **Analyse d'erreurs.** Les confusions sont sémantiquement structurées :
  limitations de vitesse entre elles, triangles de danger entre eux. Relier à la
  résolution 32×32 — le réseau lit la forme et la couleur, pas le détail interne.
- **Calibration et abstention.** Écart de confiance entre bonnes réponses et
  erreurs ; les erreurs très assurées qu'aucun seuil ne rattrape.
- **Biais.** Déséquilibre des classes, panneaux allemands, absence de conditions
  dégradées.
- **Éthique et sécurité.** Une erreur 70→30 n'a pas le même coût qu'une erreur
  30→70. Le système est une aide, pas une décision. Robustesse aux attaques par
  autocollants (Eykholt et al.).

## 7. L'outil (2 p.)

- Architecture logicielle (schéma des modules).
- Captures d'écran.
- Mode d'emploi.
- Latence bout-en-bout mesurée (capture → prétraitement → inférence → affichage),
  FPS affichés.

## 8. Conclusion et perspectives (1 p.)

- Réponse chiffrée aux trois interrogations de la section 1.3.
- Perspectives : quantification int8 complète avec jeu représentatif, entrée en
  48×48, découpage par série pour un apprentissage plus robuste, collecte d'un jeu
  local, passage de la classification à la détection (YOLO/SSD).

## 9. Bibliographie + annexes (1,5 p.)

- 8 à 12 références, format normalisé.
- Annexes : rapport de classification complet sur 43 classes, matrice de confusion
  pleine, extraits de code.

---

## Reste à faire

1. **Lancer `notebooks/01_projet_dl.ipynb`** puis `02_analyse_erreurs.ipynb`, et
   relever les chiffres dans `reports/`.
2. **Constituer la bibliographie** (8 à 12 références vérifiées).
3. **Développer l'outil temps réel** — détecteur sur flux vidéo avec affichage des
   FPS. Le livrable « démo » et la section 7 en dépendent.
4. **Nommer le binôme et l'encadrant** sur la page de garde.
5. **Étude d'ablation** — exigée par la section 5 du plan type, elle n'existe pas
   encore. Minimum viable : réentraîner trois variantes courtes du réseau (sans
   augmentation / sans `Dropout` / avec une entrée 48×48) et comparer leur
   exactitude sur le test officiel.
