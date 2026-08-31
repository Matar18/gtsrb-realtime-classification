import type { ClasseePanneau, ErreurApi, Page, Prediction, Statistiques } from './types';

const base = '/api/v1';

/**
 * Traduit une réponse HTTP en erreur en un message affichable — logique
 * identique à `traduireErreur` côté Angular :
 *  1. Si le corps est au format { error: { code, message } }, afficher le message.
 *  2. Sinon, si la requête n'a pas pu joindre le serveur, afficher un message dédié.
 *  3. Sinon, afficher « Erreur {status} — {statusText} ».
 */
async function traduireErreur(response: Response): Promise<Error> {
  let corps: unknown = null;
  try {
    corps = await response.json();
  } catch {
    corps = null;
  }

  const erreurApi = corps as ErreurApi | null;
  if (erreurApi?.error?.message) {
    return new Error(erreurApi.error.message);
  }

  return new Error(`Erreur ${response.status} — ${response.statusText}`);
}

async function traiter<T>(response: Response): Promise<T> {
  if (!response.ok) {
    throw await traduireErreur(response);
  }
  return (await response.json()) as T;
}

function erreurReseau(): Error {
  return new Error('Le serveur est injoignable. Vérifiez que le backend est démarré.');
}

async function appeler<T>(input: RequestInfo, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(input, init);
  } catch {
    throw erreurReseau();
  }
  return traiter<T>(response);
}

/** Téléverser une image (page Scanner/Upload). */
export function televerser(fichier: File): Promise<Prediction> {
  const donnees = new FormData();
  donnees.append('file', fichier);
  return appeler<Prediction>(`${base}/predictions`, { method: 'POST', body: donnees });
}

/** Analyser une frame webcam (page Live/Webcam). Non historisée côté serveur. */
export function analyserFrame(imageBase64: string): Promise<Prediction> {
  return appeler<Prediction>(`${base}/predictions/frame`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ image: imageBase64 }),
  });
}

/** Historique paginé (page Historique). */
export function historique(page: number, taille = 20, classId?: number): Promise<Page<Prediction>> {
  const params = new URLSearchParams({
    page: String(page),
    size: String(taille),
    sort: 'createdAt,desc',
  });
  if (classId !== undefined) {
    params.set('classId', String(classId));
  }
  return appeler<Page<Prediction>>(`${base}/predictions?${params.toString()}`);
}

/** Statistiques globales (page Statistiques/Insights). */
export function statistiques(): Promise<Statistiques> {
  return appeler<Statistiques>(`${base}/predictions/stats`);
}

/** Classes GTSRB disponibles (non consommé actuellement par l'UI). */
export function classes(): Promise<ClasseePanneau[]> {
  return appeler<ClasseePanneau[]>(`${base}/classes`);
}
