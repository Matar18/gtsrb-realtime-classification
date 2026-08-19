import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Prediction } from '../core/models/prediction.model';
import { CartePrediction } from './carte-prediction';

function prediction(surcharge: Partial<Prediction> = {}): Prediction {
  return {
    id: 'a',
    classId: 14,
    label: 'Stop',
    confidence: 0.98,
    reliable: true,
    candidates: [
      { classId: 14, label: 'Stop', confidence: 0.98 },
      { classId: 17, label: 'Sens interdit', confidence: 0.01 },
    ],
    inferenceMs: 0.3,
    roundTripMs: 12,
    source: 'UPLOAD',
    createdAt: '2026-08-13T20:07:22Z',
    ...surcharge,
  };
}

describe('CartePrediction', () => {
  let fixture: ComponentFixture<CartePrediction>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [CartePrediction] }).compileComponents();
    fixture = TestBed.createComponent(CartePrediction);
  });

  function rendre(p: Prediction): HTMLElement {
    fixture.componentRef.setInput('prediction', p);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('affiche la classe et la confiance quand la prédiction est fiable', () => {
    const dom = rendre(prediction());

    expect(dom.textContent).toContain('Stop');
    expect(dom.textContent).toContain('Reconnu');
    expect(dom.querySelector('.carte')?.classList.contains('incertain')).toBe(false);
  });

  it("avertit et n'affiche pas de certitude sous le seuil", () => {
    const dom = rendre(prediction({ reliable: false, confidence: 0.42 }));

    expect(dom.textContent).toContain('Incertain');
    expect(dom.textContent).toContain('Confiance insuffisante');
    expect(dom.querySelector('.carte')?.classList.contains('incertain')).toBe(true);
  });

  it('liste les hypothèses concurrentes sans répéter la première', () => {
    const dom = rendre(prediction());
    const autres = dom.querySelectorAll('.candidats li');

    expect(autres.length).toBe(1);
    expect(autres[0].textContent).toContain('Sens interdit');
  });

  it('rend la latence mesurée', () => {
    const dom = rendre(prediction({ inferenceMs: 0.45 }));

    expect(dom.textContent).toContain('0.45');
    expect(dom.textContent).toContain('ms');
  });
});
