/**
 * Génère le guide de synthèse du projet — un document court destiné à
 * comprendre et expliquer l'ensemble rapidement.
 *
 *   node generer_synthese.js
 */

const {
  Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType,
  PageBreak, LevelFormat, convertInchesToTwip, Footer, PageNumber,
  Table, TableRow, TableCell, WidthType, ShadingType, BorderStyle,
} = require("docx");
const fs = require("fs");
const path = require("path");

// Les chemins sont résolus depuis la racine du projet, pas depuis __dirname :
// ces scripts vivent dans reports/memoire/sources/ et écrivent dans
// reports/memoire/. Un chemin relatif à __dirname casserait au moindre
// déplacement de fichier.
const RACINE_PROJET = path.resolve(__dirname, "..", "..", "..");
const DOSSIER_SORTIE = path.join(RACINE_PROJET, "reports", "memoire");

const LARGEUR = 8700;

// ---------------------------------------------------------------------------

const p = (texte) =>
  new Paragraph({
    children: [new TextRun({ text: texte })],
    alignment: AlignmentType.JUSTIFIED,
    spacing: { after: 140, line: 300 },
  });

const riche = (morceaux) =>
  new Paragraph({
    children: morceaux.map((m) =>
      typeof m === "string"
        ? new TextRun({ text: m })
        : new TextRun({ text: m.t, bold: m.b, italics: m.i })
    ),
    alignment: AlignmentType.JUSTIFIED,
    spacing: { after: 140, line: 300 },
  });

const h1 = (t) =>
  new Paragraph({ text: t, heading: HeadingLevel.HEADING_1, spacing: { before: 320, after: 180 } });

const h2 = (t) =>
  new Paragraph({ text: t, heading: HeadingLevel.HEADING_2, spacing: { before: 240, after: 120 } });

const puce = (t) =>
  new Paragraph({
    children: [new TextRun(t)],
    numbering: { reference: "puces", level: 0 },
    alignment: AlignmentType.JUSTIFIED,
    spacing: { after: 80, line: 300 },
  });

const sautDePage = () => new Paragraph({ children: [new PageBreak()] });

const vide = (n = 1) =>
  Array.from({ length: n }, () => new Paragraph({ children: [], spacing: { after: 100 } }));

const centre = (texte, taille, gras = false, italique = false) =>
  new Paragraph({
    children: [new TextRun({ text: texte, size: taille, bold: gras, italics: italique })],
    alignment: AlignmentType.CENTER,
    spacing: { after: 120 },
  });

/** Encadré « à retenir » — la phrase à savoir répéter en soutenance. */
const aRetenir = (texte) =>
  new Paragraph({
    children: [new TextRun({ text: texte, bold: true, size: 22 })],
    alignment: AlignmentType.JUSTIFIED,
    spacing: { before: 120, after: 200, line: 300 },
    shading: { type: ShadingType.CLEAR, fill: "F0F4F8" },
    border: { left: { style: BorderStyle.SINGLE, size: 18, color: "1F6FEB", space: 10 } },
    indent: { left: 120, right: 120 },
  });

const cellule = (contenu, largeur, options = {}) =>
  new TableCell({
    width: { size: largeur, type: WidthType.DXA },
    shading: options.entete ? { type: ShadingType.CLEAR, fill: "E7E9EC" } : undefined,
    margins: { top: 60, bottom: 60, left: 100, right: 100 },
    children: [
      new Paragraph({
        children: [new TextRun({ text: String(contenu), bold: !!options.entete, size: 19 })],
        alignment: options.alignment || AlignmentType.LEFT,
        spacing: { after: 0, line: 240 },
      }),
    ],
  });

