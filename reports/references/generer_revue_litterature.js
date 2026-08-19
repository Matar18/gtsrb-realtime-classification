/**
 * Génère la revue de littérature — une fiche par article de la bibliographie.
 *
 *   node generer_revue_litterature.js
 *
 * Chaque fiche suit le même gabarit : le problème posé, la méthode employée,
 * les résultats chiffrés, puis ce que nous en retenons pour notre propre
 * travail. Les chiffres proviennent des PDF présents dans articles/, pas de
 * résumés de seconde main — sauf pour Stallkamp 2012, signalé comme tel.
 */

const {
  Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType,
  PageBreak, LevelFormat, convertInchesToTwip, Footer, PageNumber,
  Table, TableRow, TableCell, WidthType, ShadingType, BorderStyle,
} = require("docx");
const fs = require("fs");
const path = require("path");

const DOSSIER_SORTIE = __dirname;
const LARGEUR = 8700;

// ---------------------------------------------------------------------------
// Briques de mise en forme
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

/** Titre de niveau 1 ouvrant une nouvelle page. Préférer ceci à un paragraphe
 *  de saut de page : ce dernier occupe une ligne et crée une page blanche
 *  lorsque le contenu précédent s'arrête pile en bas de page. */
const h1Page = (t) =>
  new Paragraph({
    text: t, heading: HeadingLevel.HEADING_1,
    pageBreakBefore: true, spacing: { after: 180 },
  });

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

/** Référence bibliographique complète, sous le titre de la fiche. */
const reference = (texte) =>
  new Paragraph({
    children: [new TextRun({ text: texte, size: 19, italics: true, color: "444444" })],
    spacing: { after: 60, line: 260 },
  });

/** Chemin du PDF dans articles/, en petit, sous la référence. */
const fichier = (nom) =>
  new Paragraph({
    children: [new TextRun({ text: nom, size: 17, color: "777777", font: "Consolas" })],
    spacing: { after: 200 },
  });

/** Encadré « ce que nous en retenons » — le lien avec notre travail. */
const retenir = (texte) =>
  new Paragraph({
    children: [new TextRun({ text: texte, size: 21 })],
    alignment: AlignmentType.JUSTIFIED,
    spacing: { before: 120, after: 220, line: 300 },
    keepLines: true,
    shading: { type: ShadingType.CLEAR, fill: "F0F4F8" },
    border: { left: { style: BorderStyle.SINGLE, size: 18, color: "1F6FEB", space: 10 } },
    indent: { left: 120, right: 120 },
  });

/** Citation longue d'un article, en retrait et en italique. */
const citation = (texte) =>
  new Paragraph({
    children: [new TextRun({ text: "« " + texte + " »", size: 21, italics: true })],
    alignment: AlignmentType.JUSTIFIED,
    spacing: { before: 140, after: 180, line: 280 },
    keepLines: true,
    indent: { left: 400, right: 300 },
    border: { left: { style: BorderStyle.SINGLE, size: 6, color: "AAAAAA", space: 14 } },
  });

/** Encadré d'avertissement — réserve méthodologique sur un article. */
const reserve = (texte) =>
  new Paragraph({
    children: [new TextRun({ text: texte, size: 21 })],
    alignment: AlignmentType.JUSTIFIED,
    spacing: { before: 120, after: 220, line: 300 },
    keepLines: true,
    shading: { type: ShadingType.CLEAR, fill: "FBF2E9" },
    border: { left: { style: BorderStyle.SINGLE, size: 18, color: "C87C24", space: 10 } },
    indent: { left: 120, right: 120 },
  });

