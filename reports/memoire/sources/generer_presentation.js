/**
 * Présentation de soutenance — 20 diapositives.
 *
 *   node generer_presentation.js
 *
 * Direction visuelle : papier crème, encre presque noire, un seul rouge — celui
 * des panneaux d'interdiction. Space Grotesk partout : 700 pour les titres,
 * 500 pour les labels, 400 pour le texte. Beaucoup de vide, tout aligné sur une
 * marge gauche constante, rien de centré sauf la couverture.
 */

const pptxgen = require("pptxgenjs");
const fs = require("fs");
const path = require("path");

const RACINE = path.resolve(__dirname, "..", "..", "..");
const FIGURES = path.join(RACINE, "reports", "figures");

// ---------------------------------------------------------------------------
// Système visuel
// ---------------------------------------------------------------------------

const PAPIER = "F7F5F0";
const ENCRE = "14161A";
const ROUGE = "C8102E";
const GRIS = "55524D";      // texte secondaire
const GRIS_CLAIR = "8A8681"; // labels
const FILET = "DDD8CE";     // séparateurs
const FANTOME = "E8E4DC";   // grands numéros
const CREME = "F7F5F0";

const POLICE = "Space Grotesk";

// Grille : marges de 0,62" à gauche et à droite sur un format 13,3" × 7,5".
const G = { x: 0.62, droite: 12.06, largeur: 12.06 - 0.62, hautTitre: 0.42 };

const pres = new pptxgen();
pres.layout = "LAYOUT_WIDE";           // 13,3 x 7,5 pouces
pres.author = "GUMEDZOE-HOSETO & NDOYE";
pres.title = "Reconnaissance de panneaux de signalisation sous contrainte temps réel";

const slides = [];

/** Crée une diapositive sur papier crème. */
function page(fonce = false) {
  const s = pres.addSlide();
  s.background = { color: fonce ? ENCRE : PAPIER };
  slides.push(s);
  return s;
}

/**
 * En-tête courant : titre à gauche, repère de section à droite, filet dessous.
 * Le filet sépare l'en-tête du contenu — il ne souligne pas le titre.
 */
function entete(s, titre, repere) {
  s.addText(titre, {
    x: G.x, y: G.hautTitre, w: 8.2, h: 0.42, margin: 0,
    fontFace: POLICE, fontSize: 21, bold: true, color: ENCRE, valign: "middle",
  });
  s.addText(repere.toUpperCase(), {
    x: 8.9, y: G.hautTitre, w: G.droite - 8.9, h: 0.42, margin: 0,
    fontFace: POLICE, fontSize: 10, color: GRIS_CLAIR, charSpacing: 1.6,
    align: "right", valign: "middle",
  });
  s.addShape(pres.ShapeType.line, {
    x: G.x, y: 0.95, w: G.largeur, h: 0,
    line: { color: FILET, width: 0.75 },
  });
}

/** Numéro de page discret, en bas à droite. */
function folio(s, n) {
  s.addText(String(n).padStart(2, "0"), {
    x: G.droite - 0.9, y: 6.82, w: 0.9, h: 0.3, margin: 0,
    fontFace: POLICE, fontSize: 10, color: "B5AFA4", align: "right",
  });
}

/** Paragraphe de corps de texte. */
function corps(s, texte, opt = {}) {
  s.addText(texte, {
    x: opt.x ?? G.x, y: opt.y, w: opt.w ?? 7.4, h: opt.h ?? 1.0, margin: 0,
    fontFace: POLICE, fontSize: opt.taille ?? 14, color: opt.couleur ?? GRIS,
    lineSpacingMultiple: 1.32, valign: "top", align: "left",
  });
}

/** Petit label en capitales espacées. */
function label(s, texte, x, y, w, couleur = GRIS_CLAIR) {
  s.addText(texte.toUpperCase(), {
    x, y, w, h: 0.24, margin: 0,
    fontFace: POLICE, fontSize: 9.5, color: couleur, charSpacing: 1.2,
    valign: "middle", fit: "shrink",
  });
}

/** Filet rouge court : la seule marque décorative du système. */
function marque(s, x, y, w = 0.62) {
  s.addShape(pres.ShapeType.rect, { x, y, w, h: 0.035, fill: { color: ROUGE } });
}

/** Chiffre proéminent avec son label au-dessus. */
function chiffre(s, valeur, texteLabel, x, y, opt = {}) {
  label(s, texteLabel, x, y, opt.w ?? 3.4, opt.couleurLabel ?? GRIS_CLAIR);
  s.addText(valeur, {
    x, y: y + 0.26, w: opt.w ?? 3.4, h: opt.h ?? 1.05, margin: 0,
    fontFace: POLICE, fontSize: opt.taille ?? 54, bold: true,
    color: opt.couleur ?? ENCRE, valign: "top",
  });
}

/** Insère une figure si elle existe, sinon un cadre d'attente explicite. */
function figure(s, nom, x, y, w, h) {
  const chemin = path.join(FIGURES, nom);

  if (fs.existsSync(chemin)) {
    s.addImage({ path: chemin, x, y, w, h, sizing: { type: "contain", w, h } });
    return true;
  }

  s.addShape(pres.ShapeType.rect, {
    x, y, w, h, fill: { color: "EFEDE7" }, line: { color: FILET, width: 0.75 },
  });
  s.addText(`figure à produire\n${nom}`, {
    x, y: y + h / 2 - 0.35, w, h: 0.7, margin: 0,
    fontFace: POLICE, fontSize: 11, color: GRIS_CLAIR, align: "center",
  });
  return false;
}

/** Tableau sobre : filets horizontaux seulement, jamais de trame de fond. */
function tableau(s, entetes, lignes, colonnes, y, opt = {}) {
  const hLigne = opt.hLigne ?? 0.46;
  let curseur = y;

  let xc = G.x;
  entetes.forEach((titre, i) => {
    s.addText(titre.toUpperCase(), {
      x: xc, y: curseur, w: colonnes[i], h: 0.28, margin: 0,
      fontFace: POLICE, fontSize: 9, color: GRIS_CLAIR, charSpacing: 1.3,
      align: opt.aligne?.[i] ?? "left", valign: "middle",
    });
    xc += colonnes[i];
  });

  curseur += 0.32;
  s.addShape(pres.ShapeType.line, {
    x: G.x, y: curseur, w: colonnes.reduce((a, b) => a + b, 0), h: 0,
    line: { color: FILET, width: 0.75 },
  });
  curseur += 0.1;

  lignes.forEach((ligne, rang) => {
    let x = G.x;
    ligne.forEach((valeur, i) => {
      const misEnAvant = opt.enAvant === rang;
      s.addText(String(valeur), {
        x, y: curseur, w: colonnes[i], h: hLigne, margin: 0,
        fontFace: POLICE,
        fontSize: opt.tailles?.[i] ?? 13.5,
        bold: misEnAvant && i === colonnes.length - 1,
        color: misEnAvant
          ? (i === colonnes.length - 1 ? ROUGE : ENCRE)
          : (i === 0 ? ENCRE : GRIS),
        align: opt.aligne?.[i] ?? "left", valign: "middle",
      });
      x += colonnes[i];
    });

    curseur += hLigne;
    if (rang < lignes.length - 1) {
      s.addShape(pres.ShapeType.line, {
        x: G.x, y: curseur, w: colonnes.reduce((a, b) => a + b, 0), h: 0,
        line: { color: "EFEDE7", width: 0.5 },
      });
    }
    curseur += 0.06;
  });

  return curseur;
}

