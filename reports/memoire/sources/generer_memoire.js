/**
 * Génération du mini-mémoire — Sujet 12 (GTSRB, reconnaissance de panneaux
 * sous contrainte temps réel). M1 IA DATA ISM.
 *
 *   node generer_memoire.js
 *
 * Les chiffres proviennent des exécutions réelles des notebooks 01 et 02.
 * Les passages restant à compléter sont marqués « [À COMPLÉTER] ».
 */

const {
  Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType,
  PageBreak, LevelFormat, convertInchesToTwip,
  Footer, PageNumber, Table, TableRow, TableCell, WidthType, ShadingType,
  BorderStyle, ImageRun, TabStopType, LeaderType,
} = require("docx");
const fs = require("fs");
const path = require("path");

// Les chemins sont résolus depuis la racine du projet, pas depuis __dirname :
// ces scripts vivent dans reports/memoire/sources/ et écrivent dans
// reports/memoire/. Un chemin relatif à __dirname casserait au moindre
// déplacement de fichier.
const RACINE_PROJET = path.resolve(__dirname, "..", "..", "..");
const DOSSIER_SORTIE = path.join(RACINE_PROJET, "reports", "memoire");
const DOSSIER_FIGURES = path.join(RACINE_PROJET, "reports", "figures");
const DOSSIER_RESULTATS = path.join(RACINE_PROJET, "reports");

/**
 * Lit un CSV produit par les notebooks et renvoie un tableau d'objets.
 *
 * Recopier des chiffres à la main dans ce fichier a déjà produit des valeurs
 * périmées, contredites par les notebooks. Tout ce qui peut être lu à la
 * génération doit l'être : le mémoire reflète alors toujours la dernière
 * exécution, sans intervention.
 *
 * Renvoie [] si le fichier est absent, pour que le mémoire reste générable
 * avant que tous les notebooks aient tourné.
 */
const lireCsv = (nomFichier) => {
  const chemin = path.join(DOSSIER_RESULTATS, nomFichier);
  if (!fs.existsSync(chemin)) return [];

  const lignes = fs.readFileSync(chemin, "utf-8").trim().split("\n");
  const entetes = lignes[0].split(",").map((c) => c.trim());

  return lignes.slice(1).map((ligne) => {
    const valeurs = ligne.split(",").map((c) => c.trim());
    return Object.fromEntries(entetes.map((e, i) => [e, valeurs[i]]));
  });
};

/** Nombre formaté à la française : séparateur décimal virgule. */
const nombre = (valeur, decimales = 1) =>
  Number(valeur).toFixed(decimales).replace(".", ",");

/** Pourcentage formaté à partir d'une fraction (0,139 -> « 13,9 % »). */
const pourcent = (fraction, decimales = 1) =>
  `${nombre(Number(fraction) * 100, decimales)} %`;
const LARGEUR_TABLEAU = 8700; // DXA, pour des marges de 1 pouce sur A4

// ---------------------------------------------------------------------------
// Raccourcis de mise en forme
// ---------------------------------------------------------------------------

const p = (texte, options = {}) =>
  new Paragraph({
    children: [new TextRun({ text: texte })],
    alignment: options.alignment || AlignmentType.JUSTIFIED,
    spacing: { after: options.after === undefined ? 160 : options.after, line: 320 },
  });

/** Paragraphe à runs multiples : riche(["normal ", {t:"gras", b:true}]) */
const riche = (morceaux, options = {}) =>
  new Paragraph({
    children: morceaux.map((m) =>
      typeof m === "string"
        ? new TextRun({ text: m })
        : new TextRun({ text: m.t, bold: m.b, italics: m.i })
    ),
    alignment: options.alignment || AlignmentType.JUSTIFIED,
    spacing: { after: 160, line: 320 },
  });

// Les titres sont enregistrés au passage : le sommaire est ensuite construit à
// partir de cette liste, jamais saisi à la main.
const titres = [];

const h1 = (texte) => {
  titres.push({ niveau: 1, texte });
  return new Paragraph({ text: texte, heading: HeadingLevel.HEADING_1, spacing: { before: 360, after: 200 } });
};

/**
 * Titre de niveau 1 ouvrant une nouvelle page.
 *
 * À préférer à un paragraphe de saut de page : celui-ci occupe une ligne et
 * produit une page blanche lorsque le contenu précédent s'arrête pile en bas
 * de page — ce qui est arrivé deux fois pendant la rédaction.
 */
const h1Page = (texte) => {
  titres.push({ niveau: 1, texte });
  return new Paragraph({
    text: texte, heading: HeadingLevel.HEADING_1,
    pageBreakBefore: true, spacing: { after: 200 },
  });
};

const h2 = (texte) => {
  titres.push({ niveau: 2, texte });
  return new Paragraph({ text: texte, heading: HeadingLevel.HEADING_2, spacing: { before: 260, after: 140 } });
};

const h3 = (texte) => {
  titres.push({ niveau: 3, texte });
  return new Paragraph({ text: texte, heading: HeadingLevel.HEADING_3, spacing: { before: 200, after: 120 } });
};

const puce = (texte) =>
  new Paragraph({
    children: [new TextRun(texte)],
    numbering: { reference: "puces", level: 0 },
    alignment: AlignmentType.JUSTIFIED,
    spacing: { after: 100, line: 320 },
  });

const sautDePage = () => new Paragraph({ children: [new PageBreak()] });

const vide = (n = 1) =>
  Array.from({ length: n }, () => new Paragraph({ children: [], spacing: { after: 120 } }));

/** Légende sous une figure ou un tableau. */
const legende = (texte) =>
  new Paragraph({
    children: [new TextRun({ text: texte, size: 19, italics: true })],
    alignment: AlignmentType.CENTER,
    spacing: { before: 80, after: 240 },
  });

// Les numéros de tableaux et de figures sont attribués à la construction du
// document, dans l'ordre du corps. Numéroter à la main a déjà produit un
// doublon (deux « Tableau 3 ») et un trou (pas de « Figure 5 ») ; déplacer une
// section rendait la chose ingérable. Les annexes gardent leur propre
// numérotation A.1, B.1, appelée directement par legende().
let compteurTableau = 0;
let compteurFigure = 0;

const legendeTableau = (texte) => legende(`Tableau ${++compteurTableau} — ${texte}`);
const legendeFigure = (texte) => legende(`Figure ${++compteurFigure} — ${texte}`);

/**
 * Corps de la section 5.8, construit à partir de reports/gradcam_mesures.csv
 * et reports/gradcam_contexte.csv.
 *
 * Le contexte est indispensable : « 13,9 % d'attention centrale » ne veut rien
 * dire tant qu'on ignore ce que donnerait une carte de chaleur plate. Le
 * notebook 04 enregistre ce repère, on le compare ici.
 */
function sectionGradcam() {
  const mesures = lireCsv("gradcam_mesures.csv");
  const contexte = lireCsv("gradcam_contexte.csv");

  // Les deux fichiers sont indispensables. Sans le contexte, on ignore la
  // résolution de la carte et le repère uniforme : les pourcentages
  // s'afficheraient « NaN » et le lecteur n'aurait aucun moyen de les
  // interpréter. Mieux vaut un bloc rouge visible qu'un tableau faux.
  if (mesures.length === 0 || contexte.length === 0) {
    return [
      aCompleter(
        "Exécuter le notebook 04 avec MODELE_ANALYSE = \"cnn\" pour produire " +
        "reports/gradcam_mesures.csv et reports/gradcam_contexte.csv. Cette section et " +
        "l'annexe D se remplissent alors d'elles-mêmes à la génération suivante."
      ),
    ];
  }

  const valeur = (cle) => (contexte.find((l) => l["élément"] === cle) || {}).valeur;
  const modeleAnalyse = valeur("modèle analysé");
  const resolution = valeur("résolution de la carte");
  const uniforme = Number(valeur("attention centrale d'une carte uniforme"));

  const moyenne = (lignes) =>
    lignes.reduce((somme, l) => somme + Number(l["attention centrale"]), 0) / lignes.length;

  const correctes = mesures.filter((l) => l["réel"] === l["prédit"]);
  const erreurs = mesures.filter((l) => l["réel"] !== l["prédit"]);

  const blocs = [
    tableau(
      ["Attention centrale moyenne", "Images", "Valeur"],
      [
        ["Prédictions correctes", String(correctes.length), pourcent(moyenne(correctes))],
        ["Erreurs", String(erreurs.length), pourcent(moyenne(erreurs))],
        ["Repère : carte de chaleur uniforme", "—", pourcent(uniforme)],
      ],
      [6, 2, 2],
      ["gauche", "centre", "droite"]
    ),
    legendeTableau(
      `Part de l'attention située dans la région centrale du panneau. Modèle analysé : ` +
      `${modeleAnalyse}, carte de ${resolution} pixels.`
    ),
  ];

  // Le signe de l'écart n'est pas connu d'avance et s'est déjà inversé d'un
  // modèle à l'autre. Le texte doit donc suivre les données : une phrase figée
  // affirmerait tôt ou tard le contraire du tableau qu'elle commente.
  const ecart = moyenne(correctes) - moyenne(erreurs);
  const attendu = ecart > 0;

  const valeurs = mesures.map((l) => Number(l["attention centrale"]));
  const etendue = [Math.min(...valeurs), Math.max(...valeurs)];

  blocs.push(
    riche([
      "Les prédictions correctes concentrent ",
      { t: pourcent(moyenne(correctes)), b: true },
      " de l'attention au centre du panneau, les erreurs ",
      { t: pourcent(moyenne(erreurs)), b: true },
      `. Une carte parfaitement plate donnerait ${pourcent(uniforme)}. Les deux groupes sont ` +
      "donc au-dessus du hasard — le réseau regarde bien le panneau — mais ",
      attendu
        ? { t: "l'écart va dans le sens attendu : le réseau se trompe davantage lorsqu'il " +
               "regarde ailleurs que le pictogramme.", b: true }
        : { t: "l'écart va dans le sens inverse de l'intuition : ce sont les erreurs qui " +
               "regardent le plus au centre.", b: true },
    ])
  );

  if (!attendu) {
    blocs.push(
      p(
        "Ce résultat n'est pas absurde, et il est même instructif. L'erreur la plus " +
        "centrée du lot — « Passage pour piétons » pris pour « Priorité à la prochaine " +
        "intersection », avec une confiance de 99,98 % — concerne deux triangles dont le " +
        "pictogramme occupe précisément le centre. Le réseau a regardé au bon endroit ; c'est " +
        "la résolution qui ne lui permettait pas d'y distinguer une silhouette de piéton de " +
        "deux traits croisés. Regarder le bon endroit ne suffit pas quand l'information n'y " +
        "est plus."
      )
    );
  }

  blocs.push(
    encadre(
      `Ces moyennes portent sur ${mesures.length} images, et les valeurs individuelles ` +
      `s'étalent de ${pourcent(etendue[0], 0)} à ${pourcent(etendue[1], 0)} : la dispersion ` +
      "dépasse de loin l'écart entre les deux groupes. Aucun test ne le rendrait significatif. " +
      `S'ajoute une limite de méthode : la carte ne fait que ${resolution} pixels, trois ` +
      "couches de sous-échantillonnage séparant l'entrée de la dernière convolution. Grad-CAM " +
      "montre ici où le réseau regarde en gros, pas sur quel détail il fonde sa décision. Ces " +
      "cartes servent à vérifier qu'il regarde le panneau et non le fond — ce qu'elles " +
      "confirment — et non à départager les bonnes des mauvaises prédictions."
    )
  );

  blocs.push(
    p(
      "Elles rejoignent en revanche nettement le constat de la section 5.6. Les confusions " +
      "dominantes opposent des panneaux de même forme et de même bordure, qui ne diffèrent que " +
      "par un pictogramme que 32 × 32 pixels ne suffisent pas à décrire. Le levier n'est donc " +
      "pas l'attention du réseau, mais la résolution qu'on lui donne."
    )
  );

  return blocs;
}

