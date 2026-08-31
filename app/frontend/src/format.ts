// Formats français — équivalents des pipes Angular (`number`, `percent`, `date`)
// utilisés dans le code source d'origine, à reproduire à l'identique
// (virgule décimale, espace insécable avant %).

function pad2(n: number): string {
  return n.toString().padStart(2, '0');
}

/** Équivalent du pipe `date:'dd/MM/yy HH:mm:ss'`. */
export function formatDate(iso: string): string {
  const d = new Date(iso);
  const jour = pad2(d.getDate());
  const mois = pad2(d.getMonth() + 1);
  const annee = pad2(d.getFullYear() % 100);
  const heures = pad2(d.getHours());
  const minutes = pad2(d.getMinutes());
  const secondes = pad2(d.getSeconds());
  return `${jour}/${mois}/${annee} ${heures}:${minutes}:${secondes}`;
}

/** Équivalent du pipe `percent:'1.D-D'` — `valeur` est une fraction 0..1. */
export function formatPourcentage(valeur: number, decimales = 1): string {
  return new Intl.NumberFormat('fr-FR', {
    style: 'percent',
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales,
  }).format(valeur);
}

/** Équivalent du pipe `number:'1.D-D'`. */
export function formatDecimal(valeur: number, decimalesMin: number, decimalesMax = decimalesMin): string {
  return new Intl.NumberFormat('fr-FR', {
    minimumFractionDigits: decimalesMin,
    maximumFractionDigits: decimalesMax,
  }).format(valeur);
}

/** Entier brut avec séparateur de milliers français (ex. 1 234). */
export function formatEntier(valeur: number): string {
  return new Intl.NumberFormat('fr-FR').format(Math.round(valeur));
}
