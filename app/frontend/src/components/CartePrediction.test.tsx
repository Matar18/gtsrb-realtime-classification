import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { Prediction } from '../api/types';
import CartePrediction from './CartePrediction';

const base: Prediction = {
  id: '1',
  classId: 14,
  label: 'Stop',
  confidence: 0.98,
  reliable: true,
  candidates: [
    { classId: 14, label: 'Stop', confidence: 0.98 },
    { classId: 17, label: 'Sens interdit', confidence: 0.01 },
  ],
  inferenceMs: 0.33,
  roundTripMs: 12,
  source: 'UPLOAD',
  createdAt: '2026-08-13T20:07:22Z',
};

describe('CartePrediction', () => {
  it('affiche "Reconnu" et le libellé quand la prédiction est fiable', () => {
    render(<CartePrediction resultat={base} />);

    expect(screen.getByText('Reconnu')).toBeInTheDocument();
    expect(screen.getByText('Stop')).toBeInTheDocument();
    expect(screen.getByText('Classe 14')).toBeInTheDocument();
    expect(screen.getByText('98,0 % de confiance')).toBeInTheDocument();
  });

  it("affiche 'Incertain' et l'avertissement quand la prédiction n'est pas fiable", () => {
    render(<CartePrediction resultat={{ ...base, reliable: false }} />);

    expect(screen.getByText('Incertain')).toBeInTheDocument();
    expect(screen.getByText(/Confiance insuffisante/)).toBeInTheDocument();
  });

  it('liste les autres hypothèses (candidats sauf le premier)', () => {
    render(<CartePrediction resultat={base} />);

    expect(screen.getByText('Autres hypothèses')).toBeInTheDocument();
    expect(screen.getByText('Sens interdit')).toBeInTheDocument();
    expect(screen.queryAllByText('Stop')).toHaveLength(1); // pas listé deux fois
  });

  it("n'affiche pas la section candidats s'il n'y en a pas", () => {
    render(<CartePrediction resultat={{ ...base, candidates: [] }} />);

    expect(screen.queryByText('Autres hypothèses')).not.toBeInTheDocument();
  });

  it("n'affiche l'aller-retour que s'il est non nul", () => {
    const { rerender } = render(<CartePrediction resultat={base} />);
    expect(screen.getByText(/Aller-retour 12 ms/)).toBeInTheDocument();

    rerender(<CartePrediction resultat={{ ...base, roundTripMs: 0 }} />);
    expect(screen.queryByText(/Aller-retour/)).not.toBeInTheDocument();
  });
});