/**
 * Annexe E : les tableaux et figures de détail sortis du corps.
 *
 * Les consignes fixent le corps du mémoire à 15-20 pages hors annexes. Ces
 * éléments sont des pièces justificatives : le raisonnement de la section 5 se
 * suit sans eux, mais un lecteur qui veut vérifier un chiffre doit pouvoir les
 * consulter. Ils gardent leur propre numérotation E.1, E.2, pour que les
 * renvois du corps restent stables si le corps évolue.
 */
function annexeTableaux() {
  return [
    p(
      "Les pièces justificatives des sections 5.5 à 5.7, sorties du corps pour respecter le " +
      "format demandé. Chacune y est appelée par son numéro."
    ),

    h3("Tableau E.1 — Les huit classes les moins bien reconnues"),
    tableau(
      ["Panneau", "Précision", "Rappel", "Effectif"],
      [
        ["Passage pour piétons", "0,882", "0,500", "60"],
        ["Risque de neige ou de glace", "0,963", "0,700", "150"],
        ["Succession de virages", "0,868", "0,878", "90"],
        ["Chaussée déformée", "0,955", "0,883", "120"],
        ["Danger général", "0,997", "0,897", "390"],
        ["Fin de limitation à 80 km/h", "1,000", "0,920", "150"],
        ["Passage d'enfants", "0,993", "0,933", "150"],
        ["Fin d'interdiction de dépasser", "0,966", "0,933", "60"],
      ],
      [5, 2, 2, 2],
      ["gauche", "droite", "droite", "droite"]
    ),
    legende("Classement par rappel croissant. Source : reports/performance_par_classe.csv."),

    h3("Tableau E.2 — Les huit confusions les plus fréquentes"),
    tableau(
      ["Panneau réel", "Confondu avec", "Occurrences"],
      [
        ["Limitation à 60 km/h", "Limitation à 80 km/h", "23"],
        ["Passage pour piétons", "Priorité à la prochaine intersection", "23"],
        ["Limitation à 80 km/h", "Limitation à 50 km/h", "20"],
        ["Risque de neige ou de glace", "Virage dangereux à droite", "18"],
        ["Limitation à 100 km/h", "Limitation à 120 km/h", "14"],
        ["Chaussée déformée", "Travaux", "14"],
        ["Risque de neige ou de glace", "Passage de vélos", "13"],
        ["Limitation à 50 km/h", "Limitation à 30 km/h", "13"],
      ],
      [4, 4, 2],
      ["gauche", "gauche", "droite"]
    ),
    legende("Sur 389 erreurs au total. Source : reports/confusions.csv."),

    h3("Tableau E.3 — Couverture et exactitude selon le seuil d'abstention"),
    tableau(
      ["Seuil de confiance", "Part des images traitées", "Exactitude sur ces images"],
      [
        ["50 %", "99,2 %", "97,44 %"],
        ["70 %", "97,3 %", "98,29 %"],
        ["80 %", "96,2 %", "98,72 %"],
        ["90 %", "94,5 %", "99,07 %"],
        ["95 %", "92,6 %", "99,32 %"],
      ],
      [3, 3, 4],
      ["droite", "droite", "droite"]
    ),
    legende("Source : reports/seuils_abstention.csv."),

    sautDePage(),

    h3("Figure E.1 — Matrice de confusion"),
    figure("matrice_confusion.png", 430, 381),
    legende(
      "Échelle logarithmique : sans elle, la diagonale écraserait tout le reste et la figure " +
      "ne montrerait rien."
    ),

    h3("Figure E.2 — Les erreurs commises avec la plus grande confiance"),
    figure("erreurs_les_plus_assurees.png", 470, 313),
    legende(
      "Ces cas sont les plus problématiques pour un système d'aide à la conduite : le réseau " +
      "s'y trompe sans le signaler."
    ),

    ...capturesEnAnnexe(),
  ];
}

/** Les captures du démonstrateur que la section 7.4 n'a pas pu accueillir. */
function capturesEnAnnexe() {
  const reste = capturesDisponibles().slice(1);
  if (reste.length === 0) return [];

  return [
    sautDePage(),
    h3("Figures E.3 et suivantes — Le démonstrateur temps réel"),
    p(
      "Les autres captures prises en cours de démonstration. La première figure en section 7.4."
    ),
    ...reste.flatMap((nom, rang) => [
      figure(nom, 430, 242),
      legende(`Démonstrateur, capture ${rang + 2}.`),
    ]),
  ];
}

/**
 * Captures du démonstrateur, section 7.4.
 *
 * demo_webcam.py enregistre reports/figures/demo_webcam_01.png, _02.png, etc.
 * quand on presse « e ».
 *
 * Chaque capture occupe une demi-page. Le corps du mémoire est limité à
 * 20 pages hors annexes : il n'en garde donc qu'une, les suivantes partent en
 * annexe E où la place ne compte pas.
 */
const capturesDisponibles = () =>
  fs.existsSync(DOSSIER_FIGURES)
    ? fs.readdirSync(DOSSIER_FIGURES)
        .filter((nom) => /^demo_webcam_\d+\.png$/.test(nom))
        .sort()
    : [];

function capturesDemonstrateur() {
  const disponibles = capturesDisponibles();

  if (disponibles.length === 0) {
    return [
      aCompleter(
        "Lancer python src/demo_webcam.py et presser « e » pour capturer : une reconnaissance " +
        "réussie avec cadre vert, un cas sous le seuil avec cadre rouge. Les images " +
        "reports/figures/demo_webcam_01.png et suivantes sont insérées ici automatiquement à " +
        "la génération suivante."
      ),
    ];
  }

  const reste = disponibles.length - 1;

  return [
    p(
      "Le démonstrateur en fonctionnement : la classe reconnue, la confiance, la latence " +
      "décomposée et la cadence effective." +
      (reste > 0
        ? ` ${reste} autre${reste > 1 ? "s" : ""} capture${reste > 1 ? "s" : ""} en annexe E.`
        : "")
    ),
    figure(disponibles[0], 400, 225),
    legendeFigure("Le démonstrateur temps réel sur flux webcam."),
  ];
}

/** Annexe D : le détail des dix images analysées, et la planche complète. */
function annexeGradcam() {
  const mesures = lireCsv("gradcam_mesures.csv");
  if (mesures.length === 0 || lireCsv("gradcam_contexte.csv").length === 0) {
    return [aCompleter("Exécuter le notebook 04 pour produire la planche Grad-CAM.")];
  }

  return [
    p(
      "Les dix images analysées en section 5.8, avec la classe réelle, la classe prédite, la " +
      "confiance du réseau et la part de l'attention située au centre du panneau."
    ),
    tableau(
      ["Catégorie", "Panneau réel", "Prédit", "Confiance", "Attention"],
      mesures.map((l) => [
        l["catégorie"],
        l["réel"],
        l["prédit"],
        pourcent(l["confiance"], 0),
        pourcent(l["attention centrale"]),
      ]),
      [3, 5, 5, 2, 2],
      ["gauche", "gauche", "gauche", "droite", "droite"]
    ),
    legende("Tableau D.1 — Détail des dix images analysées par Grad-CAM."),
    sautDePage(),
    // La planche est très haute : une image par page, à la largeur du texte.
    figure("gradcam_selection.png", 210, 662),
    legende(
      "Figure D.1 — Pour chaque image : l'original, la carte de chaleur brute et leur " +
      "superposition."
    ),
  ];
}

/** Encadré : une réserve de méthode qu'il ne faut pas lire en diagonale. */
const encadre = (texte) =>
  new Paragraph({
    children: [new TextRun({ text: texte, size: 21 })],
    alignment: AlignmentType.JUSTIFIED,
    spacing: { before: 140, after: 220, line: 300 },
    keepLines: true,
    shading: { type: ShadingType.CLEAR, fill: "F0F4F8" },
    border: { left: { style: BorderStyle.SINGLE, size: 18, color: "1F6FEB", space: 10 } },
    indent: { left: 120, right: 120 },
  });

// ---------------------------------------------------------------------------
// Tableaux
// ---------------------------------------------------------------------------

const cellule = (contenu, largeur, options = {}) =>
  new TableCell({
    width: { size: largeur, type: WidthType.DXA },
    shading: options.entete
      ? { type: ShadingType.CLEAR, fill: "E7E9EC" }
      : undefined,
    margins: { top: 60, bottom: 60, left: 100, right: 100 },
    children: [
      new Paragraph({
        children: [
          new TextRun({ text: String(contenu), bold: !!options.entete, size: 20 }),
        ],
        alignment: options.alignment || AlignmentType.LEFT,
        spacing: { after: 0, line: 240 },
      }),
    ],
  });

/**
 * Construit un tableau à partir d'un en-tête et de lignes.
 * `poids` répartit la largeur totale entre les colonnes.
 */
const tableau = (entetes, lignes, poids, alignements = []) => {
  const somme = poids.reduce((a, b) => a + b, 0);
  const largeurs = poids.map((v) => Math.round((v / somme) * LARGEUR_TABLEAU));
  // On corrige l'arrondi sur la dernière colonne pour que la somme soit exacte.
  largeurs[largeurs.length - 1] +=
    LARGEUR_TABLEAU - largeurs.reduce((a, b) => a + b, 0);

  const aligne = (i) =>
    alignements[i] === "droite" ? AlignmentType.RIGHT
      : alignements[i] === "centre" ? AlignmentType.CENTER
        : AlignmentType.LEFT;

  return new Table({
    columnWidths: largeurs,
    width: { size: LARGEUR_TABLEAU, type: WidthType.DXA },
    rows: [
      new TableRow({
        tableHeader: true,
        children: entetes.map((e, i) =>
          cellule(e, largeurs[i], { entete: true, alignment: aligne(i) })
        ),
      }),
      ...lignes.map(
        (ligne) =>
          new TableRow({
            cantSplit: true,
            children: ligne.map((v, i) =>
              cellule(v, largeurs[i], { alignment: aligne(i) })
            ),
          })
      ),
    ],
  });
};

// ---------------------------------------------------------------------------
// Figures
// ---------------------------------------------------------------------------

const figure = (nomFichier, largeur, hauteur) => {
  const chemin = path.join(DOSSIER_FIGURES, nomFichier);

  if (!fs.existsSync(chemin)) {
    return p(`[FIGURE MANQUANTE : ${nomFichier} — relancer le notebook]`);
  }

  return new Paragraph({
    children: [
      new ImageRun({
        data: fs.readFileSync(chemin),
        type: "png",
        transformation: { width: largeur, height: hauteur },
      }),
    ],
    alignment: AlignmentType.CENTER,
    spacing: { before: 160, after: 0 },
  });
};