/** Diapositive d'ouverture de partie, sur fond sombre. */
function ouverture(s, numero, titre, sous) {
  s.addText(`Partie ${numero}`.toUpperCase(), {
    x: G.x, y: 2.66, w: 6, h: 0.3, margin: 0,
    fontFace: POLICE, fontSize: 10.5, color: "6E6A64", charSpacing: 2.4,
  });
  s.addText(titre, {
    x: G.x, y: 3.02, w: 8.2, h: 1.5, margin: 0,
    fontFace: POLICE, fontSize: 40, bold: true, color: CREME,
    lineSpacingMultiple: 1.06, valign: "top",
  });
  marque(s, G.x, 4.62, 0.62);
  if (sous) {
    s.addText(sous, {
      x: G.x, y: 4.85, w: 7.2, h: 0.5, margin: 0,
      fontFace: POLICE, fontSize: 13, color: "9A958E",
    });
  }
  s.addText(numero, {
    x: G.droite - 3.0, y: 2.3, w: 3.0, h: 2.6, margin: 0,
    fontFace: POLICE, fontSize: 128, bold: true, color: "22252A", align: "right",
  });
}

// ===========================================================================
// 01 — Couverture
// ===========================================================================
{
  const s = page();
  s.addText("Institut Supérieur de Management  ·  M1 IA & Data Science".toUpperCase(), {
    x: G.x, y: 0.66, w: 9.5, h: 0.3, margin: 0,
    fontFace: POLICE, fontSize: 10, color: GRIS_CLAIR, charSpacing: 1.8,
  });

  s.addText("Reconnaissance de panneaux\nsous contrainte temps réel", {
    x: G.x, y: 1.92, w: 9.4, h: 2.0, margin: 0,
    fontFace: POLICE, fontSize: 42, bold: true, color: ENCRE,
    lineSpacingMultiple: 1.08, valign: "top",
  });

  marque(s, G.x, 4.06, 0.72);

  s.addText("Quel prix paie-t-on en exactitude pour gagner en vitesse ?", {
    x: G.x, y: 4.32, w: 7.6, h: 0.42, margin: 0,
    fontFace: POLICE, fontSize: 15, color: GRIS,
  });

  s.addText("Elolo Nelsam Kudzo GUMEDZOE-HOSETO  ·  Matar NDOYE", {
    x: G.x, y: 5.86, w: 8.4, h: 0.3, margin: 0,
    fontFace: POLICE, fontSize: 13, bold: true, color: ENCRE,
  });
  s.addText("Encadré par Monsieur Ahmeth Bachir DIOUF  —  année 2025-2026", {
    x: G.x, y: 6.16, w: 8.4, h: 0.3, margin: 0,
    fontFace: POLICE, fontSize: 12, color: GRIS_CLAIR,
  });

  s.addText("01", {
    x: G.droite - 2.4, y: 5.32, w: 2.4, h: 1.2, margin: 0,
    fontFace: POLICE, fontSize: 62, bold: true, color: FANTOME, align: "right",
  });

  s.addNotes(
    "Bonjour. Nous présentons un travail de reconnaissance de panneaux de " +
    "signalisation, mais abordé sous un angle particulier : celui de la contrainte " +
    "d'exécution. La question n'est pas d'atteindre la meilleure exactitude possible, " +
    "mais de savoir ce que coûte la vitesse."
  );
}

// ===========================================================================
// 02 — Le problème
// ===========================================================================
{
  const s = page();
  entete(s, "Le problème n'est pas de savoir lire un panneau", "Contexte");

  corps(s,
    "Depuis 2011, les réseaux de neurones dépassent l'humain sur cette tâche : plus de 99 % " +
    "contre 98,8 %. La faisabilité ne se pose plus.",
    { y: 1.42, w: 6.9, h: 0.9, taille: 15 });

  corps(s,
    "Mais ces performances viennent d'architectures de plusieurs dizaines de millions de " +
    "paramètres, tournant sur cartes graphiques. Un calculateur embarqué n'a ni cette " +
    "puissance, ni cette mémoire — et il a une échéance.",
    { y: 2.46, w: 6.9, h: 1.3 });

  s.addShape(pres.ShapeType.rect, { x: G.x, y: 4.12, w: 0.035, h: 1.28, fill: { color: ROUGE } });
  s.addText(
    "À 90 km/h, une voiture parcourt 25 mètres par seconde.\n" +
    "Une réponse exacte mais tardive est une réponse inutile.",
    { x: G.x + 0.24, y: 4.12, w: 6.4, h: 1.28, margin: 0,
      fontFace: POLICE, fontSize: 15, bold: true, color: ENCRE, lineSpacingMultiple: 1.4 });

  chiffre(s, "99 %", "État de l'art", 8.0, 1.5, { w: 3.9, taille: 44, couleur: "B5AFA4" });
  s.addText("des dizaines de millions de paramètres", {
    x: 8.0, y: 2.62, w: 3.9, h: 0.4, margin: 0,
    fontFace: POLICE, fontSize: 11.5, color: GRIS_CLAIR });

  chiffre(s, "< 1 Mo", "Budget embarqué", 8.0, 3.42, { w: 3.9, taille: 44, couleur: ROUGE });
  s.addText("et quelques millisecondes par image", {
    x: 8.0, y: 4.54, w: 3.9, h: 0.4, margin: 0,
    fontFace: POLICE, fontSize: 11.5, color: GRIS_CLAIR });

  folio(s, 2);
  s.addNotes(
    "Le problème est résolu sur le papier. Ce qui ne l'est pas, c'est de faire tenir " +
    "cette performance dans un calculateur embarqué. Insister sur l'échéance : c'est la " +
    "contrainte que les publications académiques mentionnent rarement."
  );
}

