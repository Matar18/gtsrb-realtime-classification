import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { Prediction } from '../models/prediction.model';
import { PredictionService } from './prediction.service';

/** Réponse type du backend, reproduite à l'identique. */
const PREDICTION: Prediction = {
  id: '3f2b-0001',
  classId: 12,
  label: 'Route prioritaire',
  confidence: 0.9966,
  reliable: true,
  candidates: [{ classId: 12, label: 'Route prioritaire', confidence: 0.9966 }],
  inferenceMs: 0.445,
  roundTripMs: 11.5,
  source: 'UPLOAD',
  createdAt: '2026-08-13T20:07:22Z',
};

describe('PredictionService', () => {
  let service: PredictionService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(PredictionService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('envoie le fichier dans un champ nommé « file »', () => {
    const fichier = new File(['x'], 'stop.png', { type: 'image/png' });
    let recu: Prediction | undefined;

    service.televerser(fichier).subscribe((p) => (recu = p));

    const requete = httpMock.expectOne('/api/v1/predictions');
    expect(requete.request.method).toBe('POST');
    expect(requete.request.body instanceof FormData).toBe(true);
    expect((requete.request.body as FormData).get('file')).toBe(fichier);

    requete.flush(PREDICTION);
    expect(recu?.label).toBe('Route prioritaire');
  });

  it("transmet l'image du flux dans un corps JSON", () => {
    service.analyserImage('data:image/jpeg;base64,AAAA').subscribe();

    const requete = httpMock.expectOne('/api/v1/predictions/frame');
    expect(requete.request.body).toEqual({ image: 'data:image/jpeg;base64,AAAA' });
    requete.flush(PREDICTION);
  });

  it("demande l'historique trié par date décroissante", () => {
    service.historique(2, 10).subscribe();

    const requete = httpMock.expectOne(
      (r) => r.url === '/api/v1/predictions' && r.params.get('page') === '2',
    );
    expect(requete.request.params.get('size')).toBe('10');
    expect(requete.request.params.get('sort')).toBe('createdAt,desc');
    requete.flush({ content: [], totalElements: 0, totalPages: 0, number: 2,
                    size: 10, first: false, last: true });
  });

  it("n'ajoute le filtre classId que s'il est fourni", () => {
    service.historique(0, 20).subscribe();
    const sansFiltre = httpMock.expectOne((r) => r.url === '/api/v1/predictions');
    expect(sansFiltre.request.params.has('classId')).toBe(false);
    sansFiltre.flush({ content: [], totalElements: 0, totalPages: 0, number: 0,
                       size: 20, first: true, last: true });

    service.historique(0, 20, 14).subscribe();
    const avecFiltre = httpMock.expectOne((r) => r.url === '/api/v1/predictions');
    expect(avecFiltre.request.params.get('classId')).toBe('14');
    avecFiltre.flush({ content: [], totalElements: 0, totalPages: 0, number: 0,
                       size: 20, first: true, last: true });
  });

  it('réutilise le message du backend plutôt que celui du navigateur', () => {
    let erreur: Error | undefined;

    service.analyserImage('nawak').subscribe({ error: (e: Error) => (erreur = e) });

    httpMock.expectOne('/api/v1/predictions/frame').flush(
      { error: { code: 'invalid_image', message: "Le contenu reçu n'est pas une image." } },
      { status: 422, statusText: 'Unprocessable Entity' },
    );

    expect(erreur?.message).toBe("Le contenu reçu n'est pas une image.");
  });

  it('signale clairement un serveur injoignable', () => {
    let erreur: Error | undefined;

    service.statistiques().subscribe({ error: (e: Error) => (erreur = e) });

    httpMock
      .expectOne('/api/v1/predictions/stats')
      .error(new ProgressEvent('error'), { status: 0, statusText: 'Unknown Error' });

    expect(erreur?.message).toContain('injoignable');
  });
});