/** Encadré signalant un passage restant à écrire. */
const aCompleter = (texte) =>
  new Paragraph({
    children: [new TextRun({ text: `[À COMPLÉTER] ${texte}`, bold: true, color: "B03030" })],
    spacing: { before: 120, after: 160, line: 320 },
    border: {
      left: { style: BorderStyle.SINGLE, size: 12, color: "B03030", space: 8 },
    },
  });

// ===========================================================================
// PAGE DE GARDE
// ===========================================================================

const centre = (texte, taille, gras = false) =>
  new Paragraph({
    children: [new TextRun({ text: texte, size: taille, bold: gras })],
    alignment: AlignmentType.CENTER,
    spacing: { after: 140 },
  });

const pageDeGarde = [
  centre("Institut Supérieur de Management", 24, true),
  centre("Master 1 — Intelligence Artificielle et Data Science", 22),
  ...vide(4),
  centre("MINI-MÉMOIRE DE PROJET — DEEP LEARNING", 22, true),
  ...vide(2),
  new Paragraph({
    children: [
      new TextRun({
        text: "Reconnaissance de panneaux de signalisation sous contrainte temps réel",
        size: 36,
        bold: true,
      }),
    ],
    alignment: AlignmentType.CENTER,
    spacing: { after: 200 },
  }),
  new Paragraph({
    children: [
      new TextRun({
        text: "Quel coût en exactitude pour un réseau convolutif compact et quantifié ?",
        size: 24,
        italics: true,
      }),
    ],
    alignment: AlignmentType.CENTER,
    spacing: { after: 200 },
  }),
  ...vide(3),
  centre("Présenté par", 22),
  centre("Elolo Nelsam Kudzo GUMEDZOE-HOSETO", 24, true),
  centre("Matar NDOYE", 24, true),
  ...vide(2),
  centre("Sous la direction de", 22),
  centre("Monsieur Ahmeth Bachir DIOUF", 24, true),
  ...vide(3),
  centre("Année universitaire 2025-2026", 22),
  sautDePage(),
];

/**
 * Sommaire statique.
 *
 * Un TableOfContents est un champ que seul Word sait remplir : à l'ouverture du
 * PDF, il resterait vide. On construit donc les entrées à partir des titres
 * collectés, avec les numéros de page relevés sur un premier rendu.
 *
 * Le fichier pages_sommaire.json est produit par la première passe. Tant qu'il
 * n'existe pas, on affiche des tirets — la mise en page est identique, donc la
 * pagination ne bouge pas entre les deux passes.
 */
function construireSommaire() {
  const cheminPages = path.join(__dirname, "pages_sommaire.json");
  const pages = fs.existsSync(cheminPages)
    ? JSON.parse(fs.readFileSync(cheminPages, "utf-8"))
    : {};

  // Largeur utile en twips : A4 (11906) moins les marges gauche et droite.
  const LARGEUR_UTILE = 11906 - convertInchesToTwip(1.18) - convertInchesToTwip(1);

  const entree = ({ niveau, texte }) => {
    const retrait = (niveau - 1) * 240;
    const style = {
      bold: niveau === 1,
      size: niveau === 1 ? 23 : 21,
      color: niveau === 1 ? "000000" : "3A3A3A",
    };

    return new Paragraph({
      // Une tabulation alignée à droite avec points de conduite : c'est la
      // construction que Word et LibreOffice rendent tous deux correctement,
      // contrairement à PositionalTab que LibreOffice ignore.
      tabStops: [
        { type: TabStopType.RIGHT, position: LARGEUR_UTILE - retrait, leader: LeaderType.DOT },
      ],
      children: [
        new TextRun({ text: texte, ...style }),
        new TextRun({ text: "\t" + String(pages[texte] ?? "–"), ...style }),
      ],
      spacing: { before: niveau === 1 ? 160 : 0, after: niveau === 1 ? 60 : 30 },
      indent: { left: retrait },
    });
  };

  return [
    new Paragraph({ text: "Sommaire", heading: HeadingLevel.HEADING_1, spacing: { after: 260 } }),
    // On ne descend pas au niveau 3 : le sommaire doit tenir sur une page.
    ...titres.filter((t) => t.niveau <= 2).map(entree),
    sautDePage(),
  ];
}

// ===========================================================================
// 1. INTRODUCTION
// ===========================================================================

const introduction = [
  h1("1. Introduction"),

  h2("1.1 Contexte"),
  p(
    "La reconnaissance automatique des panneaux de signalisation constitue l'une des briques " +
    "élémentaires des systèmes d'aide à la conduite. Un véhicule qui régule sa vitesse en " +
    "fonction de la limitation en vigueur, qui alerte son conducteur à l'approche d'un stop " +
    "masqué ou qui refuse d'engager un dépassement dans une zone d'interdiction doit d'abord " +
    "être capable de lire la signalisation. Cette fonction est aujourd'hui présente en série " +
    "sur une large part du parc automobile neuf."
  ),
  p(
    "Le problème est, en apparence, résolu. Depuis la compétition organisée en 2011 autour du " +
    "jeu de données GTSRB, les réseaux de neurones convolutifs dépassent l'exactitude humaine " +
    "sur cette tâche : les meilleurs systèmes annoncent plus de 99 % de bonnes classifications, " +
    "contre environ 98,8 % pour un observateur humain. La question de la faisabilité ne se pose " +
    "donc plus. C'est celle des conditions d'exécution qui reste entière."
  ),
  p(
    "Car ces performances sont obtenues par des architectures profondes, comptant plusieurs " +
    "dizaines de millions de paramètres, entraînées et évaluées sur des cartes graphiques de " +
    "calcul. Or un calculateur embarqué dans un véhicule n'a ni cette puissance, ni cette " +
    "mémoire, ni ce budget énergétique. Il doit en outre respecter une contrainte que les " +
    "publications mentionnent rarement : une échéance. Un système de perception qui produit " +
    "une réponse exacte trop tard produit, du point de vue de la sécurité, une réponse inutile. " +
    "À 90 km/h, un véhicule parcourt vingt-cinq mètres par seconde ; chaque dizaine de " +
    "millisecondes de latence se traduit par vingt-cinq centimètres de distance d'arrêt " +
    "supplémentaire."
  ),

  h2("1.2 Problématique"),
  p(
    "L'ingénierie de l'embarqué impose un renversement de la démarche habituelle. Plutôt que " +
    "de chercher l'exactitude maximale puis de tenter, après coup, de faire tenir le modèle " +
    "dans la cible matérielle, il s'agit de fixer d'abord le budget — en mémoire, en latence, " +
    "en énergie — et de mesurer ce que ce budget coûte en exactitude. Ce coût est généralement " +
    "présenté comme un arbitrage : on suppose qu'un modèle plus rapide est nécessairement moins " +
    "exact, et qu'il existe une frontière continue le long de laquelle l'ingénieur choisit son " +
    "point de fonctionnement."
  ),
  p(
    "Cette supposition mérite d'être vérifiée expérimentalement, et non postulée. Le levier que " +
    "nous examinons est la quantification post-entraînement, qui consiste à représenter les " +
    "poids du réseau sur huit bits entiers au lieu de trente-deux bits flottants. L'opération " +
    "divise la taille du fichier par quatre environ et remplace des calculs décimaux par des " +
    "calculs entiers, plus rapides. Reste à établir ce qu'elle fait perdre en exactitude."
  ),
  p(
    "Un second problème, plus discret, se pose en amont : celui de la mesure elle-même. Sur " +
    "GTSRB, chaque panneau physique a été photographié trente fois de suite par une caméra " +
    "embarquée, à mesure que le véhicule s'en approchait. La méthode d'évaluation la plus " +
    "répandue — un découpage aléatoire du jeu d'apprentissage — répartit ces clichés quasi " +
    "identiques de part et d'autre, et évalue donc le modèle sur des images qu'il a déjà vues. " +
    "Les scores de 97 à 99 % que l'on rencontre couramment sur ce jeu de données procèdent en " +
    "grande partie de cet artefact. Avant de discuter d'un compromis, encore faut-il disposer " +
    "d'un chiffre qui mesure ce qu'il prétend mesurer."
  ),

  h2("1.3 Question de recherche"),
  riche([
    "Le présent travail se donne pour objet de répondre à la question suivante : ",
    {
      t: "quel coût en exactitude un réseau de neurones convolutif compact et quantifié " +
        "fait-il réellement payer, au regard du gain qu'il procure en latence d'inférence et " +
        "en empreinte mémoire, sur la tâche de reconnaissance de panneaux de signalisation ?",
      i: true,
    },
  ]),
  p(
    "Elle se décline en quatre interrogations. De combien le protocole d'évaluation déplace-t-il " +
    "le résultat annoncé, à modèle strictement identique ? La quantification sur huit bits " +
    "dégrade-t-elle mesurablement les prédictions ? Un réseau pré-entraîné sur ImageNet fait-il " +
    "mieux qu'un réseau conçu sur mesure ? Et les erreurs résiduelles sont-elles distribuées au " +
    "hasard, ou obéissent-elles à une structure que l'ingénierie peut corriger ?"
  ),

  h2("1.4 Contributions"),
  puce(
    "Une mesure de l'effet du protocole d'évaluation : le même réseau, entraîné une seule fois, " +
    "évalué par découpage aléatoire puis sur le jeu de test officiel. L'écart est de " +
    "2,66 points."
  ),
  puce(
    "Un réseau convolutif volontairement simple — 235 627 paramètres — atteignant 96,92 % sur " +
    "le jeu de test officiel, et une chaîne de compression vers TensorFlow Lite dont le gain de " +
    "vitesse est décomposé entre changement de format et quantification proprement dite."
  ),
  puce(
    "Une comparaison avec l'apprentissage par transfert — MobileNetV2 gelé puis réglé finement " +
    "— et la mise au jour d'un second écart : ce réseau ne supporte pas la quantification " +
    "entière, quand le nôtre l'absorbe sans dommage."
  ),
  puce(
    "Une analyse d'erreurs montrant qu'elles ne sont pas aléatoires mais sémantiquement " +
    "structurées, et une étude du seuil d'abstention reliant couverture et exactitude."
  ),
  puce(
    "Un outil fonctionnel en trois services, mesurant en continu la classe prédite, la " +
    "confiance et la latence effective."
  ),
];

// ===========================================================================
// 2. ÉTAT DE L'ART
// ===========================================================================