const tableau = (entetes, lignes, poids, alignements = []) => {
  const somme = poids.reduce((a, b) => a + b, 0);
  const largeurs = poids.map((v) => Math.round((v / somme) * LARGEUR));
  largeurs[largeurs.length - 1] += LARGEUR - largeurs.reduce((a, b) => a + b, 0);

  const aligne = (i) =>
    alignements[i] === "droite" ? AlignmentType.RIGHT
      : alignements[i] === "centre" ? AlignmentType.CENTER
        : AlignmentType.LEFT;

  return new Table({
    columnWidths: largeurs,
    width: { size: LARGEUR, type: WidthType.DXA },
    rows: [
      new TableRow({
        tableHeader: true,
        children: entetes.map((e, i) =>
          cellule(e, largeurs[i], { entete: true, alignment: aligne(i) })),
      }),
      ...lignes.map((ligne) =>
        new TableRow({
          cantSplit: true,
          children: ligne.map((v, i) => cellule(v, largeurs[i], { alignment: aligne(i) })),
        })),
    ],
  });
};

const legende = (t) =>
  new Paragraph({
    children: [new TextRun({ text: t, size: 18, italics: true })],
    alignment: AlignmentType.CENTER,
    spacing: { before: 60, after: 200 },
  });

// ===========================================================================