// ===========================================================================
// 03 — La question de recherche
// ===========================================================================
{
  const s = page();
  entete(s, "Notre question", "Problématique");

  s.addText(
    "Quel coût en exactitude un réseau convolutif compact et quantifié fait-il " +
    "réellement payer, au regard du gain qu'il procure en latence et en mémoire ?",
    { x: G.x, y: 1.62, w: 10.4, h: 1.5, margin: 0,
      fontFace: POLICE, fontSize: 26, bold: true, color: ENCRE, lineSpacingMultiple: 1.24 });

  marque(s, G.x, 3.36, 0.62);

  label(s, "Elle se décline en quatre mesures", G.x, 3.72, 6.0);

  const items = [
    ["01", "De combien le protocole d'évaluation déplace-t-il le résultat annoncé ?"],
    ["02", "La quantification sur 8 bits dégrade-t-elle vraiment les prédictions ?"],
    ["03", "Un réseau pré-entraîné fait-il mieux qu'un réseau conçu sur mesure ?"],
    ["04", "Les erreurs restantes sont-elles aléatoires, ou structurées ?"],
  ];

  items.forEach(([n, texte], i) => {
    const y = 4.16 + i * 0.62;
    s.addText(n, { x: G.x, y, w: 0.5, h: 0.42, margin: 0,
      fontFace: POLICE, fontSize: 13, bold: true, color: ROUGE, valign: "middle" });
    s.addText(texte, { x: G.x + 0.56, y, w: 9.6, h: 0.42, margin: 0,
      fontFace: POLICE, fontSize: 14, color: GRIS, valign: "middle" });
  });

  folio(s, 3);
  s.addNotes(
    "La question tient en une phrase, et se décline en quatre mesures. Les trois " +
    "premières sont des mesures ; la quatrième est un diagnostic. Nous allons y " +
    "répondre dans cet ordre."
  );
}

// ===========================================================================
// 04 — Les données
// ===========================================================================
{
  const s = page();
  entete(s, "GTSRB — 43 classes, 51 839 images", "Données");

  corps(s,
    "Des panneaux allemands extraits de séquences vidéo filmées depuis un véhicule en " +
    "circulation. Le cadrage est fourni : nous traitons un problème de classification, " +
    "pas de détection.",
    { y: 1.4, w: 5.5, h: 1.3 });

  label(s, "Apprentissage", G.x, 2.98, 2.6);
  s.addText("31 367", { x: G.x, y: 3.2, w: 2.6, h: 0.5, margin: 0,
    fontFace: POLICE, fontSize: 26, bold: true, color: ENCRE });

  label(s, "Test officiel", G.x + 2.7, 2.98, 2.6);
  s.addText("12 630", { x: G.x + 2.7, y: 3.2, w: 2.6, h: 0.5, margin: 0,
    fontFace: POLICE, fontSize: 26, bold: true, color: ENCRE });

  label(s, "Déséquilibre entre classes", G.x, 4.0, 5.4);
  s.addText("10,7 pour 1", { x: G.x, y: 4.22, w: 5.4, h: 0.5, margin: 0,
    fontFace: POLICE, fontSize: 26, bold: true, color: ROUGE });
  s.addText(
    "2 250 images pour « Limitation à 50 km/h », 210 seulement pour « Limitation à 20 ». " +
    "Ce déséquilibre reflète la route réelle — et se paiera sur les classes rares.",
    { x: G.x, y: 4.8, w: 5.5, h: 1.1, margin: 0,
      fontFace: POLICE, fontSize: 12.5, color: GRIS, lineSpacingMultiple: 1.32 });

  label(s, "Répartition des images par classe", 6.5, 1.42, 5.56);
  figure(s, "distribution_classes.png", 6.5, 1.72, 5.56, 1.9);

  label(s, "Augmentation à l'entraînement", 6.5, 3.92, 5.56);
  figure(s, "effet_augmentation.png", 6.5, 4.22, 5.56, 0.9);
  s.addText(
    "Rotation ±10°, zoom 15 %, translations. Jamais de symétrie horizontale : un panneau " +
    "« à droite » retourné deviendrait « à gauche », c'est-à-dire une autre classe.",
    { x: 6.5, y: 5.3, w: 5.56, h: 0.9, margin: 0,
      fontFace: POLICE, fontSize: 12, color: GRIS, lineSpacingMultiple: 1.32 });

  folio(s, 4);
  s.addNotes(
    "Insister sur deux points : le cadrage est fourni, donc c'est de la classification ; " +
    "et le déséquilibre est réel, il se paiera plus tard sur le passage piéton."
  );
}

// ===========================================================================
// 05 — Ouverture partie 1
// ===========================================================================
{
  const s = page(true);
  ouverture(s, "01", "Le piège que\npersonne ne signale", "Comment on mesure change ce qu'on mesure");
  s.addNotes(
    "Première partie. Avant de parler de compression, il faut parler d'évaluation — " +
    "parce que c'est là que se joue la crédibilité de tous les chiffres qui suivent."
  );
}

// ===========================================================================
// 06 — Les séries de trente
// ===========================================================================
{
  const s = page();
  entete(s, "Chaque panneau est photographié trente fois", "Méthode");

  corps(s,
    "GTSRB n'est pas une collection d'images indépendantes. Une caméra embarquée filme " +
    "le même panneau physique pendant qu'elle s'en approche : trente clichés, même " +
    "arrière-plan, même éclairage.",
    { y: 1.42, w: 6.4, h: 1.3 });

  s.addShape(pres.ShapeType.rect, { x: G.x, y: 3.0, w: 0.035, h: 1.45, fill: { color: ROUGE } });
  s.addText(
    "Un découpage aléatoire répartit ces quasi-doublons\n" +
    "des deux côtés. Le modèle est alors noté sur des images\n" +
    "qu'il a déjà pratiquement vues.",
    { x: G.x + 0.24, y: 3.0, w: 6.4, h: 1.45, margin: 0,
      fontFace: POLICE, fontSize: 15, bold: true, color: ENCRE, lineSpacingMultiple: 1.34 });

  corps(s,
    "Nous mesurons donc le même modèle deux fois : une fois avec la méthode habituelle, " +
    "une fois sur le jeu de test officiel, composé de panneaux physiques différents.",
    { y: 4.86, w: 6.4, h: 1.0 });

  // Illustration : une série de trente, découpée au hasard
  const bx = 7.5;
  label(s, "Une série de trente clichés", bx, 1.5, 4.6);
  for (let i = 0; i < 10; i++) {
    const enTest = [2, 5, 8].includes(i);
    s.addShape(pres.ShapeType.rect, {
      x: bx + i * 0.45, y: 1.84, w: 0.36, h: 0.36,
      fill: { color: enTest ? ROUGE : "CFCABF" },
    });
  }
  s.addText("… trente clichés du même panneau", {
    x: bx, y: 2.3, w: 4.6, h: 0.3, margin: 0,
    fontFace: POLICE, fontSize: 10.5, color: GRIS_CLAIR });

  s.addText("Découpage aléatoire", {
    x: bx, y: 2.86, w: 4.6, h: 0.3, margin: 0,
    fontFace: POLICE, fontSize: 12, bold: true, color: ENCRE });
  s.addText(
    "Les cases rouges partent en test. Elles ressemblent trait pour trait aux grises " +
    "restées en apprentissage.",
    { x: bx, y: 3.14, w: 4.4, h: 0.8, margin: 0,
      fontFace: POLICE, fontSize: 11.5, color: GRIS, lineSpacingMultiple: 1.3 });

  s.addShape(pres.ShapeType.line, { x: bx, y: 4.14, w: 4.4, h: 0, line: { color: FILET, width: 0.75 } });

  s.addText("Jeu de test officiel", {
    x: bx, y: 4.34, w: 4.6, h: 0.3, margin: 0,
    fontFace: POLICE, fontSize: 12, bold: true, color: ENCRE });
  s.addText(
    "12 630 images issues d'autres trajets, sur d'autres panneaux physiques. Aucune " +
    "série commune.",
    { x: bx, y: 4.62, w: 4.4, h: 0.8, margin: 0,
      fontFace: POLICE, fontSize: 11.5, color: GRIS, lineSpacingMultiple: 1.3 });

  folio(s, 6);
  s.addNotes(
    "C'est le point le plus important de la présentation. Prendre le temps. Les cases " +
    "rouges sont celles qui partent en test : elles sont quasi identiques aux grises."
  );
}