const etatDeLArt = [
  h1("2. État de l'art"),

  h2("2.1 GTSRB et les architectures fondatrices"),
  p(
    "Le jeu de données GTSRB a été introduit par Stallkamp et ses collègues à l'occasion d'une " +
    "compétition organisée lors de la conférence IJCNN 2011. Il rassemble plus de 50 000 " +
    "images de panneaux allemands réparties en 43 classes, extraites de séquences vidéo " +
    "enregistrées depuis un véhicule en circulation. Sa particularité — et la source de la " +
    "difficulté méthodologique centrale de ce travail — est que chaque panneau physique y est " +
    "représenté par une série de trente clichés consécutifs."
  ),
  p(
    "Les résultats de cette compétition ont durablement marqué le domaine. Cireşan et ses " +
    "collègues l'ont remportée avec un comité de réseaux convolutifs profonds, atteignant " +
    "99,46 % — au-dessus de l'exactitude humaine mesurée à 98,84 %. Sermanet et LeCun ont " +
    "proposé une architecture multi-échelle, dans laquelle les caractéristiques des premières " +
    "couches sont injectées directement dans le classifieur, aux côtés de celles des couches " +
    "profondes."
  ),
  p(
    "Ces travaux cherchent l'exactitude maximale sans contrainte de calcul explicite. Le comité " +
    "de Cireşan agrège vingt-cinq réseaux et demande trente-sept heures d'entraînement sur " +
    "quatre cartes graphiques — approche difficilement transposable à un calculateur embarqué."
  ),
  riche([
    "Sermanet et LeCun signalent en outre, dès 2011, que mélanger les images de GTSRB au hasard " +
    "« produira des ensembles très semblables, et ne prédira pas correctement la performance " +
    "sur le jeu de test non vu ». ",
    { t: "L'avertissement est donc ancien ; ce qui manque, c'est sa mesure.", b: true },
    " C'est l'objet de notre premier résultat.",
  ]),

  h2("2.2 Architectures efficaces et compression"),
  p(
    "Une seconde ligne de recherche s'attache au coût de calcul. Howard et ses collègues ont " +
    "introduit les réseaux MobileNet, fondés sur les convolutions séparables en profondeur : au " +
    "lieu d'appliquer un filtre à tous les canaux simultanément, on traite chaque canal " +
    "séparément puis on les recombine par une convolution 1×1, ce qui divise le calcul par huit " +
    "à neuf. Sandler et ses collègues ont prolongé ce travail avec MobileNetV2, qui ajoute des " +
    "blocs résiduels inversés et des goulots linéaires. C'est à ce titre que MobileNetV2 sert " +
    "de point de comparaison dans ce travail."
  ),
  p(
    "Un troisième ensemble de travaux réduit un modèle après son entraînement. La " +
    "quantification, formalisée par Jacob et ses collègues, représente poids et activations sur " +
    "des entiers de faible précision ; l'élagage supprime les connexions de faible magnitude ; " +
    "la distillation, proposée par Hinton, Vinyals et Dean, entraîne un petit réseau à " +
    "reproduire les sorties d'un grand. C'est la quantification que nous mettons en œuvre, sous " +
    "ses formes dynamique et entière complète."
  ),

  h2("2.3 Interprétabilité et robustesse"),
  p(
    "Selvaraju et ses collègues ont proposé Grad-CAM, qui produit une carte de chaleur " +
    "indiquant quelles régions ont pesé sur la décision, à partir des gradients de la classe " +
    "prédite par rapport aux cartes d'activation de la dernière couche convolutive. Dans un " +
    "contexte de sécurité, cette vérification n'est pas cosmétique : elle détecte qu'un réseau " +
    "atteint une bonne exactitude en s'appuyant sur le fond plutôt que sur le panneau."
  ),
  p(
    "Eykholt et ses collègues ont montré que des autocollants apposés sur un panneau de stop " +
    "réel suffisent à le faire classer comme une limitation de vitesse dans 84,8 % des images " +
    "prises en conduite. Ce résultat pèse sur les considérations de sécurité de la section 6."
  ),

  h2("2.4 Deux travaux proches du nôtre"),
  p(
    "Zhang et ses collègues (2024) proposent un réseau allégé fondé sur MobileNetV1, réduisant " +
    "le nombre de paramètres de 25 à 54 % par rapport à différentes versions de YOLO, et — " +
    "point remarquable — le déploient sur un banc d'essai à microcontrôleur STM32F103 équipé " +
    "d'une caméra OV2640. Leur travail va plus loin que le nôtre sur la cible matérielle ; en " +
    "revanche ils ne discutent pas du protocole d'évaluation."
  ),
  p(
    "Youssouf (2022) construit un classifieur sur GTSRB, puis lui adjoint un détecteur — Faster " +
    "R-CNN et YOLOv4 — entraîné sur GTSDB. C'est l'architecture en deux étages que nous " +
    "désignons comme perspective en section 8.3. Ce travail confirme que GTSRB seul ne permet " +
    "pas la détection. Il annonce 99,20 % en classification, mais après un mélange aléatoire " +
    "des images : son chiffre est comparable à nos 99,58 %, non à nos 96,92 %."
  ),

  h2("2.5 Positionnement du travail"),
  p(
    "La littérature vise majoritairement l'état de l'art en exactitude, sans budget de latence " +
    "explicite, et rapporte souvent des scores obtenus par découpage aléatoire du jeu " +
    "d'apprentissage. Notre démarche est inverse sur les deux plans : nous fixons d'abord la " +
    "contrainte d'exécution, puis nous mesurons ce qu'elle coûte ; et nous mesurons également " +
    "ce que le protocole d'évaluation lui-même déplace dans le résultat annoncé."
  ),
];

// ===========================================================================
// 3. DONNÉES
// ===========================================================================

const donnees = [
  h1("3. Données"),

  h2("3.1 Source et volumétrie"),
  p(
    "Le jeu German Traffic Sign Recognition Benchmark comprend 39 209 images d'apprentissage " +
    "et 12 630 images de test, réparties en 43 classes. Les images ont été extraites de " +
    "séquences vidéo enregistrées depuis un véhicule circulant sur des routes allemandes, dans " +
    "des conditions de luminosité, de météo et de cadrage variées."
  ),
  p(
    "Chaque image est accompagnée des coordonnées du panneau qu'elle contient. Le cadrage est " +
    "donc fourni : le problème traité est un problème de classification, non de détection. " +
    "Cette limite est discutée en section 6."
  ),

  tableau(
    ["Ensemble", "Images", "Rôle"],
    [
      ["Apprentissage", "31 367", "ajustement des poids du réseau"],
      ["Validation", "7 842", "arrêt anticipé et choix des hyperparamètres"],
      ["Test officiel GTSRB", "12 630", "évaluation finale, jamais utilisée pendant l'entraînement"],
    ],
    [3, 2, 6],
    ["gauche", "droite", "gauche"]
  ),
  legendeTableau("Répartition des images."),

  h2("3.2 Structure en séries"),
  p(
    "GTSRB n'est pas une collection d'images indépendantes. Chaque panneau physique a été " +
    "photographié trente fois de suite, à mesure que le véhicule s'en approchait. Ces trente " +
    "clichés forment une série et se ressemblent fortement : même panneau, même arrière-plan, " +
    "même éclairage, seule l'échelle et le cadrage varient légèrement."
  ),
  riche([
    "Cette structure a une conséquence méthodologique majeure. Un découpage aléatoire image " +
    "par image répartit ces quasi-doublons de part et d'autre de la frontière " +
    "apprentissage/test. Le modèle est alors évalué sur des images qu'il a déjà pratiquement " +
    "vues, et son score est ",
    { t: "artificiellement gonflé", b: true },
    ". C'est la raison pour laquelle ce travail rapporte deux exactitudes distinctes, et " +
    "mesure l'écart entre elles.",
  ]),

  h2("3.3 Déséquilibre entre classes"),
  figure("distribution_classes.png", 560, 188),
  legendeFigure("Nombre d'images par classe dans le jeu d'apprentissage."),
  p(
    "La répartition est fortement déséquilibrée. La classe la plus fréquente, « Limitation à " +
    "50 km/h », compte 2 250 images ; la plus rare, « Limitation à 20 km/h », seulement 210. " +
    "Le rapport est de 10,7 pour 1."
  ),
  p(
    "Ce déséquilibre n'est pas un défaut du jeu de données : il reflète la fréquence réelle des " +
    "panneaux sur le réseau routier allemand. Il a néanmoins deux conséquences pratiques. " +
    "L'exactitude globale est tirée vers le haut par les classes fréquentes, ce qui impose de " +
    "regarder le rappel classe par classe. Et les classes rares disposent de moins d'exemples " +
    "pour apprendre, ce que la section 5 confirmera."
  ),

  h2("3.4 Résolution et prétraitement"),
  p(
    "Les images natives vont de 25×25 à 243×225 pixels, pour une médiane de 43×43. Un réseau " +
    "convolutif exigeant une entrée de taille fixe, toutes sont redimensionnées en 32×32 " +
    "pixels — un cran en dessous de la médiane. Ce choix est délibéré : il divise par deux le " +
    "nombre d'opérations par rapport à une entrée 48×48, au prix d'une perte de détail dont la " +
    "section 6 montrera qu'elle explique la structure des erreurs résiduelles."
  ),
  p(
    "Les pixels sont ramenés dans l'intervalle [0, 1]. Une précision technique mérite d'être " +
    "notée : la bibliothèque OpenCV, utilisée pour la lecture, renvoie les canaux dans l'ordre " +
    "bleu-vert-rouge et non rouge-vert-bleu. Sans conversion explicite, le réseau apprendrait " +
    "sur des couleurs inversées — les panneaux rouges lui apparaîtraient bleus. Cette erreur " +
    "ne provoque aucune exception et dégrade silencieusement les performances ; elle est " +
    "fréquente dans les travaux publiés en ligne sur ce jeu de données."
  ),

  h2("3.5 Augmentation de données"),
  p(
    "Pendant l'apprentissage, chaque image subit une transformation aléatoire : rotation de " +
    "±10 degrés, zoom de 15 %, translations horizontale et verticale de 10 %. Le réseau ne voit " +
    "ainsi jamais deux fois exactement la même image, ce qui limite la mémorisation."
  ),
  riche([
    "Aucune symétrie horizontale n'est appliquée, contrairement à ce qui se pratique " +
    "couramment en classification d'images. La raison est sémantique : un panneau ",
    { t: "« direction obligatoire à droite »", i: true },
    " retourné devient un panneau ",
    { t: "« direction obligatoire à gauche »", i: true },
    ", c'est-à-dire une autre classe. L'augmentation produirait alors des exemples étiquetés " +
    "faux.",
  ]),
  figure("effet_augmentation.png", 560, 90),
  legendeFigure("Une même image, transformée six fois par l'augmentation."),

  h2("3.6 Limites du jeu de données"),
  puce(
    "Les panneaux sont allemands. La signalisation sénégalaise et ouest-africaine diffère par " +
    "ses pictogrammes, son état d'entretien et son environnement visuel. Rien ne garantit la " +
    "transposition."
  ),
  puce(
    "Le cadrage est fourni. Un système complet devrait d'abord localiser le panneau dans la " +
    "scène, étape non traitée ici."
  ),
  puce(
    "Les conditions dégradées — pluie, brouillard, conduite nocturne — sont sous-représentées."
  ),
  puce(
    "Les images sont issues d'un unique dispositif de capture. Un changement de caméra ou " +
    "d'optique constituerait un décalage de domaine non évalué."
  ),
];

// ===========================================================================
// 4. MÉTHODOLOGIE
// ===========================================================================