const corps = [
  ...vide(2),
  centre("GUIDE DE SYNTHÈSE DU PROJET", 22, true),
  ...vide(1),
  centre("Reconnaissance de panneaux de signalisation", 34, true),
  centre("sous contrainte temps réel", 34, true),
  ...vide(1),
  centre(
    "Ce que fait chaque élément du projet, et pourquoi nous l'avons fait",
    22, false, true
  ),
  ...vide(3),
  centre("Elolo Nelsam Kudzo GUMEDZOE-HOSETO  ·  Matar NDOYE", 22, true),
  centre("Encadré par Monsieur Ahmeth Bachir DIOUF", 20),
  ...vide(1),
  centre("M1 Intelligence Artificielle et Data Science — ISM", 20),
  centre("Année universitaire 2025-2026", 20),
  sautDePage(),

  // =========================================================================
  h1("Le projet en une page"),

  h2("Le problème"),
  p(
    "Un véhicule qui lit les panneaux de signalisation doit décider vite. Un système qui donne " +
    "la bonne réponse trop tard ne sert à rien : à 90 km/h, une voiture parcourt vingt-cinq " +
    "mètres par seconde. Or les modèles les plus exacts de la littérature comptent des dizaines " +
    "de millions de paramètres et tournent sur des cartes graphiques — ce qu'un calculateur " +
    "embarqué n'a pas."
  ),

  h2("La question posée"),
  riche([
    { t: "Quel prix paie-t-on en exactitude pour gagner en vitesse et en mémoire ?", b: true },
    " Autrement dit : jusqu'où peut-on rétrécir un modèle avant qu'il ne devienne mauvais ?",
  ]),

  h2("Ce que nous avons trouvé"),
  aRetenir(
    "Il n'y a pratiquement pas de compromis à faire. Le modèle le plus petit et le plus " +
    "rapide est aussi le plus exact. Ce n'est pas ce que nous attendions."
  ),
  p("Trois résultats principaux, chacun contre-intuitif à sa manière."),
  puce(
    "La façon d'évaluer déplace le résultat de 2,66 points. Le même modèle obtient 99,58 % ou " +
    "96,92 % selon la méthode employée. C'est pour cela que tant de travaux en ligne annoncent " +
    "99 % sur ce jeu de données."
  ),
  puce(
    "Compresser le modèle ne coûte rien. Passer les poids de 32 à 8 bits réduit le fichier de " +
    "91 % et ne change pas l'exactitude."
  ),
  puce(
    "L'apprentissage par transfert échoue. MobileNetV2, pré-entraîné sur 1,2 million d'images, " +
    "plafonne à 79,41 % contre 96,92 % pour notre petit réseau entraîné à partir de zéro."
  ),

  h2("Les chiffres à connaître par cœur"),
  tableau(
    ["Grandeur", "Valeur"],
    [
      ["Jeu de données", "GTSRB — 43 classes de panneaux allemands"],
      ["Images d'apprentissage", "31 367"],
      ["Images de test officielles", "12 630"],
      ["Paramètres du réseau", "235 627"],
      ["Exactitude (test officiel)", "96,92 %"],
      ["Taille du modèle compressé", "0,24 Mo (contre 2,74 Mo)"],
      ["Temps d'inférence", "0,057 ms par image (quantification dynamique)"],
      ["Durée d'entraînement", "10,8 minutes sur processeur"],
    ],
    [4, 6]
  ),
  legende("Les valeurs les plus susceptibles d'être demandées en soutenance."),
  sautDePage(),

  // =========================================================================
  h1("Les notebooks, un par un"),
  p(
    "Cinq notebooks, à exécuter dans l'ordre. Chacun répond à une question précise et produit " +
    "des fichiers que les suivants — et le mémoire — réutilisent."
  ),

  h2("01 — Le notebook principal"),
  riche([{ t: "Ce qu'il fait. ", b: true },
    "Il charge les 39 209 images, entraîne le réseau convolutif, l'évalue de deux manières " +
    "différentes, puis le comprime au format TensorFlow Lite.",
  ]),
  riche([{ t: "Pourquoi. ", b: true },
    "C'est le cœur du projet. La partie originale n'est pas l'entraînement — n'importe quel " +
    "tutoriel le fait — mais la double évaluation. Nous mesurons le même modèle avec la " +
    "méthode habituelle, puis avec le jeu de test officiel, et nous comparons.",
  ]),
  riche([{ t: "Le point à expliquer. ", b: true },
    "Dans GTSRB, chaque panneau a été photographié trente fois de suite depuis une voiture qui " +
    "s'en approche. Ces trente photos se ressemblent énormément. Si on découpe au hasard, " +
    "certaines partent en apprentissage et d'autres en test : le modèle est alors noté sur des " +
    "images qu'il a pratiquement déjà vues. Son score monte artificiellement.",
  ]),
  aRetenir(
    "Découpage aléatoire : 99,58 %. Jeu de test officiel : 96,92 %. Les deux chiffres sont " +
    "exacts, mais un seul répond à la vraie question : le modèle sait-il reconnaître un " +
    "panneau qu'il n'a jamais vu ?"
  ),

  h2("02 — L'analyse des erreurs"),
  riche([{ t: "Ce qu'il fait. ", b: true },
    "Il reprend le modèle entraîné et regarde en détail où il se trompe : performance de " +
    "chacune des 43 classes, matrice de confusion, erreurs commises avec le plus d'assurance, " +
    "et effet d'un seuil d'abstention.",
  ]),
  riche([{ t: "Pourquoi. ", b: true },
    "Un score global de 96,92 % ne dit pas grand-chose. Il faut savoir si les 3 % d'erreurs " +
    "sont réparties au hasard ou concentrées quelque part. Elles sont concentrées.",
  ]),
  riche([{ t: "Ce qu'il révèle. ", b: true },
    "Les erreurs opposent presque toujours des panneaux qui se ressemblent : les limitations de " +
    "vitesse entre elles, les triangles de danger entre eux. Le réseau reconnaît la forme et la " +
    "couleur, mais pas le détail à l'intérieur. C'est la conséquence directe de notre choix " +
    "d'une entrée en 32 × 32 pixels : à cette taille, un chiffre fait dix pixels de haut.",
  ]),
  riche([{ t: "Le cas à ne pas cacher. ", b: true },
    "Le panneau « Passage pour piétons » n'est reconnu qu'une fois sur deux. C'est la classe " +
    "avec le plus fort enjeu de sécurité et le moins d'exemples d'apprentissage. Mieux vaut le " +
    "présenter soi-même que se le faire dire.",
  ]),

  h2("03 — L'apprentissage par transfert"),
  riche([{ t: "Ce qu'il fait. ", b: true },
    "Il prend MobileNetV2, un réseau déjà entraîné sur 1,2 million d'images d'ImageNet, " +
    "remplace sa dernière couche par une couche à 43 sorties, et l'adapte à notre tâche en deux " +
    "étapes : d'abord en gelant tout sauf la nouvelle couche, puis en dégelant les trente " +
    "dernières couches avec un taux d'apprentissage cent fois plus faible.",
  ]),
  riche([{ t: "Pourquoi. ", b: true },
    "C'est la méthode recommandée partout quand on a peu de données. L'idée : les premières " +
    "couches d'un réseau ne détectent que des bords et des textures, identiques pour un chat ou " +
    "un panneau. Les réapprendre serait un gaspillage.",
  ]),
  riche([{ t: "Le résultat, inattendu. ", b: true },
    "MobileNetV2 gelé atteint 72,48 %, et 79,41 % après réglage fin — contre 96,92 % pour notre " +
    "réseau maison. Le transfert échoue, et de loin.",
  ]),
  riche([{ t: "L'explication. ", b: true },
    "ImageNet est fait de photographies d'animaux et d'objets, dont ce qui les distingue est la " +
    "texture, le pelage, la matière. Un panneau, c'est l'inverse : une forme géométrique simple " +
    "et des couleurs imposées par la réglementation. Les caractéristiques apprises sur ImageNet " +
    "ne servent presque à rien ici.",
  ]),
  aRetenir(
    "L'apprentissage par transfert n'est pas automatiquement gagnant. Il l'est quand le nouveau " +
    "domaine ressemble à l'ancien. Les panneaux sont trop loin des photos d'ImageNet."
  ),

  h2("04 — Grad-CAM"),
  riche([{ t: "Ce qu'il fait. ", b: true },
    "Il produit des cartes de chaleur montrant quelles zones de l'image ont pesé sur la " +
    "décision du réseau.",
  ]),
  riche([{ t: "Pourquoi. ", b: true },
    "Pour vérifier que le réseau regarde le panneau, et non son environnement. Le risque est " +
    "réel : nos images viennent de séquences vidéo, donc un panneau donné apparaît toujours " +
    "devant le même décor. Rien n'empêchait le réseau d'apprendre le décor. Aucune mesure " +
    "d'exactitude ne peut détecter ce problème.",
  ]),
  riche([{ t: "Comment ça marche, en une phrase. ", b: true },
    "On regarde de combien le score de la classe prédite augmenterait si chaque zone de l'image " +
    "s'activait davantage ; les zones les plus influentes deviennent les zones chaudes.",
  ]),
  riche([{ t: "La limite à assumer. ", b: true },
    "Avec une entrée de 32 × 32 pixels, la carte de chaleur ne fait que 4 × 4. On peut dire " +
    "« le réseau regarde le centre », pas « le réseau regarde le chiffre ». Il vaut mieux le " +
    "reconnaître que de surinterpréter des taches de couleur.",
  ]),

  h2("05 — Le banc d'essai"),
  riche([{ t: "Ce qu'il fait. ", b: true },
    "Il mesure toutes les versions du modèle avec un protocole identique : 200 images " +
    "différentes, un rodage, la moyenne, la médiane et le 95ᵉ centile, le temps de " +
    "prétraitement séparé du temps d'inférence, la mémoire consommée, et le matériel utilisé.",
  ]),
  riche([{ t: "Pourquoi. ", b: true },
    "Nos premières mesures annonçaient plus de 10 000 images par seconde. Le chiffre était " +
    "exact mais trompeur : une seule image répétée, déjà prétraitée, sans médiane, et sans " +
    "préciser sur quelle machine. Ce notebook corrige les quatre défauts.",
  ]),
  riche([{ t: "Ce qu'il révèle. ", b: true },
    "Une fois le modèle compressé, la lecture et le redimensionnement de l'image coûtent plus " +
    "cher que l'inférence elle-même. Optimiser davantage le réseau serait invisible pour " +
    "l'utilisateur.",
  ]),
  aRetenir(
    "Le goulot d'étranglement s'est déplacé. Le modèle ne représente plus qu'une fraction du " +
    "temps de réponse : c'est le signe qu'on a fini de l'optimiser."
  ),
  riche([{ t: "Il produit aussi. ", b: true },
    "Une quantification entière complète. Notre fichier compressé initial ne convertissait que " +
    "les poids ; les calculs intermédiaires restaient en nombres décimaux. La version complète " +
    "convertit tout, ce qui la rend déployable sur un microcontrôleur dépourvu d'unité de " +
    "calcul décimal.",
  ]),
  sautDePage(),

  // =========================================================================
  h1("L'application"),
  p(
    "Trois services séparés, chacun avec une responsabilité unique. Ce découpage est le point " +
    "le plus susceptible d'être questionné : voici comment le justifier."
  ),

  tableau(
    ["Service", "Technologie", "Ce qu'il fait"],
    [
      ["Service d'inférence", "FastAPI, Python", "sert le modèle ; ne garde rien en mémoire"],
      ["Backend", "Spring Boot 4.1, Java 21", "orchestre, enregistre, calcule les statistiques"],
      ["Front", "Angular 22", "téléversement, webcam, historique, tableau de bord"],
      ["Base de données", "PostgreSQL", "historique des reconnaissances"],
    ],
    [3, 3, 5]
  ),
  legende("Les quatre composants de l'application."),

  h2("Pourquoi trois services et pas un seul"),
  p(
    "La question reviendra. La réponse tient en une raison principale : le modèle évolue à son " +
    "propre rythme. On le réentraîne, on change sa résolution, on le recompresse. Derrière un " +
    "contrat HTTP stable, ces changements n'obligent à toucher ni au backend ni au front."
  ),
  p(
    "Deux raisons secondaires. Le service d'inférence est sans état : on peut en lancer " +
    "plusieurs copies derrière un répartiteur de charge si le trafic augmente, ce qui serait " +
    "impossible s'il gérait aussi la base de données. Et Python est le langage des " +
    "bibliothèques d'apprentissage automatique, quand Java est celui des applications " +
    "d'entreprise : chacun fait ce qu'il fait le mieux."
  ),

  h2("Le rôle d'OpenFeign"),
  p(
    "OpenFeign permet à Spring Boot d'appeler le service Python en écrivant une simple " +
    "interface Java. On déclare les méthodes et les URL ; la bibliothèque engendre le code HTTP. " +
    "Le backend appelle une méthode comme il appellerait n'importe quelle autre, sans manipuler " +
    "de requête ni analyser de réponse."
  ),

  h2("Les décisions à savoir défendre"),
  puce(
    "Le modèle est chargé une seule fois au démarrage du service. Le recharger à chaque requête " +
    "coûterait des centaines de millisecondes pour une inférence qui en prend 0,3 : tout le " +
    "gain de la compression serait perdu."
  ),
  puce(
    "Les analyses issues de la webcam ne sont pas enregistrées en base. Un flux vidéo produit " +
    "plusieurs prédictions par seconde ; les écrire toutes ferait de la base le goulot " +
    "d'étranglement d'une fonctionnalité dont l'intérêt est justement la vitesse."
  ),
  puce(
    "Le service démarre même si le modèle est absent. Une sonde répond « vivant », l'autre " +
    "répond « pas prêt ». Cela permet de diagnostiquer une panne au lieu de subir des " +
    "redémarrages en boucle sans explication."
  ),
  puce(
    "Le front n'envoie qu'une requête d'analyse à la fois. Sans cela, une caméra à trente images " +
    "par seconde lancerait trente requêtes par seconde et saturerait le réseau."
  ),
  puce(
    "En dessous du seuil de confiance, l'application affiche « Incertain » au lieu d'une classe. " +
    "Pour un système d'aide à la conduite, mieux vaut ne rien annoncer qu'annoncer une " +
    "limitation erronée."
  ),

  h2("Le chiffre qui surprend"),
  aRetenir(
    "L'inférence représente moins de 3 % du temps de réponse total. Le transport réseau et le " +
    "décodage de l'image coûtent dix fois plus cher que le modèle lui-même."
  ),
  p(
    "Ce résultat mérite d'être mis en avant plutôt que caché. Il ne dévalorise pas le travail " +
    "d'optimisation : celui-ci reste ce qui rend le déploiement possible sur une cible à " +
    "mémoire limitée. Mais il montre qu'on a mesuré la chaîne complète, et pas seulement la " +
    "partie qui nous intéressait."
  ),
  sautDePage(),

  // =========================================================================
  h1("Les questions probables du jury"),

  h2("« Pourquoi seulement 32 × 32 pixels ? »"),
  p(
    "Parce que la contrainte du sujet est la vitesse, pas l'exactitude maximale. Doubler la " +
    "résolution quadruple le nombre de calculs. Nous avons choisi la petite entrée en " +
    "connaissance de cause, et l'analyse des erreurs montre exactement ce que ce choix coûte : " +
    "le réseau distingue mal le détail à l'intérieur du panneau. Nous savons donc quoi faire " +
    "si la contrainte se relâche."
  ),

  h2("« 96,92 %, c'est moins bien que l'état de l'art à 99 % »"),
  p(
    "Ces 99 % sont obtenus par des comités de vingt-cinq réseaux profonds, sans aucune " +
    "contrainte de temps de calcul. Et une partie des scores rapportés en ligne provient d'un " +
    "découpage aléatoire, qui surestime la performance de près de trois points — nous l'avons " +
    "mesuré. Notre 96,92 % est établi sur le jeu de test officiel, avec un modèle qui tient " +
    "dans 0,24 mégaoctet."
  ),

  h2("« Pourquoi l'apprentissage par transfert n'a-t-il pas marché ? »"),
  p(
    "Parce que les panneaux de signalisation sont trop éloignés du domaine d'ImageNet. Le " +
    "réglage fin apporte presque sept points, ce qui confirme le diagnostic : c'est justement " +
    "parce que les caractéristiques d'origine étaient inadaptées que les spécialiser rapporte " +
    "autant. Avec plus de couches dégelées et plus de tours d'apprentissage, l'écart se " +
    "réduirait sans doute — mais pas de dix-sept points."
  ),

  h2("« Votre système ne détecte pas les panneaux, il les classe »"),
  p(
    "C'est exact, et c'est écrit dans le mémoire. Le jeu de données GTSRB fournit des images " +
    "déjà recadrées autour du panneau : il ne permet pas d'entraîner un détecteur. Faire de la " +
    "détection demanderait un autre jeu de données, GTSDB, et un modèle de type YOLO en amont " +
    "du nôtre. C'est la première perspective que nous citons."
  ),

  h2("« Le taux de reconnaissance du passage piéton est de 50 % »"),
  p(
    "Nous l'avons identifié et nous en faisons une section entière. Deux causes se cumulent : " +
    "c'est la classe la plus rare du jeu, et son pictogramme est fin, donc détruit par le " +
    "redimensionnement. La correction à apporter est connue : pondérer la fonction de perte en " +
    "faveur des classes rares. Pour un déploiement réel, ce point serait bloquant."
  ),

  h2("« Pourquoi ne pas avoir tout fait en Python ? »"),
  p(
    "Le sujet demandait une application utilisable par un tiers, pas un script. Séparer " +
    "l'inférence de la logique applicative permet de faire évoluer le modèle sans toucher au " +
    "reste, et de dupliquer le service d'inférence s'il devient le goulot d'étranglement. " +
    "Cela dit, nos mesures montrent qu'il ne l'est pas : c'est le réseau qui l'est."
  ),
  sautDePage(),

  // =========================================================================
  h1("Comment tout faire tourner"),

  h2("Les notebooks"),
  tableau(
    ["Notebook", "Durée", "Prérequis"],
    [
      ["01_projet_dl.ipynb", "~15 min", "les données dans data/raw/gtsrb/"],
      ["02_analyse_erreurs.ipynb", "~2 min", "le notebook 01"],
      ["03_transfert_fine_tuning.ipynb", "1 h 30 à 2 h 30", "les données"],
      ["04_gradcam.ipynb", "~5 min", "un modèle entraîné"],
      ["05_benchmark.ipynb", "~10 min", "un modèle entraîné"],
    ],
    [5, 2, 4]
  ),
  legende("Durées observées sur processeur, sans carte graphique."),

  h2("L'application, en trois terminaux"),
  p("Chaque service dans son terminal, dans cet ordre."),
  puce("cd app/prediction-api && uvicorn app.main:app --port 8000"),
  puce("cd app/backend && ./mvnw spring-boot:run"),
  puce("cd app/frontend && npm start"),
  p("L'interface est ensuite accessible sur http://localhost:4200."),

  h2("Ou tout d'un coup"),
  p(
    "La commande « cd app && docker compose up --build » démarre la base de données, le " +
    "service d'inférence, le backend et le front. C'est la version à utiliser pour la " +
    "démonstration : une seule commande, rien à installer sur la machine hôte."
  ),

  h2("La démonstration sans navigateur"),
  p(
    "Le fichier src/demo_webcam.py lance une reconnaissance temps réel directement sur la " +
    "webcam, sans navigateur ni serveur. C'est un filet de sécurité utile le jour de la " +
    "soutenance : s'il y a un problème réseau, la démonstration fonctionne quand même."
  ),
  sautDePage(),

  // =========================================================================
  h1("Ce qui reste à faire"),
  p("État au moment de la rédaction de ce guide."),

  tableau(
    ["Élément", "État"],
    [
      ["Notebooks 01 à 03", "exécutés, résultats intégrés au mémoire"],
      ["Notebooks 04 et 05", "écrits et vérifiés, à exécuter"],
      ["Service FastAPI", "terminé, 24 tests"],
      ["Backend Spring Boot", "terminé, 16 tests"],
      ["Front Angular", "terminé, compilation vérifiée"],
      ["Démonstration webcam", "terminée"],
      ["Mémoire", "29 pages ; quatre passages en attente de résultats"],
      ["Bibliographie", "onze références à vérifier avant dépôt"],
      ["Captures d'écran", "à réaliser"],
      ["Détection YOLO", "à trancher avec l'encadrant"],
    ],
    [5, 5]
  ),
  legende("Les éléments en attente sont signalés en rouge dans le mémoire."),

  h2("Les trois choses à faire en priorité"),
  puce(
    "Exécuter les notebooks 04 et 05. Une heure en tout, aucun entraînement. Ils remplissent " +
    "trois des quatre passages manquants du mémoire."
  ),
  puce(
    "Lancer la démonstration webcam et capturer deux ou trois écrans : une reconnaissance " +
    "réussie, un cas sous le seuil, et l'interface Angular."
  ),
  puce(
    "Poser la question de la détection à l'encadrant, en lui soumettant la contradiction : le " +
    "sujet demande un détecteur mais impose un jeu de données qui ne permet que la " +
    "classification."
  ),
];