// ===========================================================================
// 07 — Le réseau
// ===========================================================================
{
  const s = page();
  entete(s, "Un réseau volontairement petit", "Architecture");

  corps(s,
    "Trois blocs de convolution et de sous-échantillonnage, puis deux couches denses. " +
    "Rien d'exotique : la contrainte porte sur la taille, pas sur l'ingéniosité.",
    { y: 1.42, w: 6.2, h: 1.0 });

  const couches = [
    ["Entrée", "32 × 32 × 3", ""],
    ["Conv 32 + MaxPool", "15 × 15 × 32", "896"],
    ["Conv 64 + MaxPool", "6 × 6 × 64", "18 496"],
    ["Conv 128 + MaxPool", "2 × 2 × 128", "73 856"],
    ["Flatten + Dense 256", "256", "131 328"],
    ["Dropout 0,5 + Dense 43", "43", "11 051"],
  ];

  tableau(s, ["Couche", "Sortie", "Paramètres"], couches, [4.3, 2.0, 1.6], 2.66,
    { aligne: ["left", "right", "right"], tailles: [12.5, 12, 12], hLigne: 0.38 });

  chiffre(s, "235 627", "Paramètres au total", 8.8, 1.5, { w: 3.3, taille: 34 });
  s.addText("soit 2,74 Mo au format Keras", {
    x: 8.8, y: 2.32, w: 3.3, h: 0.3, margin: 0,
    fontFace: POLICE, fontSize: 11.5, color: GRIS_CLAIR });

  s.addShape(pres.ShapeType.line, { x: 8.8, y: 2.86, w: 3.26, h: 0, line: { color: FILET, width: 0.75 } });

  s.addText("56 % des paramètres sont dans la seule couche Dense 256.", {
    x: 8.8, y: 3.06, w: 3.26, h: 0.7, margin: 0,
    fontFace: POLICE, fontSize: 12.5, bold: true, color: ENCRE, lineSpacingMultiple: 1.3 });
  s.addText(
    "C'est là qu'il faudrait revenir pour réduire encore le modèle — en remplaçant " +
    "l'aplatissement par un moyennage global.",
    { x: 8.8, y: 3.86, w: 3.26, h: 1.1, margin: 0,
      fontFace: POLICE, fontSize: 11.5, color: GRIS, lineSpacingMultiple: 1.32 });

  s.addText("Adam · lr 1e-3 · lots de 64 · arrêt anticipé · 10,8 min sur CPU", {
    x: G.x, y: 6.3, w: 9.0, h: 0.3, margin: 0,
    fontFace: POLICE, fontSize: 11, color: GRIS_CLAIR });

  folio(s, 7);
  s.addNotes(
    "Ne pas s'attarder sur l'architecture, elle est classique. Le point à retenir est " +
    "la concentration des paramètres dans la couche dense — c'est le levier d'optimisation."
  );
}

// ===========================================================================
// 08 — Ouverture partie 2
// ===========================================================================
{
  const s = page(true);
  ouverture(s, "02", "Ce que les chiffres\ndisent vraiment", "Quatre mesures, quatre surprises");
  s.addNotes("Deuxième partie : les résultats. Quatre mesures, et aucune ne va dans le sens attendu.");
}

// ===========================================================================
// 09 — Le chiffre qui change tout
// ===========================================================================
{
  const s = page();
  entete(s, "Le même modèle, deux protocoles", "Résultats");

  chiffre(s, "99,58 %", "Découpage aléatoire", G.x, 1.7,
    { w: 4.2, taille: 58, couleur: "B5AFA4" });
  s.addText("7 842 images mises de côté au hasard", {
    x: G.x, y: 3.06, w: 4.2, h: 0.4, margin: 0,
    fontFace: POLICE, fontSize: 11.5, color: GRIS_CLAIR });

  s.addText("→", { x: 4.9, y: 2.2, w: 0.8, h: 0.7, margin: 0,
    fontFace: POLICE, fontSize: 30, color: ROUGE, align: "center", valign: "middle" });

  chiffre(s, "96,92 %", "Test officiel GTSRB", 6.0, 1.7,
    { w: 4.6, taille: 58, couleur: ENCRE, couleurLabel: ROUGE });
  s.addText("12 630 images, d'autres panneaux physiques", {
    x: 6.0, y: 3.06, w: 4.6, h: 0.4, margin: 0,
    fontFace: POLICE, fontSize: 11.5, color: GRIS_CLAIR });

  s.addShape(pres.ShapeType.line, { x: G.x, y: 3.86, w: G.largeur, h: 0, line: { color: FILET, width: 0.75 } });

  s.addText("2,66 points d'écart", {
    x: G.x, y: 4.14, w: 5.0, h: 0.5, margin: 0,
    fontFace: POLICE, fontSize: 24, bold: true, color: ROUGE });

  corps(s,
    "Les deux chiffres sont exacts, mais ils ne mesurent pas la même chose. Le premier " +
    "répond à « le modèle sait-il reclasser des photos qu'il a déjà vues ? ». Le second à " +
    "« sait-il reconnaître un panneau nouveau ? ».",
    { y: 4.8, w: 6.2, h: 1.3 });

  s.addShape(pres.ShapeType.rect, { x: 7.2, y: 4.14, w: 0.035, h: 1.8, fill: { color: ROUGE } });
  s.addText(
    "Rapporté au jeu de test, l'écart représente 336 panneaux mal reconnus qu'un " +
    "ingénieur n'aurait pas vus venir.\n\n" +
    "C'est aussi ce qui explique la plupart des scores de 97 à 99 % publiés en ligne " +
    "sur ce jeu de données.",
    { x: 7.44, y: 4.14, w: 4.6, h: 1.8, margin: 0,
      fontFace: POLICE, fontSize: 12.5, color: ENCRE, lineSpacingMultiple: 1.34 });

  folio(s, 9);
  s.addNotes(
    "Le résultat le plus important. Ne pas dire « notre modèle fait 99 % » — dire " +
    "explicitement que seul le second chiffre a un sens pour un système embarqué."
  );
}