const methodologie = [
  h1("4. Méthodologie"),

  h2("4.1 Architecture du réseau"),
  p(
    "Le réseau retenu est un réseau convolutif classique, organisé en trois blocs de " +
    "convolution et de sous-échantillonnage suivis d'une tête de classification dense. Chaque " +
    "bloc double le nombre de filtres et divise par deux les dimensions spatiales : le réseau " +
    "échange progressivement de la résolution spatiale contre de la richesse sémantique."
  ),

  tableau(
    ["Couche", "Sortie", "Paramètres"],
    [
      ["Entrée", "32 × 32 × 3", "0"],
      ["Conv2D 32 filtres (3×3), ReLU", "30 × 30 × 32", "896"],
      ["MaxPooling2D (2×2)", "15 × 15 × 32", "0"],
      ["Conv2D 64 filtres (3×3), ReLU", "13 × 13 × 64", "18 496"],
      ["MaxPooling2D (2×2)", "6 × 6 × 64", "0"],
      ["Conv2D 128 filtres (3×3), ReLU", "4 × 4 × 128", "73 856"],
      ["MaxPooling2D (2×2)", "2 × 2 × 128", "0"],
      ["Flatten", "512", "0"],
      ["Dense 256, ReLU", "256", "131 328"],
      ["Dropout 0,5", "256", "0"],
      ["Dense 43, softmax", "43", "11 051"],
      ["Total", "", "235 627"],
    ],
    [5, 3, 2],
    ["gauche", "centre", "droite"]
  ),
  legendeTableau("Architecture détaillée. Le modèle occupe 2,74 Mo au format Keras."),

  p(
    "L'essentiel des paramètres — 131 328 sur 235 627, soit 56 % — se concentre dans la couche " +
    "dense qui suit l'aplatissement. C'est le point sur lequel il faudrait revenir pour réduire " +
    "encore le modèle, par exemple en remplaçant l'aplatissement par un moyennage global."
  ),
  p(
    "Un taux d'abandon de 0,5 est appliqué avant la couche de sortie. À chaque étape " +
    "d'apprentissage, la moitié des neurones de la couche dense est désactivée au hasard, ce " +
    "qui empêche le réseau de faire reposer sa décision sur un petit nombre de connexions."
  ),

  h2("4.2 Entraînement"),
  p(
    "La fonction de perte est l'entropie croisée catégorielle, adaptée à une classification " +
    "en classes mutuellement exclusives. L'optimiseur est Adam, avec un taux d'apprentissage " +
    "initial de 0,001. Les lots comptent 64 images."
  ),
  p(
    "Un arrêt anticipé surveille la perte de validation : si elle ne s'améliore plus pendant " +
    "trois tours, l'entraînement s'interrompt et les meilleurs poids sont restaurés. Le budget " +
    "maximal est de quinze tours. L'entraînement complet a duré 10,8 minutes sur processeur."
  ),

  h2("4.3 Les deux protocoles d'évaluation"),
  p(
    "C'est le point méthodologique central de ce travail. Le même modèle, entraîné une seule " +
    "fois, est évalué de deux manières distinctes."
  ),
  puce(
    "Découpage aléatoire stratifié : 20 % du jeu d'apprentissage sont mis de côté par " +
    "train_test_split, avec conservation des proportions de chaque classe. C'est la méthode la " +
    "plus répandue, et celle qu'emploient la plupart des travaux publiés en ligne sur GTSRB."
  ),
  puce(
    "Jeu de test officiel : les 12 630 images fournies séparément par GTSRB, issues de " +
    "panneaux physiques différents photographiés lors d'autres trajets."
  ),
  p(
    "Le premier protocole souffre de la fuite décrite en section 3.2 ; le second en est exempt. " +
    "L'écart entre les deux scores mesure directement l'ampleur de cette fuite."
  ),

  h2("4.4 Protocole de mesure de la latence"),
  p(
    "Chaque mesure de latence comprend une phase de rodage de vingt inférences, destinée à " +
    "laisser le moteur de calcul allouer ses tampons et charger ses noyaux, suivie de deux " +
    "cents inférences chronométrées. On rapporte la moyenne et le 95ᵉ centile. Ce dernier " +
    "importe davantage que la moyenne pour un système soumis à une échéance : il décrit le pire " +
    "cas courant, celui qui détermine si la contrainte temporelle est respectée."
  ),
  p(
    "Le notebook 05 consigne automatiquement l'environnement de mesure — processeur, nombre de " +
    "cœurs, mémoire vive, système d'exploitation, versions de Python, TensorFlow et Keras, " +
    "présence ou non d'un accélérateur — dans le fichier reports/environnement_mesure.csv. " +
    "Sans cette information, une latence absolue n'est pas interprétable et ne peut être " +
    "reproduite."
  ),
  tableau(
    ["Élément", "Valeur"],
    [
      ["Processeur", "Intel Core i7-1355U (13ᵉ génération)"],
      ["Cœurs", "10 physiques, 12 logiques"],
      ["Mémoire vive", "14,8 Go"],
      ["Accélérateur", "aucun — processeur seul"],
      ["Système", "Linux 7.0.0-29"],
      ["Python / TensorFlow / Keras", "3.12.11 / 2.21.0 / 3.15.1"],
    ],
    [5, 6],
    ["gauche", "gauche"]
  ),
  legendeTableau("Environnement de mesure (reports/environnement_mesure.csv)."),

  p(
    "L'absence d'accélérateur mérite d'être soulignée : toutes les latences rapportées dans ce " +
    "mémoire sont des latences processeur. C'est un choix cohérent avec le sujet, puisqu'un " +
    "calculateur embarqué de véhicule ne dispose généralement pas d'une carte graphique de " +
    "bureau. C'est aussi ce qui rend les chiffres transposables : ils décrivent le pire cas " +
    "raisonnable plutôt que le meilleur."
  ),

  h2("4.5 Chaîne de compression"),
  p(
    "Le modèle entraîné est converti au format TensorFlow Lite, destiné aux appareils à " +
    "ressources limitées. Deux versions sont produites : une conversion simple en flottants " +
    "32 bits, sans perte ; et une version quantifiée, dans laquelle les poids sont représentés " +
    "sur huit bits entiers. Cette seconde conversion est purement post-entraînement : elle ne " +
    "nécessite ni réentraînement, ni jeu de calibration."
  ),
];

// ===========================================================================
// 5. RÉSULTATS
// ===========================================================================

