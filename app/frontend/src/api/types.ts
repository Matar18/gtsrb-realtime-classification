// Contrat API — à respecter EXACTEMENT (identique à l'ancien service Angular).

export interface ScoreClasse {
  classId: number;
  label: string;
  confidence: number; // 0..1
}

export interface Prediction {
  id: string | null;
  classId: number;
  label: string;
  confidence: number; // 0..1
  reliable: boolean;
  candidates: ScoreClasse[];
  inferenceMs: number;
  roundTripMs: number;
  source: 'UPLOAD' | 'WEBCAM';
  createdAt: string; // ISO 8601
}

export interface ClasseePanneau {
  classId: number;
  label: string;
}

export interface StatistiquesClasse {
  classId: number;
  label: string;
  count: number;
  averageConfidence: number | null;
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

/** Réponse paginée. */
export interface Page<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number; // page courante, 0-indexée
  size: number;
  first: boolean;
  last: boolean;
}

/** Format d'erreur unique (FastAPI et backend). */
export interface ErreurApi {
  error: {
    code: string;
    message: string;
    timestamp?: string;
    details?: Record<string, string> | null;
  };
}