// ===========================================================================
// 10 — La compression
// ===========================================================================
{
  const s = page();
  entete(s, "Compresser ne coûte rien", "Résultats");

  tableau(s,
    ["Version du modèle", "Taille", "Exactitude", "Inférence", "Images/s"],
    [
      ["Keras", "2,74 Mo", "96,92 %", "52,74 ms", "19"],
      ["TFLite float32", "0,90 Mo", "96,92 %", "0,145 ms", "3 509"],
      ["TFLite quantification dynamique", "0,24 Mo", "96,95 %", "0,057 ms", "5 587"],
      ["TFLite entier complet (int8)", "0,24 Mo", "96,95 %", "0,196 ms", "2 500"],
    ],
    [4.7, 1.5, 1.9, 1.9, 1.44], 1.4,
    { aligne: ["left", "right", "right", "right", "right"], enAvant: 2, hLigne: 0.46 });

  s.addText("− 91 %", { x: G.x, y: 3.86, w: 2.6, h: 0.6, margin: 0,
    fontFace: POLICE, fontSize: 30, bold: true, color: ROUGE });
  label(s, "de taille de fichier", G.x, 4.46, 2.6);

  s.addText("+ 0,03 pt", { x: 3.5, y: 3.86, w: 3.0, h: 0.6, margin: 0,
    fontFace: POLICE, fontSize: 30, bold: true, color: ENCRE });
  label(s, "d'exactitude — soit 4 images", 3.5, 4.46, 3.4);

  s.addShape(pres.ShapeType.line, { x: G.x, y: 5.06, w: G.largeur, h: 0, line: { color: FILET, width: 0.75 } });

  s.addText("Deux chiffres à ne pas énoncer sans les expliquer", {
    x: G.x, y: 5.28, w: 7.0, h: 0.34, margin: 0,
    fontFace: POLICE, fontSize: 14, bold: true, color: ENCRE });

  corps(s,
    "Le rapport brut Keras / TFLite dépasse 900, ce qui n'a aucun sens physique : c'est " +
    "surtout la suppression du surcoût Python de Keras, pas un modèle plus efficace. La " +
    "quantification dynamique apporte ensuite un facteur 2,5, et celui-là est un vrai gain " +
    "de calcul.",
    { y: 5.64, w: 7.4, h: 1.1, taille: 12.5 });

  s.addShape(pres.ShapeType.rect, { x: 8.4, y: 5.28, w: 0.035, h: 1.4, fill: { color: ROUGE } });
  s.addText(
    "L'entier complet est plus lent que la quantification dynamique. Un x86 a des unités " +
    "flottantes très optimisées et des noyaux entiers négligés. Sur ARM, le classement " +
    "s'inverse.",
    { x: 8.64, y: 5.28, w: 3.42, h: 1.4, margin: 0,
      fontFace: POLICE, fontSize: 12, color: ENCRE, lineSpacingMultiple: 1.32 });

  folio(s, 10);
  s.addNotes(
    "Deux questions probables. « Pourquoi 900 fois plus rapide ? » — ce chiffre n'a pas de " +
    "sens, on l'a décomposé : l'essentiel vient du changement de format, 2,5 seulement de la " +
    "quantification. « Pourquoi l'int8 est-il plus lent ? » — c'est le matériel : nos mesures " +
    "sont faites sur un processeur de portable, pas sur la cible embarquée pour laquelle " +
    "Jacob et al. ont conçu ce schéma. Dire qu'on mesure qu'il est inutile ICI, pas qu'il est " +
    "inutile."
  );
}

// ===========================================================================
// 11 — Le transfert
// ===========================================================================
{
  const s = page();
  entete(s, "L'apprentissage par transfert a perdu", "Comparaison");

  tableau(s,
    ["Modèle", "Entrée", "Paramètres", "Exactitude"],
    [
      ["CNN conçu sur mesure", "32 × 32", "235 627", "96,92 %"],
      ["MobileNetV2 après réglage fin", "96 × 96", "2 313 067", "79,41 %"],
      ["MobileNetV2 gelé", "96 × 96", "2 313 067", "72,48 %"],
    ],
    [4.9, 1.8, 2.4, 2.34], 1.4,
    { aligne: ["left", "right", "right", "right"], enAvant: 0, hLigne: 0.5 });

  figure(s, "comparaison_trois_modeles.png", 7.1, 3.5, 4.96, 2.7);

  s.addText("17,5 points", { x: G.x, y: 3.5, w: 4.0, h: 0.6, margin: 0,
    fontFace: POLICE, fontSize: 32, bold: true, color: ROUGE });
  label(s, "d'avance pour le petit réseau", G.x, 4.12, 4.6);

  corps(s,
    "ImageNet est fait de photographies d'animaux et d'objets, dont ce qui les distingue " +
    "est la texture. Un panneau est l'inverse : une forme géométrique et des couleurs " +
    "imposées par la réglementation.",
    { y: 4.56, w: 6.0, h: 1.2, taille: 13 });

  s.addText(
    "Et il ne supporte pas la compression : en quantification entière, MobileNetV2 perd " +
    "18 points quand notre réseau n'en perd aucun.",
    { x: G.x, y: 5.86, w: 6.0, h: 0.8, margin: 0,
      fontFace: POLICE, fontSize: 12.5, bold: true, color: ENCRE, lineSpacingMultiple: 1.32 });

  folio(s, 11);
  s.addNotes(
    "Résultat contre-intuitif : le transfert n'est pas automatiquement gagnant. Il l'est " +
    "quand les domaines se ressemblent. Ici ils ne se ressemblent pas.\n\n" +
    "Le second écart est le plus intéressant à défendre : MobileNetV2 est bâti sur des " +
    "goulots linéaires, des couches délibérément étroites sans redondance. Elles n'ont " +
    "aucune marge de précision à céder. Une architecture optimisée pour être légère n'est " +
    "donc pas nécessairement compressible — elle a déjà dépensé sa redondance."
  );
}

