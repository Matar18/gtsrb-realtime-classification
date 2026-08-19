import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Upload } from './upload';

describe('Upload', () => {
  let fixture: ComponentFixture<Upload>;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Upload],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(Upload);
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => httpMock.verify());

  // jsdom n'implémente pas DragEvent : on fabrique un Event auquel on greffe
  // un dataTransfer, ce qui suffit au gestionnaire du composant.
  function deposer(fichier: File): void {
    const evenement = new Event('drop') as Event & { dataTransfer: unknown };
    evenement.dataTransfer = { files: [fichier] };
    fixture.nativeElement.querySelector('.depot').dispatchEvent(evenement);
    fixture.detectChanges();
  }

  it('refuse un fichier qui n\'est pas une image, sans appeler le serveur', () => {
    deposer(new File(['%PDF'], 'doc.pdf', { type: 'application/pdf' }));

    expect(fixture.nativeElement.textContent).toContain("n'est pas une image");
    httpMock.expectNone('/api/v1/predictions');
  });

  it('affiche le résultat renvoyé par le backend', () => {
    deposer(new File(['x'], 'stop.png', { type: 'image/png' }));

    httpMock.expectOne('/api/v1/predictions').flush({
      id: 'a', classId: 14, label: 'Stop', confidence: 0.98, reliable: true,
      candidates: [{ classId: 14, label: 'Stop', confidence: 0.98 }],
      inferenceMs: 0.3, roundTripMs: 12, source: 'UPLOAD',
      createdAt: '2026-08-13T20:07:22Z',
    });
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Stop');
  });

  it("montre le message d'erreur du backend", () => {
    deposer(new File(['x'], 'flou.png', { type: 'image/png' }));

    httpMock.expectOne('/api/v1/predictions').flush(
      { error: { code: 'invalid_image', message: 'Image illisible.' } },
      { status: 422, statusText: 'Unprocessable Entity' },
    );
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Image illisible.');
  });
});