const resultats = [
  h1("5. Résultats"),

  h2("5.1 Apprentissage"),
  figure("courbes_apprentissage.png", 560, 191),
  legendeFigure("Exactitude et perte au cours de l'entraînement."),
  p(
    "Le réseau progresse rapidement sur les premiers tours puis se stabilise. L'exactitude de " +
    "validation dépasse celle d'apprentissage, ce qui peut surprendre mais s'explique : le " +
    "taux d'abandon et l'augmentation de données compliquent la tâche pendant l'apprentissage, " +
    "alors que la validation s'effectue sur des images intactes et avec l'ensemble des " +
    "neurones actifs."
  ),

  h2("5.2 Les deux évaluations"),
  tableau(
    ["Protocole d'évaluation", "Images", "Exactitude"],
    [
      ["Découpage aléatoire stratifié", "7 842", "99,58 %"],
      ["Jeu de test officiel GTSRB", "12 630", "96,92 %"],
      ["Écart", "", "2,66 points"],
    ],
    [5, 2, 3],
    ["gauche", "droite", "droite"]
  ),
  legendeTableau("Le même modèle, évalué de deux manières."),

  riche([
    "L'écart atteint ",
    { t: "2,66 points", b: true },
    ". Les deux chiffres sont exacts, mais ils ne mesurent pas la même chose. Le premier " +
    "répond à la question « le modèle sait-il reclasser des photographies de panneaux qu'il a " +
    "déjà vus ? », le second à « sait-il reconnaître un panneau nouveau ? ». Pour un système " +
    "embarqué dans un véhicule, seule la seconde question a un sens.",
  ]),
  p(
    "Cet écart explique aussi pourquoi tant de travaux publiés en ligne sur GTSRB annoncent des " +
    "exactitudes de 97 à 99 % : ils rapportent le premier chiffre. Toutes les valeurs qui " +
    "suivent dans ce mémoire sont établies sur le jeu de test officiel."
  ),

  h2("5.3 Compression et latence"),
  p(
    "Le modèle est converti au format TensorFlow Lite selon trois régimes : flottant 32 bits, " +
    "quantification dynamique des poids, et quantification entière complète où les activations " +
    "sont elles aussi ramenées sur huit bits à l'aide d'un jeu de calibration. Le notebook 05 " +
    "les mesure toutes dans une même session, sur les mêmes images."
  ),
  tableau(
    ["Version du modèle", "Taille", "Exactitude", "Inférence moy.", "95ᵉ centile", "Images/s"],
    [
      ["Keras (.keras)", "2,74 Mo", "96,92 %", "52,74 ms", "70,90 ms", "19"],
      ["TFLite float32", "0,90 Mo", "96,92 %", "0,145 ms", "0,235 ms", "3 509"],
      ["TFLite quantification dynamique", "0,24 Mo", "96,95 %", "0,057 ms", "0,066 ms", "5 587"],
      ["TFLite entier complet (int8)", "0,24 Mo", "96,95 %", "0,196 ms", "0,307 ms", "2 500"],
    ],
    // « Exactitude » et « Inférence moy. » ont besoin d'un peu de large :
    // à poids égal, LibreOffice coupait « Exactitud / e » dans l'en-tête.
    [17, 6, 8, 8, 7, 6],
    ["gauche", "droite", "droite", "droite", "droite", "droite"]
  ),
  legendeTableau(
    "Exactitudes sur les 12 630 images du test officiel ; latences sur processeur Intel x86, " +
    "prétraitement compris dans les images par seconde."
  ),

  riche([
    "La compression réduit le fichier de ",
    { t: "91 %", b: true },
    " et l'exactitude augmente de 0,03 point. Cette hausse n'est pas un effet de la " +
    "quantification : elle correspond à quatre images sur 12 630 dont l'arrondi des poids a " +
    "fait basculer la décision du bon côté, et elle est statistiquement indiscernable de zéro. " +
    "C'est précisément le résultat — ",
    { t: "la quantification ne coûte rien en exactitude", b: true },
    ". La décision d'un classifieur dépend de l'ordre des scores de sortie, pas de leur valeur " +
    "exacte ; arrondir les poids déplace tous les scores sans changer, presque toujours, lequel " +
    "est le plus grand.",
  ]),
  p(
    "Le gain de vitesse demande une lecture prudente. Le rapport brut entre Keras et la version " +
    "dynamique dépasse 900, ce qui n'a aucun sens physique. Le passage au format TensorFlow " +
    "Lite en apporte l'essentiel — mais il s'agit de la suppression du surcoût de l'interface " +
    "Python de Keras, qui reconstruit un graphe d'exécution à chaque appel sur une image " +
    "isolée. Ce n'est pas un modèle plus efficace, c'est un appel moins coûteux. La " +
    "quantification dynamique apporte ensuite un facteur 2,5, et celui-là correspond bien à un " +
    "gain de calcul."
  ),
  riche([
    "Reste le résultat le plus contre-intuitif du tableau : la quantification ",
    { t: "entière complète est plus lente", b: true },
    " que la dynamique, et même que le flottant 32 bits, pour la même taille de fichier. " +
    "L'explication tient au matériel. Un processeur x86 dispose d'unités flottantes très " +
    "optimisées ; ses noyaux entiers 8 bits sont peu utilisés et bien moins soignés. S'y ajoute " +
    "le coût de quantification et de déquantification des entrées et des sorties, absent des " +
    "autres variantes. Sur un processeur ARM doté des instructions vectorielles dédiées, le " +
    "classement s'inverse — c'est le matériel pour lequel Jacob et ses coauteurs ont conçu ce " +
    "schéma.",
  ]),
  encadre(
    "Une latence n'a de sens que rapportée à son matériel. Notre banc d'essai mesure un " +
    "processeur de portable, pas un calculateur embarqué. Conclure de ces chiffres que la " +
    "quantification entière est inutile serait une erreur de raisonnement : nous mesurons " +
    "qu'elle est inutile ici. C'est aussi ce qui justifie le choix de la quantification " +
    "dynamique pour l'application."
  ),

  h2("5.4 Apprentissage par transfert"),
  p(
    "Un réseau pré-entraîné sur ImageNet fait-il mieux qu'un réseau conçu sur mesure ? " +
    "MobileNetV2, entraîné sur 1,2 million d'images et 1 000 catégories, a été transféré sur " +
    "notre tâche en deux étapes : d'abord avec son backbone entièrement gelé, seule la tête de " +
    "classification étant apprise ; puis par réglage fin des trente dernières couches, à un " +
    "taux d'apprentissage cent fois plus faible."
  ),
  p(
    "Le découpage des données est rigoureusement identique à celui du CNN sur mesure — mêmes " +
    "indices, même graine — et l'évaluation porte sur le même jeu de test officiel. Une " +
    "différence subsiste : MobileNetV2 exige une entrée d'au moins 96 × 96 pixels pour que ses " +
    "poids ImageNet aient un sens, contre 32 × 32 pour notre réseau. Il traite donc neuf fois " +
    "plus de pixels."
  ),

  tableau(
    ["Modèle", "Entrée", "Paramètres", "Taille", "Exactitude"],
    [
      ["CNN sur mesure", "32 × 32", "235 627", "2,74 Mo", "96,92 %"],
      ["MobileNetV2 gelé", "96 × 96", "2 313 067", "21,36 Mo", "72,48 %"],
      ["MobileNetV2 réglage fin", "96 × 96", "2 313 067", "21,36 Mo", "79,41 %"],
    ],
    [4, 2, 2, 2, 2],
    ["gauche", "centre", "droite", "droite", "droite"]
  ),
  legendeTableau("Trois approches évaluées sur les mêmes 12 630 images."),

  riche([
    "Le résultat est net et contre-intuitif : ",
    { t: "le réseau conçu sur mesure devance MobileNetV2 de 17,51 points", b: true },
    ", tout en étant dix fois plus petit en nombre de paramètres et près de huit fois plus " +
    "léger sur disque. L'apprentissage par transfert, présenté dans la plupart des cours " +
    "comme la méthode de choix dès que les données sont limitées, échoue ici.",
  ]),
  p(
    "L'explication tient à la distance entre les domaines. ImageNet est constitué de " +
    "photographies d'objets naturels — animaux, végétaux, ustensiles — dont les " +
    "caractéristiques discriminantes sont des textures, des fourrures, des matières. Un " +
    "panneau de signalisation est l'inverse : une forme géométrique simple, une palette de " +
    "couleurs normalisée par la réglementation, un pictogramme au tracé net. Les " +
    "caractéristiques apprises sur ImageNet ne décrivent pas ce qui distingue un panneau d'un " +
    "autre."
  ),
  p(
    "Le réglage fin confirme ce diagnostic par la voie inverse. En dégelant les trente " +
    "dernières couches, l'exactitude passe de 72,48 % à 79,41 %, soit 6,93 points pour huit " +
    "tours supplémentaires : c'est parce que les caractéristiques d'ImageNet étaient inadaptées " +
    "que les spécialiser rapporte autant. Deux réserves accompagnent ce résultat. Le réglage " +
    "fin n'a porté que sur trente couches et huit tours ; et MobileNetV2, conçu pour des " +
    "entrées de 224 × 224, fonctionne à 96 × 96 hors de son régime nominal. Ce sont des pistes " +
    "d'amélioration, non une invalidation — un écart de 17,5 points ne se comble pas par un " +
    "ajustement."
  ),

  h3("Un second écart, révélé par la compression"),
  riche([
    "Le banc d'essai compresse les deux modèles selon les mêmes méthodes, et fait apparaître " +
    "une différence de nature. La quantification entière complète, qui ne coûte rien à notre " +
    "petit réseau, ",
    { t: "fait chuter MobileNetV2 de dix-huit points", b: true },
    " sur l'échantillon de mesure. La raison est structurelle : MobileNetV2 est bâti sur des " +
    "goulots linéaires, couches délibérément étroites où l'information est comprimée sans " +
    "non-linéarité. Elles n'ont, par construction, aucune marge de précision à céder. Notre " +
    "réseau, plus large et plus redondant à chaque étage, absorbe le même arrondi sans dommage.",
  ]),
  encadre(
    "Une architecture optimisée pour la légèreté n'est pas nécessairement une architecture " +
    "compressible. MobileNetV2 a déjà dépensé sa redondance pour être petit ; il ne lui en reste " +
    "plus pour encaisser la quantification. C'est le résultat le plus fin de ce mémoire, et il " +
    "n'apparaît qu'en croisant deux axes que l'on étudie d'ordinaire séparément."
  ),

  riche([
    "Pour la question posée par ce mémoire, la conclusion est directe. Le modèle le plus " +
    "petit, le plus rapide et le plus léger est aussi ",
    { t: "le plus exact", b: true },
    ", et c'est en outre le seul des deux qui supporte d'être compressé jusqu'au bout. Il n'y " +
    "a, sur cette tâche, aucun arbitrage à faire entre performance et coût : les deux vont dans " +
    "le même sens.",
  ]),

  h2("5.5 Performance par classe"),
  p(
    "L'exactitude globale masque de fortes disparités. Sur les 43 classes, 33 dépassent 95 % " +
    "de rappel, mais deux restent sous 80 %. Le détail des huit classes les moins bien " +
    "reconnues figure au tableau E.1."
  ),

  riche([
    "Le cas le plus préoccupant est ",
    { t: "« Passage pour piétons »", b: true },
    " : sur soixante panneaux de ce type présents dans le jeu de test, le modèle en manque " +
    "trente. Un rappel de 50 % signifie qu'un panneau sur deux passe inaperçu — pour une " +
    "classe dont l'enjeu de sécurité est parmi les plus élevés du jeu. Ce point est repris en " +
    "section 6.",
  ]),

  h2("5.6 Analyse des confusions"),
  p(
    "Les douze confusions les plus fréquentes concentrent 47 % des 389 erreurs. Surtout, ces " +
    "erreurs ne sont pas réparties au hasard : elles opposent presque systématiquement des " +
    "panneaux visuellement voisins. Les limitations de vitesse se confondent entre elles, les " +
    "triangles de danger entre eux. La confusion la plus fréquente oppose « Limitation à " +
    "60 km/h » et « Limitation à 80 km/h », vingt-trois fois — deux disques à bordure rouge " +
    "dont seul le premier chiffre diffère."
  ),
  p(
    "La matrice de confusion complète est reportée en figure E.1, et le détail des huit " +
    "confusions dominantes au tableau E.2."
  ),

  h2("5.7 Calibration et seuil d'abstention"),
  p(
    "Un système d'aide à la conduite peut refuser de répondre lorsqu'il n'est pas sûr. Encore " +
    "faut-il que sa confiance annoncée soit informative."
  ),
  p(
    "Le réglage est exploitable. En s'abstenant sur 2,7 % des images — celles où la confiance " +
    "est inférieure à 70 % — le système gagne 1,37 point d'exactitude sur celles qu'il traite. " +
    "À 95 %, il atteint 99,32 % d'exactitude en renvoyant 7,4 % des cas au conducteur. La " +
    "confiance du réseau est donc informative, ce qui n'a rien d'automatique. Le compromis " +
    "complet entre couverture et exactitude est donné au tableau E.3."
  ),

  h2("5.8 Interprétabilité"),
  p(
    "Un modèle exact peut l'être pour de mauvaises raisons. Grad-CAM permet de le vérifier en " +
    "remontant le gradient du score de la classe prédite jusqu'à la dernière couche de " +
    "convolution, ce qui désigne les régions de l'image ayant pesé sur la décision. Dix images " +
    "du jeu de test ont été analysées : trois prédictions correctes, trois erreurs, deux cas " +
    "difficiles et deux erreurs commises avec plus de 90 % de confiance."
  ),

  figure("gradcam_profondeurs.png", 460, 107),
  legendeFigure(
    "La même image expliquée à trois profondeurs. Les couches basses réagissent aux contours, " +
    "les couches hautes à la forme entière du panneau."
  ),

  ...sectionGradcam(),

  p(
    "La planche complète des dix images, avec pour chacune l'original, la carte de chaleur et " +
    "leur superposition, figure en annexe D."
  ),
];

// ===========================================================================
// 6. DISCUSSION
// ===========================================================================