// ===========================================================================
// 12 — Où le réseau se trompe
// ===========================================================================
{
  const s = page();
  entete(s, "Les erreurs ne sont pas aléatoires", "Analyse");

  corps(s,
    "389 erreurs sur 12 630 images. Les douze confusions les plus fréquentes en " +
    "concentrent 47 %, et elles opposent presque toujours des panneaux visuellement " +
    "voisins.",
    { y: 1.4, w: 6.2, h: 1.1 });

  tableau(s,
    ["Panneau réel", "Confondu avec", "Cas"],
    [
      ["Limitation à 60", "Limitation à 80", "23"],
      ["Passage pour piétons", "Priorité à l'intersection", "23"],
      ["Limitation à 80", "Limitation à 50", "20"],
      ["Risque de neige", "Virage dangereux à droite", "18"],
      ["Chaussée déformée", "Travaux", "14"],
    ],
    [2.9, 3.0, 0.8], 2.72,
    { aligne: ["left", "left", "right"], tailles: [12.5, 12.5, 12.5], hLigne: 0.4 });

  figure(s, "matrice_confusion.png", 7.4, 1.4, 4.66, 4.1);

  s.addShape(pres.ShapeType.rect, { x: G.x, y: 5.56, w: 0.035, h: 1.04, fill: { color: ROUGE } });
  s.addText(
    "Grad-CAM le confirme, et pas comme attendu : l'erreur la plus assurée est aussi la plus " +
    "centrée. Le réseau visait le bon endroit — à 32 × 32, l'information n'y était plus. Le " +
    "levier n'est pas son attention, c'est la résolution.",
    { x: G.x + 0.24, y: 5.56, w: 6.4, h: 1.04, margin: 0,
      fontFace: POLICE, fontSize: 13, bold: true, color: ENCRE, lineSpacingMultiple: 1.3 });

  folio(s, 12);
  s.addNotes(
    "Le fait que les erreurs soient structurées est une bonne nouvelle : cela veut dire " +
    "qu'on sait quoi corriger. Une erreur aléatoire ne se corrige pas.\n\n" +
    "Sur Grad-CAM, si on creuse : les prédictions correctes concentrent 36 % de l'attention " +
    "au centre, les erreurs 49 %, une carte plate donnerait 25 %. Les deux sont au-dessus du " +
    "hasard — le réseau regarde le panneau, pas le fond. Mais l'écart va à l'inverse de " +
    "l'intuition. Ne pas surinterpréter : dix images, et une carte de 4 × 4 pixels. C'est une " +
    "indication, pas un résultat, et le mémoire le dit."
  );
}

// ===========================================================================
// 13 — Le cas passage piéton
// ===========================================================================
{
  const s = page();
  entete(s, "Un cas que nous ne cachons pas", "Analyse");

  chiffre(s, "50 %", "Rappel — Passage pour piétons", G.x, 1.6,
    { w: 5.0, taille: 62, couleur: ROUGE });
  s.addText("Sur soixante panneaux de ce type, le modèle en manque trente.", {
    x: G.x, y: 3.02, w: 5.4, h: 0.4, margin: 0,
    fontFace: POLICE, fontSize: 13, color: ENCRE });

  s.addShape(pres.ShapeType.line, { x: G.x, y: 3.62, w: 5.4, h: 0, line: { color: FILET, width: 0.75 } });

  label(s, "Deux causes qui se cumulent", G.x, 3.84, 5.4);
  s.addText(
    "C'est la classe la plus rare du jeu — 210 images d'apprentissage.\n\n" +
    "Son pictogramme est fin et sombre, détruit par le passage en 32 × 32. Elle se " +
    "confond avec « Priorité à l'intersection », un autre triangle à tracé fin.",
    { x: G.x, y: 4.16, w: 5.4, h: 1.7, margin: 0,
      fontFace: POLICE, fontSize: 13, color: GRIS, lineSpacingMultiple: 1.34 });

  s.addShape(pres.ShapeType.rect, { x: 6.6, y: 1.6, w: 0.035, h: 2.0, fill: { color: ROUGE } });
  s.addText(
    "C'est la classe dont l'enjeu de sécurité est le plus élevé du jeu de données.\n\n" +
    "Pour un déploiement réel, ce point serait bloquant.",
    { x: 6.84, y: 1.6, w: 5.22, h: 2.0, margin: 0,
      fontFace: POLICE, fontSize: 15, bold: true, color: ENCRE, lineSpacingMultiple: 1.36 });

  label(s, "La correction connue", 6.84, 3.9, 5.2);
  s.addText(
    "Pondérer la fonction de perte en faveur des classes rares, ou sur-échantillonner. " +
    "Nous ne l'avons pas fait faute de temps, mais ce serait la première chose à ajouter.",
    { x: 6.84, y: 4.22, w: 5.22, h: 1.3, margin: 0,
      fontFace: POLICE, fontSize: 13, color: GRIS, lineSpacingMultiple: 1.34 });

  folio(s, 13);
  s.addNotes(
    "Présenter ce point nous-mêmes plutôt que de se le faire dire. Montrer qu'on l'a " +
    "identifié, qu'on en comprend les deux causes, et qu'on sait comment le corriger."
  );
}

// ===========================================================================
// 14 — Ouverture partie 3
// ===========================================================================
{
  const s = page(true);
  ouverture(s, "03", "L'outil", "Trois services, et un chiffre qui déplace le problème");
  s.addNotes("Troisième partie : l'application. Et une mesure qui change la conclusion.");
}