const cellule = (contenu, largeur, options = {}) =>
  new TableCell({
    width: { size: largeur, type: WidthType.DXA },
    shading: options.entete ? { type: ShadingType.CLEAR, fill: "E7E9EC" } : undefined,
    margins: { top: 60, bottom: 60, left: 100, right: 100 },
    children: [
      new Paragraph({
        children: [new TextRun({ text: String(contenu), bold: !!options.entete, size: 18 })],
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

// ===========================================================================
// Corps du document
// ===========================================================================

const corps = [
  ...vide(2),
  centre("REVUE DE LITTÉRATURE", 22, true),
  ...vide(1),
  centre("Les onze articles de la bibliographie", 34, true),
  ...vide(1),
  centre(
    "Ce que dit chaque article, ce qu'il démontre, et ce que nous en retenons",
    22, false, true
  ),
  ...vide(3),
  centre("Elolo Nelsam Kudzo GUMEDZOE-HOSETO  ·  Matar NDOYE", 22, true),
  centre("Encadré par Monsieur Ahmeth Bachir DIOUF", 20),
  ...vide(1),
  centre("M1 Intelligence Artificielle et Data Science — ISM", 20),
  centre("Année universitaire 2025-2026", 20),
  // =========================================================================
  h1Page("Comment lire ce document"),

  p(
    "Ce document résume les onze articles cités dans le mémoire. Chaque fiche suit le même " +
    "gabarit : le problème que l'article cherche à résoudre, la méthode employée, les résultats " +
    "chiffrés, puis un encadré bleu indiquant ce que nous en retenons pour notre propre travail."
  ),

  riche([
    "Les chiffres rapportés ici ont été relevés directement dans les PDF du dossier ",
    { t: "articles/", i: true },
    ". Une seule exception, signalée dans sa fiche : Stallkamp et al. (2012), publié chez " +
    "Elsevier, n'est pas librement accessible et son résumé repose sur les chiffres que les " +
    "autres articles en rapportent.",
  ]),

  p(
    "Les encadrés orange signalent une réserve méthodologique — un point sur lequel l'article " +
    "nous paraît discutable, ou une différence qui interdit de comparer directement ses chiffres " +
    "aux nôtres. Ces réserves ne sont pas des critiques gratuites : deux d'entre elles fondent " +
    "l'apport principal de notre travail."
  ),

  h2("Les trois familles"),

  p(
    "Les onze articles se répartissent en trois groupes, qui correspondent aux trois questions " +
    "que pose notre sujet."
  ),

  riche([
    { t: "Reconnaître un panneau (articles 1 à 3, 10). ", b: true },
    "Le jeu de données GTSRB, les architectures qui l'ont résolu, et l'état de l'art actuel. " +
    "Ces articles fixent la barre : 99,46 % en 2012, au-dessus de l'humain.",
  ]),

  riche([
    { t: "Tenir dans un budget (articles 4 à 7, 11). ", b: true },
    "Les architectures légères, la quantification, la distillation, et un déploiement réel sur " +
    "microcontrôleur. C'est le cœur de la contrainte temps réel de notre sujet.",
  ]),

  riche([
    { t: "Savoir ce que fait le modèle (articles 8 et 9). ", b: true },
    "L'interprétabilité et la robustesse. Un modèle exact sur un jeu de test peut regarder la " +
    "mauvaise chose, ou se faire tromper par un autocollant.",
  ]),

  // =========================================================================
  h1Page("Vue d'ensemble"),

  p("Les onze articles, leur apport en une ligne, et leur chiffre marquant."),

  tableau(
    ["#", "Article", "Apport principal", "Chiffre à retenir"],
    [
      ["01", "Stallkamp 2012", "Crée le jeu de données GTSRB", "humain : 98,84 %"],
      ["02", "Cireşan 2012", "Gagne la compétition GTSRB", "99,46 %, 25 réseaux"],
      ["03", "Sermanet 2011", "Réseau multi-échelle ; signale les séries de 30", "99,17 %"],
      ["04", "Howard 2017", "Convolutions séparables en profondeur", "8 à 9 × moins de calcul"],
      ["05", "Sandler 2018", "MobileNetV2 : résiduels inversés", "72,0 %, 3,4 M paramètres"],
      ["06", "Jacob 2018", "Quantification entière 8 bits", "meilleur à budget égal"],
      ["07", "Hinton 2015", "Distillation d'un ensemble vers un modèle", "cibles douces"],
      ["08", "Selvaraju 2017", "Grad-CAM : où le réseau regarde", "s'applique à tout CNN"],
      ["09", "Eykholt 2018", "Autocollants adverses sur panneau réel", "84,8 % en conduite"],
      ["10", "Youssouf 2022", "Classification et détection comparées", "YOLOv4 : 59,88 % mAP"],
      ["11", "Zhang 2024", "Déploiement sur carte embarquée", "1,87 M paramètres"],
    ],
    [4, 20, 46, 30],
    ["centre", "gauche", "gauche", "gauche"]
  ),

  ...vide(1),

  p(
    "Une remarque avant d'entrer dans le détail. Les exactitudes des articles 1 à 3 et 10 ne sont " +
    "pas comparables entre elles sans précaution : elles reposent sur des protocoles d'évaluation " +
    "différents. C'est précisément le point que notre travail met en évidence, et nous y revenons " +
    "dans la fiche 10 puis dans la synthèse finale."
  ),

  // =========================================================================
  // FICHE 01
  // =========================================================================
  h1Page("01 — Le jeu de données GTSRB"),
  reference(
    "Stallkamp, J., Schlipsing, M., Salmen, J. & Igel, C. (2012). Man vs. computer: " +
    "Benchmarking machine learning algorithms for traffic sign recognition. " +
    "Neural Networks, 32, 323-332."
  ),
  fichier("non disponible — Elsevier, accès payant"),

  reserve(
    "Cet article est le seul de la bibliographie que nous n'avons pas pu obtenir : il est publié " +
    "chez Elsevier sans préprint. Le résumé ci-dessous repose donc sur les chiffres qu'en " +
    "rapportent les articles 2 et 3, qui l'ont tous deux cité et ont concouru sur son jeu de " +
    "données. Nous le signalons plutôt que de faire comme si nous l'avions lu."
  ),

  h2("Le problème"),
  p(
    "Avant 2011, chaque équipe travaillant sur la reconnaissance de panneaux utilisait ses " +
    "propres images. Impossible, dans ces conditions, de dire si une méthode était meilleure " +
    "qu'une autre ou simplement évaluée sur des images plus faciles. Il manquait un jeu de " +
    "données commun, assez grand et assez difficile pour départager les approches."
  ),

  h2("La méthode"),
  p(
    "Les auteurs constituent le German Traffic Sign Recognition Benchmark : environ 51 800 " +
    "images de panneaux allemands réparties en 43 classes, extraites de séquences vidéo prises " +
    "depuis un véhicule en circulation. Les images vont de 15 × 15 à 250 × 250 pixels et " +
    "présentent les difficultés du monde réel — flou de mouvement, contre-jour, panneaux " +
    "partiellement masqués, peinture délavée."
  ),
  p(
    "Le jeu est découpé une fois pour toutes : 39 209 images d'entraînement, 12 630 images de " +
    "test. Ce découpage n'est pas aléatoire. Il sépare les panneaux physiques, de sorte qu'un " +
    "panneau photographié pendant l'entraînement ne réapparaisse jamais dans le test."
  ),
  p(
    "Les auteurs mesurent également la performance humaine, en faisant classer les images du " +
    "jeu de test par des personnes. C'est ce qui donne à ce benchmark sa référence la plus " +
    "citée : 98,84 % d'exactitude humaine."
  ),

  h2("Les résultats"),
  p(
    "L'article organise une compétition en deux phases et compare les méthodes soumises à " +
    "l'humain. Aucune méthode ne le dépasse lors de la phase préliminaire. La conclusion de " +
    "l'époque est que la reconnaissance de panneaux reste un problème ouvert."
  ),

  reserve(
    "Un détail qui a son importance et que nous n'avons vu mentionné nulle part ailleurs : les " +
    "articles 2 et 3 ne citent pas la même exactitude humaine. Cireşan rapporte 98,84 %, " +
    "Sermanet 98,81 %. L'écart tient à la phase de la compétition considérée. Si vous citez ce " +
    "chiffre en soutenance, dites « environ 98,8 % » — c'est plus honnête qu'une décimale que " +
    "les sources ne confirment pas entre elles."
  ),

  retenir(
    "C'est l'article fondateur de tout notre projet : il définit le jeu de données, le découpage " +
    "officiel, et la référence humaine. Le point décisif pour nous est que le découpage officiel " +
    "sépare les panneaux physiques. Un découpage aléatoire, lui, ne le fait pas — et c'est de " +
    "cette différence que naissent les 2,66 points d'écart que nous mesurons."
  ),

  // =========================================================================
  // FICHE 02
  // =========================================================================
  h1Page("02 — Le réseau qui a battu l'humain"),
  reference(
    "Cireşan, D., Meier, U., Masci, J. & Schmidhuber, J. (2012). Multi-column deep neural " +
    "network for traffic sign classification. Neural Networks, 32, 333-338."
  ),
  fichier("articles/02_Ciresan_2012_multi_column_dnn.pdf"),

  h2("Le problème"),
  p(
    "Gagner la phase finale de la compétition GTSRB, et si possible dépasser l'humain — ce " +
    "qu'aucune méthode n'avait encore fait sur ce jeu de données."
  ),

  h2("La méthode"),
  p(
    "L'idée tient en deux temps. D'abord, entraîner un réseau de neurones profond classique, " +
    "alternant couches de convolution et couches de max-pooling, sans extracteur de " +
    "caractéristiques conçu à la main : le réseau apprend ses propres filtres."
  ),
  riche([
    "Ensuite, et c'est l'apport de l'article, en entraîner plusieurs sur des versions " +
    "différemment prétraitées des mêmes images, puis ",
    { t: "moyenner leurs prédictions", b: true },
    ". Les auteurs appellent cela un réseau multi-colonnes. Chaque colonne voit les images sous " +
    "un traitement de contraste et d'illumination différent ; la moyenne rend le système " +
    "insensible à ces variations.",
  ]),
  p(
    "Le système final compte 25 colonnes. Son entraînement demande 37 heures sur quatre cartes " +
    "graphiques."
  ),

  h2("Les résultats"),
  p(
    "99,46 % d'exactitude sur le jeu de test officiel. C'est la seule méthode de la compétition " +
    "à dépasser l'humain (98,84 %), et elle commet trois fois moins d'erreurs que la deuxième " +
    "méthode classée."
  ),
  p(
    "Le détail le plus éclairant est ailleurs. Un réseau seul obtient en moyenne 98,52 %. La " +
    "combinaison des 25 en fait 99,46 %. Le gain de l'ensemble est donc d'environ un point — " +
    "considérable à ce niveau, puisqu'il fait passer au-dessus de l'humain, mais obtenu en " +
    "multipliant par vingt-cinq le coût d'inférence. Les auteurs notent par ailleurs qu'aucun " +
    "prétraitement n'est supérieur aux autres pris isolément : c'est leur combinaison qui produit " +
    "le gain, en rendant le système robuste à divers types de bruit."
  ),
  p(
    "La deuxième méthode de la compétition obtient 98,31 %, d'où les trois fois moins d'erreurs " +
    "revendiquées."
  ),

  retenir(
    "Ce chiffre de 99,46 % est la barre haute de la littérature, et il faut le comparer avec " +
    "précaution au nôtre. Nous obtenons 96,92 % — mais avec un seul réseau de 235 627 " +
    "paramètres, entraîné en 10,8 minutes sur un processeur, contre 25 réseaux et 37 heures sur " +
    "quatre GPU. Ce n'est pas le même problème. Cireşan optimise l'exactitude sans contrainte de " +
    "ressources ; nous optimisons sous contrainte. Les 2,5 points d'écart sont le prix explicite " +
    "de cette contrainte, et c'est exactement ce que notre sujet demande de mesurer."
  ),

  // =========================================================================
  // FICHE 03
  // =========================================================================
  h1Page("03 — Les caractéristiques multi-échelles"),
  reference(
    "Sermanet, P. & LeCun, Y. (2011). Traffic sign recognition with multi-scale convolutional " +
    "networks. Proceedings of IJCNN 2011, 2809-2813."
  ),
  fichier("articles/03_Sermanet_LeCun_2011_multi_scale.pdf"),

  h2("Le problème"),
  p(
    "Dans un réseau convolutif classique, seule la sortie du dernier étage alimente le " +
    "classifieur. Or les étages profonds produisent des caractéristiques globales et très " +
    "invariantes, au prix des détails locaux. Pour un panneau, ces détails comptent : c'est " +
    "souvent un chiffre ou un pictogramme qui distingue deux classes."
  ),

  h2("La méthode"),
  riche([
    "Les auteurs modifient l'architecture pour alimenter le classifieur avec ",
    { t: "les caractéristiques du premier étage en plus de celles du second", b: true },
    ". Le classifieur voit donc simultanément une représentation locale et fine, et une " +
    "représentation globale et invariante. C'est ce qu'ils appellent l'architecture " +
    "multi-échelle. Les images d'entrée font 32 × 32 pixels.",
  ]),

  h2("Les résultats"),
  p(
    "98,97 % lors de la phase 1 de la compétition — deuxième place, à un centième du premier " +
    "(98,98 %), et au-dessus de la performance humaine. Après la compétition, en augmentant la " +
    "capacité du réseau et en passant en niveaux de gris, les auteurs atteignent 99,17 %."
  ),
  p(
    "Deux résultats secondaires méritent l'attention. Les niveaux de gris font mieux que la " +
    "couleur, ce qui surprend pour des panneaux dont le rouge est si caractéristique. Et des " +
    "filtres aléatoires, non entraînés, atteignent tout de même 97,33 % — l'architecture " +
    "elle-même porte une part du résultat."
  ),

  h2("Le passage décisif pour notre travail"),
  p(
    "En décrivant la constitution de leur jeu de validation, les auteurs écrivent ceci — c'est " +
    "le passage le plus important de toute notre bibliographie :"
  ),
  citation(
    "Les exemples de panneaux du jeu GTSRB ont été extraits de séquences vidéo d'une seconde, " +
    "c'est-à-dire que chaque instance du monde réel donne 30 échantillons, en général de " +
    "résolution croissante à mesure que la caméra approche du panneau. Il faut prendre soin de " +
    "séparer chaque séquence pour construire un jeu de validation qui ait un sens. Mélanger " +
    "toutes les images au hasard puis les séparer en entraînement et validation produira des " +
    "ensembles très semblables, et ne prédira pas correctement la performance sur le jeu de " +
    "test non vu."
  ),
  p(
    "Ils appliquent ce principe : une séquence complète tirée au sort par classe est réservée à " +
    "la validation, soit 1 290 images de validation pour 25 350 d'entraînement."
  ),

  retenir(
    "C'est la citation qui fonde notre apport principal, et elle nous oblige à le formuler avec " +
    "précision. Sermanet et LeCun ne se contentent pas de signaler la structure en séries : ils " +
    "annoncent explicitement, dès 2011, qu'un découpage aléatoire donnera une estimation " +
    "trompeuse. Nous ne découvrons donc rien. Ce que nous apportons, c'est la mesure : personne, " +
    "à notre connaissance, n'avait chiffré l'ampleur de l'effet sur GTSRB. Notre réponse est " +
    "2,66 points. Cette distinction entre « signaler » et « mesurer » est à tenir fermement en " +
    "soutenance — elle est plus modeste, et bien plus défendable."
  ),

  // =========================================================================
  // FICHE 04
  // =========================================================================
  h1Page("04 — Les convolutions séparables en profondeur"),
  reference(
    "Howard, A. G., Zhu, M., Chen, B., Kalenichenko, D., Wang, W., Weyand, T., Andreetto, M. & " +
    "Adam, H. (2017). MobileNets: Efficient convolutional neural networks for mobile vision " +
    "applications. arXiv:1704.04861."
  ),
  fichier("articles/04_Howard_2017_MobileNets.pdf"),

  h2("Le problème"),
  p(
    "Les réseaux convolutifs performants sont trop lourds pour un téléphone ou un système " +
    "embarqué. Les travaux antérieurs cherchaient surtout à réduire la taille du fichier ; les " +
    "auteurs font remarquer que la plupart ignorent la vitesse, qui est pourtant la contrainte " +
    "réelle en usage mobile."
  ),

  h2("La méthode"),
  p(
    "Une convolution ordinaire fait deux choses à la fois : elle filtre chaque canal et elle " +
    "combine les canaux entre eux pour former de nouvelles caractéristiques. L'article sépare " +
    "ces deux opérations."
  ),
  puce(
    "La convolution en profondeur applique un filtre à chaque canal indépendamment. Elle filtre, " +
    "mais ne combine pas."
  ),
  puce(
    "La convolution ponctuelle, de taille 1 × 1, combine les canaux. Elle ne filtre pas, mais " +
    "crée les nouvelles caractéristiques."
  ),
  p(
    "Enchaînées, ces deux opérations produisent à peu près le même effet qu'une convolution " +
    "ordinaire pour une fraction du coût. Avec des filtres 3 × 3, l'article annonce 8 à 9 fois " +
    "moins de calcul."
  ),
  p(
    "Deux réglages globaux permettent ensuite de choisir son point de fonctionnement : le " +
    "multiplicateur de largeur, qui réduit uniformément le nombre de canaux, et le " +
    "multiplicateur de résolution, qui réduit la taille de l'image d'entrée et donc le calcul " +
    "par le carré du facteur."
  ),

  h2("Les résultats"),
  tableau(
    ["Modèle", "Exactitude ImageNet", "Mult-add", "Paramètres"],
    [
      ["MobileNet 1,0 — 224", "70,6 %", "569 M", "4,2 M"],
      ["MobileNet 1,0 — 192", "69,1 %", "418 M", "4,2 M"],
      ["MobileNet 1,0 — 160", "67,2 %", "290 M", "4,2 M"],
      ["MobileNet 1,0 — 128", "64,4 %", "186 M", "4,2 M"],
    ],
    [34, 24, 21, 21],
    ["gauche", "droite", "droite", "droite"]
  ),
  ...vide(1),
  p(
    "La lecture de ce tableau est instructive : diviser la résolution par deux (224 vers 128) " +
    "divise le calcul par trois et ne coûte que 6 points d'exactitude, sans changer un seul " +
    "paramètre."
  ),

  retenir(
    "Cet article fournit le vocabulaire de toute la partie « contrainte » de notre mémoire. Notre " +
    "réseau n'utilise pas de convolutions séparables — il est déjà assez petit sans cela — mais " +
    "le raisonnement est le même : choisir explicitement son point sur la courbe " +
    "exactitude-coût plutôt que de subir celui de l'architecture. C'est aussi ce tableau qui " +
    "justifie notre entrée en 32 × 32 : la résolution est le levier le moins cher."
  ),

  // =========================================================================
  // FICHE 05
  // =========================================================================
  h1Page("05 — MobileNetV2"),
  reference(
    "Sandler, M., Howard, A., Zhu, M., Zhmoginov, A. & Chen, L.-C. (2018). MobileNetV2: " +
    "Inverted residuals and linear bottlenecks. Proceedings of CVPR 2018, 4510-4520."
  ),
  fichier("articles/05_Sandler_2018_MobileNetV2.pdf"),

  h2("Le problème"),
  p(
    "Améliorer MobileNet sans l'alourdir. Les auteurs identifient une perte d'information " +
    "propre aux réseaux étroits : lorsqu'un ReLU s'applique à un espace de faible dimension, il " +
    "détruit une partie de l'information de manière irrécupérable. Or les réseaux légers sont " +
    "faits d'espaces de faible dimension."
  ),

  h2("La méthode"),
  riche([
    { t: "Le goulot linéaire. ", b: true },
    "On retire la non-linéarité des couches les plus étroites. L'information y transite sans " +
    "être écrasée ; les ReLU sont conservés là où l'espace est assez large pour les absorber.",
  ]),
  riche([
    { t: "Le résiduel inversé. ", b: true },
    "Dans un bloc résiduel classique, la connexion directe relie les couches larges et " +
    "l'intérieur du bloc est étroit. Ici, c'est l'inverse : le bloc s'élargit en son milieu et " +
    "la connexion directe relie les goulots. Comme les tenseurs transportés d'un bloc à l'autre " +
    "sont les plus étroits, l'empreinte mémoire à l'exécution s'en trouve nettement réduite — " +
    "ce qui compte davantage qu'on ne le croit sur un système embarqué.",
  ]),

  h2("Les résultats"),
  p(
    "72,0 % d'exactitude top-1 sur ImageNet, avec 3,4 millions de paramètres et 300 millions " +
    "d'opérations multiplication-addition, pour 75 ms d'inférence. À comparer aux 70,6 % et " +
    "569 millions d'opérations de MobileNetV1 : meilleur et presque deux fois moins cher."
  ),
  p(
    "L'article démontre aussi, par ablation, que les deux idées comptent séparément : retirer " +
    "les goulots linéaires ou les connexions résiduelles inversées dégrade les performances."
  ),

  retenir(
    "C'est l'architecture que nous avons essayée en apprentissage par transfert, et qui a échoué : " +
    "79,41 % après réglage fin, contre 96,92 % pour notre petit réseau entraîné de zéro. " +
    "L'article explique pourquoi sans le dire : MobileNetV2 est conçu et pré-entraîné pour les " +
    "1 000 classes d'ImageNet — des animaux, des objets, des scènes naturelles. Un panneau de " +
    "signalisation est une forme géométrique rigide, à fort contraste, sur un fond quelconque. " +
    "Les caractéristiques apprises sur ImageNet n'y transfèrent pas. C'est un résultat négatif, " +
    "et il vaut d'être présenté comme tel : il montre que l'apprentissage par transfert n'est pas " +
    "un réflexe automatique."
  ),

  // =========================================================================
  // FICHE 06
  // =========================================================================
  h1Page("06 — La quantification en arithmétique entière"),
  reference(
    "Jacob, B., Kligys, S., Chen, B., Zhu, M., Tang, M., Howard, A., Adam, H. & " +
    "Kalenichenko, D. (2018). Quantization and training of neural networks for efficient " +
    "integer-arithmetic-only inference. Proceedings of CVPR 2018, 2704-2713."
  ),
  fichier("articles/06_Jacob_2018_quantization.pdf"),

  h2("Le problème"),
  p(
    "Les travaux sur la quantification, nombreux à l'époque, souffrent selon les auteurs de deux " +
    "défauts. Ils sont évalués sur des architectures surdimensionnées — AlexNet, VGG — où " +
    "réduire la précision ne coûte évidemment rien, puisque ces réseaux ont de la marge à " +
    "revendre. Et ils sont validés sur du matériel théorique plutôt que sur des processeurs réels."
  ),

  h2("La méthode"),
  riche([
    "Un schéma de quantification affine qui représente les poids ",
    { t: "et les activations", b: true },
    " sur 8 bits, avec accumulation sur 32 bits. Toute l'inférence s'exécute en arithmétique " +
    "entière : aucun calcul flottant n'est nécessaire, ce qui permet d'utiliser les circuits " +
    "entiers rapides présents dans tous les processeurs.",
  ]),
  riche([
    "Second apport, tout aussi important : un ",
    { t: "entraînement conscient de la quantification", b: true },
    ". Pendant l'entraînement, on simule l'arrondi sur 8 bits en avant tout en gardant des " +
    "gradients flottants. Le réseau apprend ainsi à être robuste à la perte de précision au lieu " +
    "de la subir après coup.",
  ]),

  h2("Les résultats"),
  p(
    "Le résultat marquant n'est pas que la quantification coûte peu d'exactitude — c'est " +
    "qu'elle en fait gagner. À budget de latence égal, les MobileNets quantifiés en entiers sont " +
    "plus exacts que les mêmes modèles en flottant, parce que le budget permet d'exécuter un " +
    "modèle plus grand. L'écart atteint environ 10 points sur les cœurs LITTLE du Snapdragon 835 " +
    "au budget de 33 ms qu'impose le temps réel à 30 images par seconde."
  ),
  p(
    "Sur la détection COCO, le passage en 8 bits fait tomber la latence de 778 à 687 ms sur le " +
    "cœur lent, et de 370 à 272 ms sur le cœur rapide, pour une mAP qui passe de 22,1 à 21,7."
  ),

  reserve(
    "Une différence à connaître si l'on vous interroge dessus : Jacob et ses coauteurs pratiquent " +
    "la quantification pendant l'entraînement, alors que nous quantifions après coup, sur un " +
    "modèle déjà entraîné. Notre exactitude reste inchangée là où la leur baisse légèrement — " +
    "non pas parce que notre méthode serait meilleure, mais parce que notre tâche est bien plus " +
    "facile qu'ImageNet. Sur 43 classes de formes géométriques, il reste de la marge de précision " +
    "à sacrifier. Cet argument est plus solide que de laisser croire que nous avons fait mieux " +
    "que Google."
  ),

  retenir(
    "C'est la justification théorique de notre quantification entière complète, et surtout de la " +
    "façon dont nous présentons le résultat. L'article établit que la bonne question n'est pas " +
    "« combien d'exactitude perd-on ? » mais « quel est le meilleur modèle à budget de latence " +
    "donné ? ». C'est le raisonnement que nous reprenons dans le banc d'essai du notebook 05."
  ),

  // =========================================================================
  // FICHE 07
  // =========================================================================
  h1Page("07 — La distillation des connaissances"),
  reference(
    "Hinton, G., Vinyals, O. & Dean, J. (2015). Distilling the knowledge in a neural network. " +
    "arXiv:1503.02531. NIPS Deep Learning and Representation Learning Workshop."
  ),
  fichier("articles/07_Hinton_2015_distillation.pdf"),

  h2("Le problème"),
  p(
    "Le moyen le plus simple d'améliorer un modèle est d'en entraîner plusieurs et de moyenner " +
    "leurs prédictions — c'est exactement ce que fait Cireşan avec ses 25 colonnes. Mais un " +
    "ensemble est impossible à déployer : il faut exécuter tous les modèles à chaque prédiction. " +
    "Comment garder le gain sans payer le coût ?"
  ),

  h2("La méthode"),
  riche([
    "On entraîne un petit modèle à reproduire non pas les étiquettes vraies, mais les ",
    { t: "probabilités produites par le gros modèle", b: true },
    " — ce que les auteurs appellent des cibles douces.",
  ]),
  p(
    "L'intuition est jolie. Quand le gros modèle voit un « 2 » manuscrit, il ne dit pas seulement " +
    "« c'est un 2 » : il attribue une probabilité faible mais non nulle à « 7 », et une " +
    "probabilité encore plus faible à « 3 ». Cette structure fine — quelles classes se " +
    "ressemblent, et à quel point — est une information que l'étiquette vraie ne contient pas. " +
    "C'est elle que la distillation transfère."
  ),
  p(
    "Problème pratique : ces probabilités secondaires sont si petites qu'elles pèsent peu dans " +
    "l'apprentissage. D'où le paramètre de température, qui adoucit la fonction softmax pour les " +
    "rendre exploitables. On utilise la même température des deux côtés pendant le transfert, " +
    "puis on revient à 1 pour l'inférence."
  ),
  p(
    "L'article introduit également des modèles spécialistes, entraînés à séparer les classes que " +
    "le modèle général confond."
  ),

  h2("Les résultats"),
  p(
    "Résultats sur MNIST, et amélioration d'un système commercial de reconnaissance acoustique " +
    "en distillant un ensemble vers un modèle unique."
  ),

  retenir(
    "C'est la seule piste de la bibliographie que nous n'avons pas explorée, et nous l'assumons " +
    "comme telle. Elle est pourtant celle qui pourrait combler notre écart avec l'état de l'art " +
    "sans rien coûter à l'inférence : entraîner un ensemble à la Cireşan, puis distiller vers " +
    "notre réseau de 235 627 paramètres. Le modèle déployé resterait identique, seul " +
    "l'entraînement changerait. C'est notre première perspective de travail, et il est utile de " +
    "pouvoir la formuler précisément si la question est posée en soutenance."
  ),

  // =========================================================================
  // FICHE 08
  // =========================================================================
  h1Page("08 — Grad-CAM"),
  reference(
    "Selvaraju, R. R., Cogswell, M., Das, A., Vedantam, R., Parikh, D. & Batra, D. (2017). " +
    "Grad-CAM: Visual explanations from deep networks via gradient-based localization. " +
    "Proceedings of ICCV 2017, 618-626."
  ),
  fichier("articles/08_Selvaraju_2017_GradCAM.pdf"),

  h2("Le problème"),
  p(
    "Un réseau annonce une classe et une confiance. Rien n'indique sur quoi il s'est fondé. La " +
    "méthode antérieure, CAM, permettait de le savoir mais exigeait de modifier l'architecture " +
    "et de réentraîner — ce qui la rendait inapplicable à un modèle existant."
  ),

  h2("La méthode"),
  riche([
    "On calcule le ",
    { t: "gradient du score de la classe visée par rapport aux cartes d'activation de la " +
         "dernière couche de convolution", b: true },
    ". Ces gradients, moyennés sur chaque carte, donnent un poids d'importance par carte. La " +
    "somme pondérée des cartes, passée par un ReLU, produit une carte de chaleur grossière qui " +
    "désigne les régions ayant conduit à la décision.",
  ]),
  p(
    "L'avantage décisif sur CAM est que la méthode ne demande aucune modification du réseau. Elle " +
    "s'applique à n'importe quel CNN déjà entraîné, y compris aux réseaux avec couches " +
    "entièrement connectées, aux modèles de description d'images et aux systèmes de question " +
    "visuelle."
  ),

  h2("Les résultats"),
  p(
    "Les auteurs montrent que leurs visualisations éclairent les modes d'échec — des prédictions " +
    "apparemment absurdes ont souvent une explication raisonnable — dépassent les méthodes " +
    "antérieures en localisation faiblement supervisée sur ILSVRC-15, résistent aux perturbations " +
    "adverses, et surtout permettent d'identifier des biais dans les données d'entraînement."
  ),

  reserve(
    "Le PDF téléchargé est la version v4 de décembre 2019, étendue pour l'IJCV. La bibliographie " +
    "cite la version ICCV 2017, qui est la référence usuelle. Les deux sont valides ; ne soyez " +
    "pas surpris de trouver dans le PDF des expériences absentes de la version courte."
  ),

  retenir(
    "C'est la méthode implémentée dans notre notebook 04, et c'est le dernier paragraphe des " +
    "résultats qui nous intéresse le plus. Grad-CAM ne sert pas à faire de jolies images : il " +
    "sert à vérifier que le réseau regarde le pictogramme et non le fond, le poteau ou un " +
    "artefact de compression. Sur un système de sécurité routière, un modèle exact pour de " +
    "mauvaises raisons est un modèle qui échouera dès que le contexte changera."
  ),

  // =========================================================================
  // FICHE 09
  // =========================================================================
  h1Page("09 — Tromper un panneau réel avec des autocollants"),
  reference(
    "Eykholt, K., Evtimov, I., Fernandes, E., Li, B., Rahmati, A., Xiao, C., Prakash, A., " +
    "Kohno, T. & Song, D. (2018). Robust physical-world attacks on deep learning visual " +
    "classification. Proceedings of CVPR 2018, 1625-1634."
  ),
  fichier("articles/09_Eykholt_2018_physical_attacks.pdf"),

  h2("Le problème"),
  p(
    "On savait depuis des années qu'un réseau pouvait être trompé par une perturbation calculée " +
    "et ajoutée numériquement à une image. Mais une attaque numérique suppose un accès au " +
    "fichier. La question posée ici est autrement plus inquiétante : peut-on tromper un système " +
    "de vision en modifiant l'objet physique lui-même, de sorte que l'attaque survive à l'angle " +
    "de vue, à la distance, à l'éclairage et au capteur ?"
  ),

  h2("La méthode"),
  riche([
    "Les auteurs proposent un algorithme, ",
    { t: "Robust Physical Perturbations", i: true },
    " (RP₂). Plutôt que d'optimiser la perturbation sur une seule image, il l'optimise sur une " +
    "distribution de transformations physiques — angles, distances, conditions d'éclairage — " +
    "obtenues à la fois par des prises de vue réelles et par des transformations synthétiques. " +
    "La perturbation qui en résulte fonctionne sous toutes ces conditions à la fois.",
  ]),
  p(
    "Contrainte supplémentaire, et c'est ce qui rend l'article marquant : la perturbation est " +
    "visible mais conçue pour ressembler à du vandalisme ordinaire. Des autocollants noirs et " +
    "blancs sur un panneau Stop passent pour des graffitis. Un conducteur humain n'y verra rien " +
    "d'anormal."
  ),

  h2("Les résultats"),
  p(
    "Un panneau Stop réel, couvert d'autocollants, est classé comme une limitation à 45 mph " +
    "dans 100 % des prises de vue en laboratoire et en conditions statiques, et dans 84,8 % des " +
    "images capturées lors d'essais en conduite réelle."
  ),
  p(
    "Les attaques sont évaluées contre deux classifieurs, dont l'un est entraîné sur GTSRB — le " +
    "jeu de données même de notre projet."
  ),

  retenir(
    "Cet article situe la portée exacte de notre 96,92 %. Ce chiffre est mesuré sur des images " +
    "bénignes. Il ne dit rien de ce que devient le modèle face à un adversaire, et l'article " +
    "montre que la réponse est : pas grand-chose de bon. La robustesse adverse est un axe " +
    "d'évaluation entièrement distinct, que nous n'avons pas mesuré et que nous ne prétendons " +
    "pas avoir traité. Le mentionner dans les limites du mémoire vaut mieux que de laisser " +
    "penser qu'un système à 97 % est un système sûr."
  ),

  // =========================================================================
  // FICHE 10
  // =========================================================================
  h1Page("10 — Classification et détection comparées"),
  reference(
    "Youssouf, N. (2022). Traffic sign classification using CNN and detection using " +
    "Faster-RCNN and YOLOv4. Heliyon, 8(12), e11792."
  ),
  fichier("articles/10_Youssouf_2022_classification_detection.pdf"),

  h2("Le problème"),
  p(
    "Traiter dans un même travail les deux tâches que l'on confond souvent : classer un panneau " +
    "déjà découpé, et localiser les panneaux dans une image de scène complète. L'auteur veut " +
    "établir laquelle des architectures de détection convient au temps réel."
  ),

  h2("La méthode"),
  p(
    "Pour la classification, un CNN léger entraîné sur GTSRB. Les images sont ramenées à " +
    "32 × 32, converties en niveaux de gris — l'auteur juge la couleur peu déterminante et " +
    "coûteuse — puis normalisées. Une augmentation par décalages, variations de luminosité, " +
    "zoom, rotations et étirements équilibre les classes, très inégalement représentées : la " +
    "classe « limitation à 20 » compte 210 images quand « limitation à 50 » en compte 2 250."
  ),
  p(
    "Pour la détection, deux architectures entraînées sur GTSDB — un jeu de données différent, " +
    "fait de 900 images de scènes complètes en 1360 × 800, complété par 300 images du jeu belge " +
    "BTSD. Faster R-CNN représente les détecteurs à deux étages, YOLOv4 les détecteurs à un " +
    "seul étage."
  ),

  h2("Les résultats"),
  tableau(
    ["Tâche", "Modèle", "Performance", "Vitesse"],
    [
      ["Classification (GTSRB)", "CNN, 0,8 M paramètres", "99,20 %", "—"],
      ["Détection (GTSDB)", "Faster R-CNN", "43,26 % mAP", "6 im/s"],
      ["Détection (GTSDB)", "YOLOv4", "59,88 % mAP", "35 im/s"],
    ],
    [28, 30, 22, 20],
    ["gauche", "gauche", "droite", "droite"]
  ),
  ...vide(1),
  p(
    "Les mAP sont calculées à un recouvrement de 50 %. La conclusion de l'auteur est nette : " +
    "Faster R-CNN, à 6 images par seconde, ne convient pas au temps réel ; YOLOv4 est le modèle " +
    "à retenir."
  ),

  h2("Une lecture attentive du protocole"),
  riche([
    "La section 3.1 annonce le découpage officiel de GTSRB — 39 209 images d'entraînement, " +
    "12 630 de test. Mais la section 3.3, qui décrit le module de classification, indique un " +
    "découpage « ",
    { t: "20 % pour le test, 20 % pour la validation, 60 % pour l'entraînement", i: true },
    " ». Ces deux protocoles sont incompatibles, et l'article ne dit pas lequel produit le " +
    "99,20 %.",
  ]),
  riche([
    "Le même paragraphe lève l'ambiguïté malgré lui. L'auteur observe que « ",
    { t: "les images se succèdent pour une même classe et des images semblables se suivent", i: true },
    " » — puis précise avoir effectué un ",
    { t: "mélange aléatoire", b: true },
    " du jeu de données pour éviter les fluctuations de la perte.",
  ]),

  reserve(
    "Autrement dit : l'auteur constate la structure en séries de GTSRB, puis mélange aléatoirement " +
    "avant de découper. C'est exactement le mécanisme de fuite que notre travail quantifie. Le " +
    "99,20 % annoncé est donc, selon toute vraisemblance, une exactitude sur découpage aléatoire " +
    "— comparable à nos 99,58 %, et non à nos 96,92 %. Nous ne présentons pas cela comme une " +
    "faute de l'auteur : la pratique est répandue et le mélange aléatoire est un réflexe " +
    "parfaitement raisonnable dans la plupart des contextes. C'est bien ce qui rend le problème " +
    "intéressant."
  ),

  retenir(
    "C'est l'article le plus utile de la bibliographie, à deux titres. D'abord il répond à la " +
    "question que pose l'énoncé de notre sujet, qui parle de « détecteur » tout en imposant " +
    "GTSRB : les deux tâches demandent des jeux de données différents, et leurs chiffres ne sont " +
    "pas comparables — 99,20 % en classification contre 59,88 % de mAP en détection ne signifie " +
    "pas que la classification est « meilleure », mais que le problème n'est pas le même. " +
    "Ensuite, il fournit la confirmation la plus directe de notre apport : un article publié et " +
    "relu annonce 99,20 % sur GTSRB par un protocole qui laisse fuir l'information. Une fois le " +
    "protocole aligné, notre modèle trois fois plus petit fait pratiquement jeu égal."
  ),

  // =========================================================================
  // FICHE 11
  // =========================================================================
  h1Page("11 — Un déploiement sur carte embarquée"),
  reference(
    "Zhang, G., Li, Z., Huang, D., Luo, W., Lu, Z. & Hu, Y. (2024). A traffic sign recognition " +
    "system based on lightweight network learning. Journal of Intelligent & Robotic Systems, " +
    "110, 139."
  ),
  fichier("articles/11_Zhang_2024_lightweight_network.pdf"),

  h2("Le problème"),
  p(
    "Les réseaux de reconnaissance de panneaux restent trop lourds pour le matériel réellement " +
    "disponible sur un véhicule autonome de petite taille. Les auteurs veulent un modèle qui " +
    "tienne sur une carte à microcontrôleur sans sacrifier la précision de détection."
  ),

  h2("La méthode"),
  p(
    "Ils partent de l'architecture de détection YOLOv2 et en remplacent le réseau dorsal par " +
    "MobileNetV1, dont ils redéfinissent la couche de sortie pour réduire encore le nombre de " +
    "paramètres. Le modèle final est désigné YOLOv2-MobileNetV1 0,75, le 0,75 étant le " +
    "multiplicateur de largeur introduit par l'article 4."
  ),
  p(
    "La partie la plus intéressante est matérielle. Les auteurs construisent un banc d'essai de " +
    "véhicule autonome : un microcontrôleur STM32F103 pour la commande, une puce K210 comme " +
    "terminal de vision, une caméra OV2640. Les poids pré-entraînés y sont déployés et testés en " +
    "conditions réelles."
  ),

  h2("Les résultats"),
  tableau(
    ["Modèle", "mAP₅₀", "Paramètres", "GFLOPs", "im/s"],
    [
      ["YOLOv3", "0,993", "4,05 M", "12,0", "364"],
      ["YOLOv5n", "0,979", "2,51 M", "7,1", "581"],
      ["YOLOv8n", "0,993", "3,01 M", "8,1", "694"],
      ["YOLOv2-MobileNetV1 0,75", "0,991", "1,87 M", "10,6", "627"],
    ],
    [40, 15, 18, 14, 13],
    ["gauche", "droite", "droite", "droite", "droite"]
  ),
  ...vide(1),
  p(
    "Le modèle proposé réduit le nombre de paramètres de 25,5 % par rapport à YOLOv5n, de 37,9 % " +
    "par rapport à YOLOv8n et de 53,8 % par rapport à YOLOv3, pour une mAP qui reste dans le " +
    "peloton de tête. C'est un gain en légèreté à précision quasiment constante — le résultat " +
    "que cherche tout travail sous contrainte."
  ),

  reserve(
    "Le résumé de l'article annonce que le modèle proposé se distingue aussi en volume de calcul " +
    "et en vitesse. Le tableau ci-dessus, qui est le leur, ne le confirme pas : avec " +
    "10,6 GFLOPs, il calcule davantage que YOLOv5n (7,1) et YOLOv8n (8,1), et ses 627 images par " +
    "seconde restent en deçà des 694 de YOLOv8n. L'avantage réel porte sur le nombre de " +
    "paramètres, c'est-à-dire sur la mémoire — ce qui est précisément la contrainte d'un " +
    "microcontrôleur, et suffit amplement à justifier leur travail. Nous relevons l'écart entre " +
    "le résumé et le tableau parce que c'est le genre de vérification qu'un jury attend d'une " +
    "lecture attentive, non pour disqualifier l'article."
  ),

  retenir(
    "Cet article décrit ce que serait la suite naturelle de notre projet : une chaîne complète, " +
    "de la caméra au microcontrôleur, faisant de la détection et non de la classification. Il " +
    "prouve au passage que c'est faisable sur du matériel de classe microcontrôleur, ce qui " +
    "rend notre section « perspectives » concrète plutôt que spéculative. Notez la parenté de " +
    "méthode : ils utilisent le multiplicateur de largeur de l'article 4 et l'appliquent à une " +
    "architecture de détection, là où nous appliquons la quantification de l'article 6 à une " +
    "architecture de classification. Même raisonnement, deux leviers différents."
  ),

  // =========================================================================
  h1Page("Ce que la littérature dit de notre travail"),

  p(
    "Lus ensemble, ces onze articles situent notre projet plus précisément que ne le ferait " +
    "chacun pris isolément. Quatre constats s'en dégagent."
  ),

  h2("Notre apport principal est méthodologique, et il faut le formuler avec justesse"),
  p(
    "Sermanet et LeCun avertissent en 2011, en toutes lettres, qu'un mélange aléatoire des images " +
    "de GTSRB produira des ensembles trop semblables et une estimation trompeuse. Youssouf " +
    "constate la même structure en 2022 — puis mélange aléatoirement. Entre les deux, onze ans " +
    "pendant lesquels l'avertissement était publié, lisible, et pourtant sans effet sur la " +
    "pratique courante."
  ),
  riche([
    "Notre apport n'est donc pas d'avoir découvert le problème : il est de l'avoir ",
    { t: "chiffré", b: true },
    ". Nous mesurons le même modèle selon les deux protocoles et nous établissons l'écart à " +
    "2,66 points. C'est modeste dans l'ambition, mais c'est vérifiable, reproductible, et c'est " +
    "le genre d'apport qu'un mini-mémoire peut légitimement revendiquer. Revendiquer davantage " +
    "serait faux et se retournerait contre nous dès la première question.",
  ]),

  h2("Notre exactitude est cohérente avec la littérature, une fois les protocoles alignés"),
  p(
    "Sur découpage aléatoire, nous obtenons 99,58 % et Youssouf 99,20 %, avec un modèle trois " +
    "fois plus gros que le nôtre. Sur le test officiel, nous obtenons 96,92 % contre 99,46 % " +
    "pour Cireşan — qui emploie 25 réseaux et 37 heures de GPU. Les deux comparaisons sont " +
    "justes à condition d'être présentées avec leur protocole. Aucune ne l'est si on les mélange."
  ),

  h2("Le compromis exactitude-vitesse est mieux posé comme un budget"),
  p(
    "C'est la leçon commune des articles 4, 6 et 11. La question utile n'est pas « combien " +
    "perd-on en compressant ? » mais « quel est le meilleur modèle à budget de latence donné ? ». " +
    "Formulée ainsi, la quantification cesse d'être un sacrifice pour devenir un moyen d'acheter " +
    "de la capacité. C'est la formulation que nous adoptons dans le mémoire, et elle explique " +
    "notre résultat le plus contre-intuitif : le modèle le plus petit est aussi le plus rapide " +
    "sans être moins exact."
  ),

  h2("Ce que nous n'avons pas mesuré"),
  p(
    "Trois axes de la bibliographie restent hors de notre portée, et il vaut mieux les nommer que " +
    "les laisser deviner. La robustesse adverse (article 9), que nous n'avons pas évaluée. La " +
    "distillation (article 7), que nous n'avons pas essayée alors qu'elle est la piste la plus " +
    "prometteuse pour combler notre écart. Et la détection proprement dite (articles 10 et 11), " +
    "que GTSRB ne permet pas d'aborder — un point à discuter avec l'encadrement, puisque " +
    "l'énoncé du sujet parle de détecteur tout en imposant un jeu de données de classification."
  ),

  ...vide(1),

  retenir(
    "Une remarque de méthode pour la soutenance. Aucun de ces onze articles ne mesure ce que " +
    "nous mesurons, et aucun ne prétend le contraire. Si l'on vous demande ce que votre travail " +
    "apporte face à des articles annonçant 99 %, la réponse tient en une phrase : ces 99 % ne " +
    "sont pas mesurés de la même manière, et nous montrons de combien cela change le résultat."
  ),
];

// ===========================================================================

const document = new Document({
  creator: "M1 IA DATA — ISM",
  title: "Revue de littérature — Reconnaissance de panneaux de signalisation",
  description: "Résumé des onze articles de la bibliographie",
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
  fs.writeFileSync(path.join(DOSSIER_SORTIE, "Revue_litterature.docx"), buffer);
  console.log("Revue_litterature.docx écrit.");
});