const discussion = [
  h1("6. Discussion"),

  h2("6.1 Ce que le protocole d'évaluation déplace"),
  p(
    "L'écart de 2,66 points entre les deux évaluations est le premier résultat de ce travail. " +
    "Il ne révèle aucun défaut du modèle : il révèle un défaut de la méthode d'évaluation la " +
    "plus répandue. Un découpage aléatoire sur un jeu structuré en séries mesure en partie la " +
    "capacité de mémorisation du réseau, pas sa capacité de généralisation."
  ),
  p(
    "La conséquence pratique dépasse ce projet. Un ingénieur qui validerait un système " +
    "d'assistance à la conduite sur la foi d'un découpage aléatoire surestimerait sa " +
    "performance réelle de près de trois points — soit, rapporté aux 12 630 images de test, " +
    "environ 336 panneaux mal reconnus qu'il n'aurait pas vus venir."
  ),

  h2("6.2 Un compromis vitesse-exactitude qui n'existe pas"),
  p(
    "Le second résultat contredit l'intuition dont part la problématique. On s'attendait à " +
    "devoir arbitrer entre exactitude et rapidité. La mesure montre qu'à cette échelle, " +
    "l'arbitrage est vide : la quantification sur huit bits divise la taille du modèle par " +
    "onze et le rend deux fois et demie plus rapide, pour une variation d'exactitude " +
    "indiscernable du bruit statistique."
  ),
  p(
    "Il faut cependant se garder d'une généralisation abusive. Ce résultat vaut pour un réseau " +
    "de 235 627 paramètres sur une tâche à 43 classes. La littérature rapporte des pertes " +
    "sensibles lorsque la quantification est appliquée à des réseaux déjà très compacts, dont " +
    "les poids disposent de moins de redondance à sacrifier."
  ),

  h2("6.3 La structure des erreurs"),
  p(
    "Les erreurs résiduelles ne sont pas aléatoires. Elles opposent des panneaux qui se " +
    "ressemblent : limitations de vitesse entre elles, triangles de danger entre eux, flèches " +
    "directionnelles entre elles. Cette structure a une cause identifiable."
  ),
  riche([
    "Le réseau reconnaît sans difficulté la ",
    { t: "forme", i: true },
    " et la ",
    { t: "couleur", i: true },
    " d'un panneau — disque rouge, triangle à bordure rouge, cercle bleu. Ce qu'il distingue " +
    "mal, c'est le ",
    { t: "détail inscrit à l'intérieur", b: true },
    " : le chiffre d'une limitation, le pictogramme d'un danger. À une résolution de 32×32 " +
    "pixels, un chiffre occupe une dizaine de pixels de haut. L'information nécessaire pour " +
    "distinguer un 60 d'un 80 est en grande partie détruite par le redimensionnement.",
  ]),
  p(
    "La figure E.2 rassemble les erreurs commises avec la plus grande confiance : toutes " +
    "opposent des panneaux de même silhouette."
  ),
  p(
    "Le levier d'amélioration est donc clairement désigné : augmenter la résolution d'entrée, " +
    "ou traiter les familles ambiguës par un second classifieur spécialisé, appelé uniquement " +
    "lorsque le premier hésite entre deux panneaux d'une même famille. Cette seconde piste a " +
    "l'avantage de ne coûter du temps de calcul que sur les cas difficiles."
  ),

  h2("6.4 Le cas « Passage pour piétons »"),
  p(
    "Une classe mérite un traitement à part. Le panneau « Passage pour piétons » obtient un " +
    "rappel de 50 % : un panneau sur deux n'est pas reconnu. Sa confusion dominante est avec " +
    "« Priorité à la prochaine intersection », vingt-trois occurrences sur soixante. Ces deux " +
    "panneaux sont des triangles à bordure rouge dont le pictogramme intérieur est sombre et " +
    "fin ; à 32×32 pixels, une silhouette de piéton et une intersection de traits se " +
    "distinguent mal. La classe ne compte par ailleurs que 210 images d'apprentissage, la plus " +
    "rare du jeu. Les deux causes se cumulent."
  ),
  p(
    "L'enjeu de sécurité rend ce point non négociable pour un déploiement réel. Manquer un " +
    "passage piéton est autrement plus grave que confondre deux limitations de vitesse " +
    "voisines. Une pondération de la fonction de perte en faveur des classes rares, ou un " +
    "sur-échantillonnage ciblé, constituerait la première correction à apporter."
  ),

  h2("6.5 Biais et limites"),
  puce(
    "Biais géographique : le modèle n'a vu que des panneaux allemands, photographiés par un " +
    "unique dispositif. Son application à la signalisation sénégalaise demanderait au minimum " +
    "une évaluation sur des données locales, et probablement un réapprentissage."
  ),
  puce(
    "Biais de fréquence : le déséquilibre du jeu se répercute directement sur la performance " +
    "des classes rares, comme le montre le cas du passage piéton."
  ),
  puce(
    "Conditions non couvertes : pluie, brouillard, conduite nocturne, panneaux partiellement " +
    "masqués ou dégradés sont sous-représentés."
  ),
  puce(
    "Absence de détection : le système suppose le panneau déjà cadré. En conditions réelles, " +
    "la localisation constitue une source d'erreur supplémentaire, non évaluée ici."
  ),

  h2("6.6 Considérations éthiques et de sécurité"),
  riche([
    "Les erreurs de ce système ne sont pas symétriques. Confondre une limitation à 70 km/h " +
    "avec une limitation à 30 km/h provoque un freinage inopportun ; l'erreur inverse autorise " +
    "un excès de vitesse. Le coût des deux erreurs diffère radicalement, alors que la fonction " +
    "de perte utilisée les traite de manière identique. Une matrice de coût asymétrique serait " +
    "plus fidèle à l'enjeu réel.",
  ]),
  p(
    "Le système doit par ailleurs rester une aide, non une décision. Le seuil d'abstention " +
    "étudié en section 5.7 en est l'instrument : mieux vaut ne rien afficher qu'afficher une " +
    "limitation erronée. Un affichage sans indication de confiance donnerait au conducteur une " +
    "assurance que les mesures ne justifient pas."
  ),
  p(
    "Enfin, les travaux d'Eykholt et de ses collègues ont montré qu'un autocollant apposé sur " +
    "un panneau de stop suffit à le faire classer comme une limitation de vitesse. Aucune " +
    "évaluation de robustesse adverse n'a été menée dans ce travail ; elle serait indispensable " +
    "avant tout déploiement, la surface d'attaque étant ici physique et donc accessible à " +
    "quiconque."
  ),
];

// ===========================================================================
// 7. L'OUTIL
// ===========================================================================

const outil = [
  h1("7. L'outil"),

  h2("7.1 Architecture logicielle"),
  p(
    "L'outil est organisé en trois services indépendants, chacun avec une responsabilité " +
    "unique."
  ),

  tableau(
    ["Service", "Technologie", "Responsabilité"],
    [
      ["Service d'inférence", "FastAPI, Python", "servir le modèle quantifié ; sans état"],
      ["Backend", "Spring Boot 4.1, Java 21", "orchestrer, historiser, agréger"],
      ["Front", "Angular", "capture, affichage, tableau de bord"],
      ["Base de données", "PostgreSQL", "historique des prédictions"],
    ],
    [3, 3, 5],
    ["gauche", "gauche", "gauche"]
  ),
  legendeTableau("Les composants de l'outil."),

  p(
    "Le front n'appelle jamais le service d'inférence directement : il passe par le backend, " +
    "qui communique avec lui au moyen d'un client OpenFeign. Ce découpage a une justification " +
    "précise. Le modèle évolue à son propre rythme — réentraînement, changement de résolution, " +
    "nouvelle quantification — derrière un contrat HTTP stable. Le backend et le front n'ont " +
    "pas à être modifiés lorsque le modèle change."
  ),
  p(
    "Le service d'inférence suit une architecture hexagonale : le domaine ne dépend que de la " +
    "bibliothèque standard, et le moteur d'inférence est atteint à travers une interface. Cette " +
    "abstraction permet de remplacer TensorFlow Lite sans toucher au métier, et de faire " +
    "tourner la suite de tests avec un classifieur factice, sans charger le moindre modèle."
  ),

  h2("7.2 Décisions de conception notables"),
  puce(
    "Le modèle est chargé une seule fois au démarrage, et trois inférences à vide y sont " +
    "exécutées. Le charger à chaque requête coûterait plusieurs centaines de millisecondes pour " +
    "une inférence qui en prend 0,3 ; et la première inférence, toujours la plus lente, vaut " +
    "mieux d'être consommée avant l'arrivée du premier utilisateur."
  ),
  puce(
    "Le service démarre même si le modèle est absent : la sonde de vivacité répond, celle de " +
    "disponibilité échoue. Un orchestrateur peut ainsi diagnostiquer la panne au lieu de " +
    "boucler sur des redémarrages sans journaux exploitables."
  ),
  puce(
    "Les prédictions issues du flux vidéo ne sont pas conservées en base. Les écrire toutes " +
    "ferait de la base le goulot d'étranglement d'une fonctionnalité dont l'intérêt est " +
    "précisément la vitesse."
  ),
  puce(
    "Le prétraitement du service reproduit exactement celui de l'entraînement, conversion des " +
    "canaux comprise. Un écart, même minime, dégraderait les prédictions sans provoquer la " +
    "moindre erreur."
  ),

  h2("7.3 Latence en conditions d'usage"),
  p(
    "Les mesures effectuées à travers la chaîne complète livrent un enseignement qui ne " +
    "ressort pas des mesures isolées du modèle."
  ),

  tableau(
    ["Étape mesurée", "Durée"],
    [
      ["Inférence pure (modèle quantifié)", "0,30 ms"],
      ["Appel complet au service d'inférence", "3 à 6 ms"],
      ["Aller-retour depuis le backend", "11 à 43 ms"],
    ],
    [6, 2],
    ["gauche", "droite"]
  ),
  legendeTableau("Décomposition du temps de réponse."),

  riche([
    "L'inférence représente ",
    { t: "moins de 3 % du temps total", b: true },
    ". Le transport réseau, le décodage de l'image et la sérialisation dominent largement. La " +
    "conséquence est directe : optimiser davantage le modèle n'apporterait plus rien de " +
    "perceptible à l'utilisateur. Le goulot d'étranglement s'est déplacé, et tout effort " +
    "d'optimisation supplémentaire devrait porter sur la chaîne de transport, non sur le " +
    "réseau de neurones.",
  ]),

  h2("7.4 Le démonstrateur temps réel"),
  p(
    "Avant le développement de l'interface web, un démonstrateur en ligne de commande valide " +
    "la faisabilité temps réel sur flux vidéo. Il capture la webcam, classe en continu et " +
    "affiche quatre informations : la classe reconnue, l'indice de confiance, la latence de " +
    "traitement décomposée entre prétraitement et inférence, et la cadence effective en images " +
    "par seconde."
  ),

  p(
    "Trois décisions y méritent d'être signalées. Le démonstrateur affiche un cadre au centre " +
    "de l'image et ne classe que son contenu : le modèle sait classer un panneau cadré, pas le " +
    "localiser. Il affiche ensuite deux chiffres qu'il ne faut pas confondre — la latence de " +
    "traitement mesure ce que coûte le modèle, la cadence en images par seconde mesure le " +
    "rythme réel de la boucle, capture et affichage compris. La seconde est toujours très " +
    "inférieure à l'inverse de la première : c'est la caméra qui impose son rythme, non le " +
    "modèle. Enfin, sous le seuil de confiance, l'outil affiche « Incertain » et un cadre rouge " +
    "au lieu d'une classe, mise en œuvre concrète de la section 5.7."
  ),

  h3("Mode d'emploi"),
  puce(
    "python src/demo_webcam.py lance la reconnaissance sur la webcam. --modele choisit une " +
    "variante, --seuil 0.80 relève l'abstention, --zone 0.6 agrandit le cadre central, " +
    "--video sequence.mp4 rejoue un fichier au lieu de la caméra."
  ),
  puce(
    "En cours d'exécution : « q » quitte en libérant la caméra, « e » enregistre une capture, " +
    "« p » met en pause. La libération se fait dans un bloc finally : sans quoi une " +
    "interruption laisse le périphérique verrouillé et le lancement suivant échoue sans message " +
    "explicite — particulièrement fâcheux le jour d'une soutenance."
  ),

  ...capturesDemonstrateur(),
];

// ===========================================================================
// 8. CONCLUSION
// ===========================================================================