// ===========================================================================

const document = new Document({
  creator: "M1 IA DATA — ISM",
  title: "Guide de synthèse — Reconnaissance de panneaux de signalisation",
  description: "Ce que fait chaque élément du projet, et pourquoi",
  styles: {
    default: {
      document: {
        run: { font: "Calibri", size: 22 },
        paragraph: { spacing: { line: 300 } },
      },
      heading1: {
        run: { font: "Calibri", size: 30, bold: true, color: "1F3A5F" },
        paragraph: { spacing: { before: 320, after: 180 } },
      },
      heading2: {
        run: { font: "Calibri", size: 24, bold: true, color: "1F6FEB" },
        paragraph: { spacing: { before: 240, after: 120 } },
      },
    },
  },
  numbering: {
    config: [
      {
        reference: "puces",
        levels: [
          {
            level: 0,
            format: LevelFormat.BULLET,
            text: "•",
            alignment: AlignmentType.LEFT,
            style: {
              paragraph: {
                indent: { left: convertInchesToTwip(0.32), hanging: convertInchesToTwip(0.18) },
              },
            },
          },
        ],
      },
    ],
  },
  sections: [
    {
      properties: {
        page: {
          margin: {
            top: convertInchesToTwip(0.9),
            bottom: convertInchesToTwip(0.9),
            left: convertInchesToTwip(1),
            right: convertInchesToTwip(0.9),
          },
        },
      },
      footers: {
        default: new Footer({
          children: [
            new Paragraph({
              alignment: AlignmentType.CENTER,
              children: [new TextRun({ children: [PageNumber.CURRENT], size: 18 })],
            }),
          ],
        }),
      },
      children: corps,
    },
  ],
});

Packer.toBuffer(document).then((buffer) => {
  fs.writeFileSync(path.join(DOSSIER_SORTIE, "Guide_synthese_projet.docx"), buffer);
  console.log("Guide_synthese_projet.docx écrit.");
});
