import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, throwError } from 'rxjs';

import {
  ClasseePanneau,
  ErreurApi,
  Page,
  Prediction,
  Statistiques,
} from '../models/prediction.model';

/**
 * Unique point d'accès au backend.
 *
 * Le front ne parle jamais directement au service d'inférence FastAPI : tout
 * passe par Spring Boot, qui historise et agrège. Centraliser les appels ici
 * évite que l'URL de l'API se retrouve éparpillée dans les composants.
 */
@Injectable({ providedIn: 'root' })
export class PredictionService {
  private readonly http = inject(HttpClient);

  /** Chemin relatif : le proxy de développement et le reverse proxy s'en chargent. */
  private readonly base = '/api/v1';

  /** Reconnaît un panneau sur une image téléversée. Le résultat est historisé. */
  televerser(fichier: File): Observable<Prediction> {
    const donnees = new FormData();
    donnees.append('file', fichier);

    return this.http
      .post<Prediction>(`${this.base}/predictions`, donnees)
      .pipe(catchError(this.traduireErreur));
  }

  /**
   * Reconnaît un panneau sur une image de flux vidéo.
   *
   * Le résultat n'est pas conservé côté serveur : un flux produit plusieurs
   * prédictions par seconde, les écrire toutes ferait de la base le goulot
   * d'étranglement.
   */
  analyserImage(imageBase64: string): Observable<Prediction> {
    return this.http
      .post<Prediction>(`${this.base}/predictions/frame`, { image: imageBase64 })
      .pipe(catchError(this.traduireErreur));
  }

  historique(page = 0, taille = 20, classId?: number): Observable<Page<Prediction>> {
    let parametres = new HttpParams()
      .set('page', page)
      .set('size', taille)
      .set('sort', 'createdAt,desc');

    if (classId !== undefined && classId !== null) {
      parametres = parametres.set('classId', classId);
    }

    return this.http
      .get<Page<Prediction>>(`${this.base}/predictions`, { params: parametres })
      .pipe(catchError(this.traduireErreur));
  }

  statistiques(): Observable<Statistiques> {
    return this.http
      .get<Statistiques>(`${this.base}/predictions/stats`)
      .pipe(catchError(this.traduireErreur));
  }

  classes(): Observable<ClasseePanneau[]> {
    return this.http
      .get<ClasseePanneau[]>(`${this.base}/classes`)
      .pipe(catchError(this.traduireErreur));
  }

  /**
   * Transforme une erreur HTTP en message lisible.
   *
   * Le backend renvoie toujours `{ error: { code, message } }`. On préfère son
   * message au message générique d'Angular, qui ne dit rien à l'utilisateur.
   */
  private traduireErreur(reponse: HttpErrorResponse) {
    const corps = reponse.error as ErreurApi | null;

    if (corps?.error?.message) {
      return throwError(() => new Error(corps.error.message));
    }

    if (reponse.status === 0) {
      return throwError(
        () => new Error('Le serveur est injoignable. Vérifiez que le backend est démarré.'),
      );
    }

    return throwError(() => new Error(`Erreur ${reponse.status} — ${reponse.statusText}`));
  }
}