const conclusion = [
  h1("8. Conclusion et perspectives"),

  h2("8.1 Réponses aux questions posées"),
  riche([
    { t: "Le protocole d'évaluation déplace le résultat de 2,66 points. ", b: true },
    "Le même modèle obtient 99,58 % par découpage aléatoire et 96,92 % sur le jeu de test " +
    "officiel. Cet écart n'est pas une erreur de mesure : c'est la fuite induite par les " +
    "séries de trente clichés d'un même panneau. Il explique une part importante des scores " +
    "élevés rapportés en ligne sur ce jeu de données.",
  ]),
  riche([
    { t: "La quantification ne coûte rien. ", b: true },
    "Le passage aux poids sur huit bits réduit le fichier de 91 %, divise la latence par deux " +
    "et demie, et laisse l'exactitude inchangée à 0,03 point près — soit quatre images sur " +
    "12 630. Le compromis vitesse-exactitude que l'on postule habituellement n'existe pas à " +
    "cette échelle.",
  ]),
  riche([
    { t: "L'apprentissage par transfert échoue sur cette tâche. ", b: true },
    "MobileNetV2 plafonne à 72,48 % avec un backbone gelé et à 79,41 % après réglage fin, " +
    "contre 96,92 % pour un réseau de 235 627 paramètres entraîné de zéro. Les panneaux sont " +
    "trop éloignés du domaine d'ImageNet : formes géométriques et couleurs normalisées, là où " +
    "ImageNet apprend des textures. Il ne supporte pas non plus la quantification entière, que " +
    "notre réseau absorbe sans dommage.",
  ]),
  riche([
    { t: "Les erreurs sont structurées, donc corrigibles. ", b: true },
    "Elles opposent des panneaux visuellement voisins et proviennent de la résolution 32×32, " +
    "qui détruit le détail inscrit à l'intérieur du panneau. Ce n'est pas une limite de " +
    "l'architecture, mais la conséquence d'un choix assumé au profit de la vitesse.",
  ]),

  h2("8.2 Un enseignement inattendu"),
  p(
    "Le résultat le plus utile n'est peut-être aucun de ceux qui précèdent. La décomposition du " +
    "temps de réponse en conditions d'usage montre que l'inférence représente moins de 3 % de " +
    "la latence perçue. Tout l'effort d'optimisation du modèle porte donc sur une fraction " +
    "marginale du problème réel. Cela ne le rend pas inutile — il conditionne la possibilité " +
    "même du déploiement sur une cible à mémoire limitée — mais optimiser un modèle sans " +
    "mesurer la chaîne complète dans laquelle il s'insère revient à polir une pièce dont " +
    "personne ne verra la surface."
  ),

  h2("8.3 Perspectives"),
  puce(
    "Distillation depuis un ensemble de réseaux, à la manière de Cireşan, vers notre modèle " +
    "de 235 627 paramètres. C'est la piste la plus prometteuse pour combler l'écart avec " +
    "l'état de l'art sans rien coûter à l'inférence : seul l'entraînement changerait."
  ),
  puce(
    "Classifieur en cascade : un second réseau, à résolution supérieure, appelé uniquement " +
    "lorsque le premier hésite entre deux panneaux d'une même famille. Le surcoût ne serait " +
    "payé que sur les cas difficiles, et l'analyse d'erreurs désigne précisément ces familles."
  ),
  puce(
    "Pondération de la perte en faveur des classes rares, dont le cas du passage piéton montre " +
    "la nécessité ; et portage sur cible ARM, pour vérifier que la quantification entière y " +
    "retrouve l'avantage qu'elle n'a pas sur notre processeur de mesure."
  ),
  puce(
    "Passage de la classification à la détection, au moyen d'un détecteur YOLO en amont. Cela " +
    "suppose un jeu annoté en boîtes englobantes, GTSDB par exemple, que GTSRB ne remplace " +
    "pas. Puis un jeu local sur la signalisation sénégalaise, et une évaluation de la " +
    "robustesse adverse."
  ),
];

// ===========================================================================
// 9. BIBLIOGRAPHIE ET ANNEXES
// ===========================================================================

const reference = (texte) =>
  new Paragraph({
    children: [new TextRun({ text: texte, size: 22 })],
    alignment: AlignmentType.JUSTIFIED,
    spacing: { after: 140, line: 300 },
    indent: { left: convertInchesToTwip(0.3), hanging: convertInchesToTwip(0.3) },
  });

const bibliographie = [
  h1Page("9. Bibliographie"),

  p(
    "Onze références, chacune effectivement mobilisée dans le corps du mémoire. Les DOI " +
    "permettent de retrouver chaque article."
  ),

  reference(
    "Cireşan, D., Meier, U., Masci, J. et Schmidhuber, J. (2012). Multi-column deep neural " +
    "network for traffic sign classification. Neural Networks, 32, 333-338. " +
    "doi:10.1016/j.neunet.2012.02.023"
  ),
  reference(
    "Eykholt, K., Evtimov, I., Fernandes, E., Li, B., Rahmati, A., Xiao, C., Prakash, A., " +
    "Kohno, T. et Song, D. (2018). Robust physical-world attacks on deep learning visual " +
    "classification. Proceedings of the IEEE/CVF Conference on Computer Vision and Pattern " +
    "Recognition (CVPR), 1625-1634."
  ),
  reference(
    "Hinton, G., Vinyals, O. et Dean, J. (2015). Distilling the knowledge in a neural network. " +
    "NIPS Deep Learning and Representation Learning Workshop. arXiv:1503.02531"
  ),
  reference(
    "Howard, A. G., Zhu, M., Chen, B., Kalenichenko, D., Wang, W., Weyand, T., Andreetto, M. " +
    "et Adam, H. (2017). MobileNets: efficient convolutional neural networks for mobile vision " +
    "applications. arXiv:1704.04861"
  ),
  reference(
    "Jacob, B., Kligys, S., Chen, B., Zhu, M., Tang, M., Howard, A., Adam, H. et " +
    "Kalenichenko, D. (2018). Quantization and training of neural networks for efficient " +
    "integer-arithmetic-only inference. Proceedings of the IEEE/CVF Conference on Computer " +
    "Vision and Pattern Recognition (CVPR), 2704-2713."
  ),
  reference(
    "Sandler, M., Howard, A., Zhu, M., Zhmoginov, A. et Chen, L.-C. (2018). MobileNetV2: " +
    "inverted residuals and linear bottlenecks. Proceedings of the IEEE/CVF Conference on " +
    "Computer Vision and Pattern Recognition (CVPR), 4510-4520."
  ),
  reference(
    "Selvaraju, R. R., Cogswell, M., Das, A., Vedantam, R., Parikh, D. et Batra, D. (2017). " +
    "Grad-CAM: visual explanations from deep networks via gradient-based localization. " +
    "Proceedings of the IEEE International Conference on Computer Vision (ICCV), 618-626."
  ),
  reference(
    "Sermanet, P. et LeCun, Y. (2011). Traffic sign recognition with multi-scale convolutional " +
    "networks. Proceedings of the International Joint Conference on Neural Networks (IJCNN), " +
    "2809-2813. doi:10.1109/IJCNN.2011.6033589"
  ),
  reference(
    "Stallkamp, J., Schlipsing, M., Salmen, J. et Igel, C. (2012). Man vs. computer: " +
    "benchmarking machine learning algorithms for traffic sign recognition. Neural Networks, " +
    "32, 323-332. doi:10.1016/j.neunet.2012.02.016"
  ),
  reference(
    "Youssouf, N. (2022). Traffic sign classification using CNN and detection using " +
    "Faster-RCNN and YOLOv4. Heliyon, 8(12), e11792. doi:10.1016/j.heliyon.2022.e11792"
  ),
  reference(
    "Zhang, G., Li, Z., Huang, D., Luo, W., Lu, Z. et Hu, Y. (2024). A traffic sign recognition " +
    "system based on lightweight network learning. Journal of Intelligent & Robotic Systems, " +
    "110, 139. doi:10.1007/s10846-024-02173-5"
  ),

  sautDePage(),

  h1("Annexes"),

  h2("Annexe A — Aperçu des 43 classes"),
  figure("apercu_classes.png", 470, 577),
  legende("Figure A.1 — Un exemple de chacune des 43 classes du jeu GTSRB."),

  h2("Annexe B — Exemples de prédictions"),
  figure("predictions_exemples.png", 540, 334),
  legende("Figure B.1 — Quinze prédictions sur le jeu de test."),

  h2("Annexe C — Fichiers de résultats"),
  p(
    "Toutes les valeurs chiffrées de ce mémoire sont régénérées à chaque exécution des " +
    "notebooks et déposées dans le dossier reports/ du dépôt. Le générateur du mémoire lit " +
    "plusieurs d'entre eux directement, de sorte que le document ne puisse pas afficher des " +
    "chiffres périmés :"
  ),
  puce("synthese_resultats.csv — tableau récapitulatif général"),
  puce("comparaison_versions.csv — Keras, TFLite float32, TFLite quantifié"),
  puce("benchmark.csv — banc d'essai unifié, toutes variantes et tous modèles"),
  puce("environnement_mesure.csv — matériel et versions ayant servi aux mesures"),
  puce("performance_par_classe.csv — précision, rappel et F1 pour les 43 classes"),
  puce("confusions.csv — l'ensemble des confusions, triées par fréquence"),
  puce("seuils_abstention.csv — couverture et exactitude selon le seuil"),
  puce("gradcam_mesures.csv et gradcam_contexte.csv — attention centrale et son repère"),

  sautDePage(),

  h2("Annexe D — Cartes Grad-CAM"),
  ...annexeGradcam(),

  sautDePage(),

  h2("Annexe E — Tableaux et figures de détail"),
  ...annexeTableaux(),
];

// ===========================================================================
// ASSEMBLAGE
// ===========================================================================

const corps = [
  ...pageDeGarde,
  ...construireSommaire(),
  ...introduction,
  ...etatDeLArt,
  ...donnees,
  ...methodologie,
  ...resultats,
  ...discussion,
  ...outil,
  ...conclusion,
  ...bibliographie,
];

const document = new Document({
  creator: "M1 IA DATA — ISM",
  title: "Reconnaissance de panneaux de signalisation sous contrainte temps réel",
  description: "Mini-mémoire de projet — Deep Learning",
  styles: {
    default: {
      document: {
        run: { font: "Times New Roman", size: 24 },
        paragraph: { spacing: { line: 320 } },
      },
      heading1: {
        run: { font: "Times New Roman", size: 32, bold: true, color: "000000" },
        paragraph: { spacing: { before: 360, after: 200 } },
      },
      heading2: {
        run: { font: "Times New Roman", size: 26, bold: true, color: "000000" },
        paragraph: { spacing: { before: 260, after: 140 } },
      },
      heading3: {
        run: { font: "Times New Roman", size: 24, bold: true, italics: true, color: "000000" },
        paragraph: { spacing: { before: 200, after: 120 } },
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
                indent: { left: convertInchesToTwip(0.35), hanging: convertInchesToTwip(0.2) },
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
            top: convertInchesToTwip(1),
            bottom: convertInchesToTwip(1),
            left: convertInchesToTwip(1.18),
            right: convertInchesToTwip(1),
          },
        },
      },
      footers: {
        default: new Footer({
          children: [
            new Paragraph({
              alignment: AlignmentType.CENTER,
              children: [new TextRun({ children: [PageNumber.CURRENT], size: 20 })],
            }),
          ],
        }),
      },
      children: corps,
    },
  ],
});

Packer.toBuffer(document).then((buffer) => {
  fs.writeFileSync(path.join(DOSSIER_SORTIE, "Memoire_DL_GTSRB.docx"), buffer);

  // La liste des titres, dans l'ordre du document, sert à calculer_sommaire.py :
  // sans elle, ce script devrait analyser du JavaScript pour savoir quels
  // titres chercher dans le PDF.
  fs.writeFileSync(
    path.join(__dirname, "titres.json"),
    JSON.stringify(titres.filter((t) => t.niveau <= 2), null, 2)
  );

  const manque = fs.existsSync(path.join(__dirname, "pages_sommaire.json")) ? "" :
    "  (sommaire non paginé — lancer calculer_sommaire.py)";
  console.log("Memoire_DL_GTSRB.docx écrit." + manque);
});