// ===========================================================================
// 15 — Architecture
// ===========================================================================
{
  const s = page();
  entete(s, "Trois services, une responsabilité chacun", "Architecture");

  const blocs = [
    ["Angular 22", "Interface", "Téléversement, webcam,\nhistorique, statistiques", "4200"],
    ["Spring Boot 4.1", "Backend", "Orchestre, historise,\nagrège — via OpenFeign", "8080"],
    ["FastAPI", "Inférence", "Sert le modèle quantifié,\nsans état", "8000"],
  ];

  blocs.forEach(([techno, role, desc, port], i) => {
    const x = G.x + i * 3.9;
    label(s, role, x, 1.46, 3.5, ROUGE);
    s.addText(techno, { x, y: 1.74, w: 3.5, h: 0.4, margin: 0,
      fontFace: POLICE, fontSize: 19, bold: true, color: ENCRE });
    s.addText(desc, { x, y: 2.2, w: 3.4, h: 0.9, margin: 0,
      fontFace: POLICE, fontSize: 12.5, color: GRIS, lineSpacingMultiple: 1.3 });
    s.addText(`:${port}`, { x, y: 3.06, w: 3.4, h: 0.3, margin: 0,
      fontFace: POLICE, fontSize: 11, color: GRIS_CLAIR });

    if (i < 2) {
      s.addText("→", { x: x + 3.42, y: 1.72, w: 0.45, h: 0.4, margin: 0,
        fontFace: POLICE, fontSize: 18, color: ROUGE, align: "center" });
    }
  });

  s.addShape(pres.ShapeType.line, { x: G.x, y: 3.66, w: G.largeur, h: 0, line: { color: FILET, width: 0.75 } });

  s.addText("Pourquoi pas un seul service ?", {
    x: G.x, y: 3.94, w: 5.6, h: 0.34, margin: 0,
    fontFace: POLICE, fontSize: 15, bold: true, color: ENCRE });
  corps(s,
    "Parce que le modèle évolue à son propre rythme. On le réentraîne, on change sa " +
    "résolution, on le recompresse — derrière un contrat HTTP stable, ni le backend ni " +
    "le front n'ont à changer.\n\n" +
    "Le service d'inférence est sans état : on peut en lancer plusieurs copies si le " +
    "trafic augmente.",
    { y: 4.3, w: 5.6, h: 2.0, taille: 13 });

  label(s, "Décisions à défendre", 6.9, 3.94, 5.2);
  const decisions = [
    "Le modèle est chargé une fois au démarrage, pas par requête.",
    "Les analyses webcam ne sont pas enregistrées : trop de volume.",
    "Le service démarre même sans modèle — pour pouvoir diagnostiquer.",
    "Sous le seuil de confiance, l'outil affiche « Incertain », pas une classe.",
  ];
  decisions.forEach((texte, i) => {
    const y = 4.3 + i * 0.52;
    s.addShape(pres.ShapeType.rect, { x: 6.9, y: y + 0.15, w: 0.07, h: 0.07, fill: { color: ROUGE } });
    s.addText(texte, { x: 7.14, y, w: 4.92, h: 0.46, margin: 0,
      fontFace: POLICE, fontSize: 12, color: GRIS, valign: "top", lineSpacingMultiple: 1.25 });
  });

  folio(s, 15);
  s.addNotes(
    "La question « pourquoi trois services » viendra. La réponse principale : le modèle " +
    "évolue derrière un contrat stable. Les deux autres raisons sont secondaires."
  );
}

// ===========================================================================
// 16 — La démonstration
// ===========================================================================
{
  const s = page();
  entete(s, "La démonstration", "Outil");

  corps(s,
    "Le panneau se présente dans le cadre central. L'outil affiche en continu la classe, " +
    "la confiance, la latence décomposée et la cadence réellement mesurée.",
    { y: 1.4, w: 5.4, h: 1.0 });

  label(s, "Le cadre central", G.x, 2.62, 5.4);
  s.addText(
    "Le modèle classe un panneau déjà cadré ; il ne sait pas le localiser dans une scène. " +
    "C'est une limite assumée du projet, pas un raccourci d'implémentation.",
    { x: G.x, y: 2.94, w: 5.4, h: 1.1, margin: 0,
      fontFace: POLICE, fontSize: 13, color: GRIS, lineSpacingMultiple: 1.32 });

  label(s, "Deux cadences distinctes", G.x, 4.22, 5.4);
  s.addText(
    "La latence mesure ce que coûte le modèle. Les images par seconde mesurent le rythme " +
    "de la boucle. La seconde est toujours bien plus basse : c'est la caméra qui impose " +
    "son rythme, pas le réseau.",
    { x: G.x, y: 4.54, w: 5.4, h: 1.3, margin: 0,
      fontFace: POLICE, fontSize: 13, color: GRIS, lineSpacingMultiple: 1.32 });

  figure(s, "demo_webcam_01.png", 6.6, 1.4, 5.46, 3.5);

  s.addShape(pres.ShapeType.rect, { x: 6.6, y: 5.16, w: 0.035, h: 1.2, fill: { color: ROUGE } });
  s.addText(
    "Sous le seuil, le cadre passe au rouge et l'outil affiche « Incertain ». Mieux vaut " +
    "ne rien annoncer qu'annoncer une limitation erronée.",
    { x: 6.84, y: 5.16, w: 5.22, h: 1.2, margin: 0,
      fontFace: POLICE, fontSize: 13, bold: true, color: ENCRE, lineSpacingMultiple: 1.34 });

  folio(s, 16);
  s.addNotes(
    "Lancer la démonstration ici. Si le réseau pose problème, basculer sur la version " +
    "OpenCV en ligne de commande, qui ne dépend d'aucun serveur."
  );
}

// ===========================================================================
// 17 — Le chiffre inattendu
// ===========================================================================
{
  const s = page();
  entete(s, "Le résultat que nous n'attendions pas", "Outil");

  // Deux colonnes qui ne se touchent pas : le corps s'arrête à 9,0", la note
  // latérale commence à 9,3". Le tableau largeur 8,5" tient donc entièrement
  // dans la colonne de gauche — sans quoi sa colonne « Durée » passait sous la
  // note et les deux textes se chevauchaient.
  const COL = { corps: 8.4, noteX: 9.3, noteW: 2.76 };

  s.addText("L'inférence représente moins de 3 %\ndu temps de réponse total.", {
    x: G.x, y: 1.68, w: COL.corps, h: 1.5, margin: 0,
    fontFace: POLICE, fontSize: 28, bold: true, color: ENCRE, lineSpacingMultiple: 1.2 });

  marque(s, G.x, 3.34, 0.62);

  tableau(s,
    ["Étape mesurée", "Durée"],
    [
      ["Inférence pure, modèle quantifié", "0,30 ms"],
      ["Appel complet au service d'inférence", "3 à 6 ms"],
      ["Aller-retour depuis le backend", "11 à 43 ms"],
    ],
    [6.1, 2.3], 3.7,
    { aligne: ["left", "right"], enAvant: 0, hLigne: 0.46 });

  s.addShape(pres.ShapeType.rect, { x: G.x, y: 5.62, w: 0.035, h: 1.1, fill: { color: ROUGE } });
  s.addText(
    "Le transport et le décodage d'image coûtent dix fois l'inférence. Optimiser " +
    "davantage le modèle serait invisible pour l'utilisateur : le goulot d'étranglement " +
    "s'est déplacé.",
    { x: G.x + 0.24, y: 5.62, w: 8.16, h: 1.1, margin: 0,
      fontFace: POLICE, fontSize: 13.5, bold: true, color: ENCRE, lineSpacingMultiple: 1.32 });

  s.addText(
    "Cela ne dévalorise pas le travail de compression : c'est lui qui rend le déploiement " +
    "possible sur une cible à mémoire limitée. Mais cela replace la question de départ " +
    "dans une perspective plus juste.",
    { x: COL.noteX, y: 1.68, w: COL.noteW, h: 3.0, margin: 0,
      fontFace: POLICE, fontSize: 12, color: GRIS, lineSpacingMultiple: 1.34, valign: "top" });

  folio(s, 17);
  s.addNotes(
    "Mettre ce résultat en avant plutôt que le cacher. Il montre qu'on a mesuré la chaîne " +
    "complète, pas seulement la partie qui nous intéressait."
  );
}

