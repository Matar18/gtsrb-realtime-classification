/**
 * Contrats de l'API du backend Spring Boot.
 *
 * Ces interfaces reproduisent exactement les DTO exposés par
 * `sn.ism.gtsrb.web.dto`. Les champs JSON sont déjà en camelCase : aucune
 * transformation n'est nécessaire à la réception.
 */

export interface ScoreClasse {
  classId: number;
  label: string;
  confidence: number;
}

export interface Prediction {
  id: string;
  classId: number;
  label: string;
  confidence: number;
  /** Faux si la confiance est sous le seuil : ne pas afficher comme une certitude. */
  reliable: boolean;
  candidates: ScoreClasse[];
  /** Temps d'inférence pur, mesuré par le service FastAPI. */
  inferenceMs: number;
  /** Temps aller-retour vu par le backend, transport compris. */
  roundTripMs: number;
  source: 'UPLOAD' | 'WEBCAM';
  createdAt: string;
}

export interface ClasseePanneau {
  classId: number;
  label: string;
}

export interface StatistiquesClasse {
  classId: number;
  label: string;
  count: number;
  averageConfidence: number;
}

export interface Statistiques {
  total: number;
  last24h: number;
  unreliableCount: number;
  unreliableRate: number;
  averageConfidence: number | null;
  averageInferenceMs: number | null;
  averageRoundTripMs: number | null;
  byClass: StatistiquesClasse[];
}

/** Réponse paginée de Spring Data. */
export interface Page<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
  first: boolean;
  last: boolean;
}

/** Format unique des erreurs, identique côté FastAPI et Spring Boot. */
export interface ErreurApi {
  error: {
    code: string;
    message: string;
    timestamp?: string;
    details?: Record<string, string> | null;
  };
}
