import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { LOCALE_ID } from '@angular/core';
import { registerLocaleData } from '@angular/common';
import localeFr from '@angular/common/locales/fr';

import { Statistiques } from './statistiques';

// La locale est fournie par app.config.ts en production ; le banc d'essai ne
// la charge pas. Sans elle, les pipes rendraient « 33.3 % » au lieu de
// « 33,3 % » — et le test passerait à côté d'une régression d'affichage.
registerLocaleData(localeFr, 'fr');

describe('Statistiques', () => {
  let fixture: ComponentFixture<Statistiques>;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Statistiques],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: LOCALE_ID, useValue: 'fr' },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Statistiques);
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => httpMock.verify());

  it('rend les agrégats du backend', () => {
    httpMock.expectOne('/api/v1/predictions/stats').flush({
      total: 3, last24h: 3, unreliableCount: 1, unreliableRate: 0.3333,
      averageConfidence: 0.9964, averageInferenceMs: 0.342, averageRoundTripMs: 22.1,
      byClass: [{ classId: 12, label: 'Route prioritaire', count: 2, averageConfidence: 1 }],
    });
    fixture.detectChanges();

    const texte = fixture.nativeElement.textContent;
    expect(texte).toContain('Route prioritaire');
    expect(texte).toContain('33,3');
  });

  it('supporte une base vide sans planter sur les moyennes nulles', () => {
    httpMock.expectOne('/api/v1/predictions/stats').flush({
      total: 0, last24h: 0, unreliableCount: 0, unreliableRate: 0,
      averageConfidence: null, averageInferenceMs: null, averageRoundTripMs: null,
      byClass: [],
    });
    fixture.detectChanges();

    const texte = fixture.nativeElement.textContent;
    expect(texte).toContain('—');
    expect(texte).toContain('Aucune donnée');
  });
});