// ===========================================================================
// 18 — Ce que le projet établit
// ===========================================================================
{
  const s = page();
  entete(s, "Ce que le projet établit", "Conclusion");

  const conclusions = [
    ["01", "La façon d'évaluer déplace le résultat de 2,66 points",
      "Un découpage aléatoire sur un jeu structuré en séries mesure la mémorisation, pas la généralisation."],
    ["02", "La compression ne coûte rien",
      "− 91 % de taille, latence divisée par deux et demie, exactitude inchangée. L'arbitrage supposé n'existe pas."],
    ["03", "Le transfert n'est pas automatiquement gagnant",
      "17,5 points en faveur du réseau sur mesure. ImageNet apprend des textures ; un panneau est une forme."],
    ["04", "Les erreurs sont structurées, donc corrigibles",
      "Elles viennent de la résolution 32 × 32, pas de l'architecture. Le levier est identifié."],
  ];

  conclusions.forEach(([n, titre, texte], i) => {
    const y = 1.44 + i * 1.32;
    s.addText(n, { x: G.x, y, w: 0.6, h: 0.4, margin: 0,
      fontFace: POLICE, fontSize: 14, bold: true, color: ROUGE, valign: "top" });
    s.addText(titre, { x: G.x + 0.66, y, w: 10.8, h: 0.4, margin: 0,
      fontFace: POLICE, fontSize: 16, bold: true, color: ENCRE, valign: "top" });
    s.addText(texte, { x: G.x + 0.66, y: y + 0.42, w: 10.5, h: 0.6, margin: 0,
      fontFace: POLICE, fontSize: 12.5, color: GRIS, lineSpacingMultiple: 1.28 });
    if (i < conclusions.length - 1) {
      s.addShape(pres.ShapeType.line, { x: G.x, y: y + 1.12, w: G.largeur, h: 0,
        line: { color: "EFEDE7", width: 0.5 } });
    }
  });

  folio(s, 18);
  s.addNotes("Les quatre réponses aux quatre questions de la slide 3. Ne pas les lire — les commenter.");
}

// ===========================================================================
// 19 — Limites et perspectives
// ===========================================================================
{
  const s = page();
  entete(s, "Ce que nous n'avons pas fait", "Limites");

  label(s, "Limites assumées", G.x, 1.42, 5.4);
  const limites = [
    "Le système classe un panneau cadré, il ne le détecte pas dans une scène.",
    "Les panneaux sont allemands ; rien ne garantit la transposition au Sénégal.",
    "Les conditions dégradées — pluie, nuit, brouillard — sont sous-représentées.",
    "Aucune évaluation de robustesse face aux perturbations physiques.",
  ];
  limites.forEach((texte, i) => {
    const y = 1.78 + i * 0.68;
    s.addShape(pres.ShapeType.rect, { x: G.x, y: y + 0.16, w: 0.07, h: 0.07, fill: { color: ROUGE } });
    s.addText(texte, { x: G.x + 0.24, y, w: 5.2, h: 0.62, margin: 0,
      fontFace: POLICE, fontSize: 13, color: GRIS, valign: "top", lineSpacingMultiple: 1.28 });
  });

  label(s, "Perspectives", 6.6, 1.42, 5.4);
  const suites = [
    "Distiller un ensemble de réseaux vers le nôtre : rien ne changerait à l'inférence.",
    "Un second classifieur en cascade, appelé seulement sur les familles ambiguës.",
    "Pondérer la perte en faveur des classes rares — le cas du passage piéton.",
    "Porter sur ARM, où la quantification entière devrait retrouver son avantage.",
  ];
  suites.forEach((texte, i) => {
    const y = 1.78 + i * 0.68;
    s.addShape(pres.ShapeType.rect, { x: 6.6, y: y + 0.16, w: 0.07, h: 0.07, fill: { color: ROUGE } });
    s.addText(texte, { x: 6.84, y, w: 5.22, h: 0.62, margin: 0,
      fontFace: POLICE, fontSize: 13, color: GRIS, valign: "top", lineSpacingMultiple: 1.28 });
  });

  s.addShape(pres.ShapeType.line, { x: G.x, y: 4.86, w: G.largeur, h: 0, line: { color: FILET, width: 0.75 } });

  s.addText(
    "Le sujet demande un détecteur temps réel, mais impose GTSRB — un jeu de données qui " +
    "ne contient que des panneaux déjà recadrés, et ne permet donc pas d'entraîner un " +
    "détecteur. Nous avons traité la classification et documenté la distinction.",
    { x: G.x, y: 5.16, w: 11.2, h: 1.2, margin: 0,
      fontFace: POLICE, fontSize: 13.5, color: ENCRE, lineSpacingMultiple: 1.34 });

  folio(s, 19);
  s.addNotes(
    "Aborder franchement la contradiction du sujet. C'est mieux que d'attendre que le " +
    "jury la relève."
  );
}

// ===========================================================================
// 20 — Merci
// ===========================================================================
{
  const s = page(true);

  s.addText("Merci", {
    x: G.x, y: 2.72, w: 7.0, h: 1.1, margin: 0,
    fontFace: POLICE, fontSize: 52, bold: true, color: CREME });

  marque(s, G.x, 3.98, 0.72);

  s.addText("Vos questions", {
    x: G.x, y: 4.24, w: 7.0, h: 0.5, margin: 0,
    fontFace: POLICE, fontSize: 17, color: "9A958E" });

  s.addText("Elolo Nelsam Kudzo GUMEDZOE-HOSETO  ·  Matar NDOYE", {
    x: G.x, y: 5.9, w: 8.4, h: 0.3, margin: 0,
    fontFace: POLICE, fontSize: 12.5, color: "9A958E" });
  s.addText("Encadré par Monsieur Ahmeth Bachir DIOUF", {
    x: G.x, y: 6.2, w: 8.4, h: 0.3, margin: 0,
    fontFace: POLICE, fontSize: 12.5, color: "6E6A64" });

  s.addText("96,92 %", {
    x: G.droite - 4.4, y: 2.9, w: 4.4, h: 1.0, margin: 0,
    fontFace: POLICE, fontSize: 44, bold: true, color: "22252A", align: "right" });
  s.addText("sur le jeu de test officiel", {
    x: G.droite - 4.4, y: 3.94, w: 4.4, h: 0.3, margin: 0,
    fontFace: POLICE, fontSize: 11.5, color: "3A3D42", align: "right" });

  s.addNotes(
    "Questions probables : les 99 % de l'état de l'art, le passage piéton à 50 %, " +
    "classification contre détection, et pourquoi trois services. Les réponses sont dans " +
    "le guide de synthèse."
  );
}

// ===========================================================================

const sortie = path.join(__dirname, "..", "Presentation_soutenance.pptx");
pres.writeFile({ fileName: sortie }).then(() => {
  console.log(`${slides.length} diapositives écrites dans ${path.basename(sortie)}`);
});
