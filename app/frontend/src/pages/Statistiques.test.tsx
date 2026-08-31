import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as service from '../api/predictionService';
import Statistiques from './Statistiques';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Statistiques', () => {
  it('affiche les 6 indicateurs et la répartition par classe', async () => {
    vi.spyOn(service, 'statistiques').mockResolvedValue({
      total: 3,
      last24h: 3,
      unreliableCount: 1,
      unreliableRate: 0.333,
      averageConfidence: 0.83,
      averageInferenceMs: 0.3,
      averageRoundTripMs: 4,
      byClass: [{ classId: 14, label: 'Stop', count: 2, averageConfidence: 0.97 }],
    });

    render(<Statistiques />);

    expect(await screen.findByText('Répartition par panneau')).toBeInTheDocument();
    expect(screen.getAllByText('3')).toHaveLength(2); // Reconnaissances + Dernières 24h
    expect(screen.getByText('Stop')).toBeInTheDocument();
  });

  it("affiche l'état vide quand byClass est vide", async () => {
    vi.spyOn(service, 'statistiques').mockResolvedValue({
      total: 0, last24h: 0, unreliableCount: 0, unreliableRate: 0,
      averageConfidence: null, averageInferenceMs: null, averageRoundTripMs: null, byClass: [],
    });

    render(<Statistiques />);

    expect(await screen.findByText('Aucune donnée à agréger pour le moment.')).toBeInTheDocument();
  });

  it(
    "reproduit fidèlement le comportement d'origine : une moyenne exactement à 0 s'affiche comme « — »",
    async () => {
      vi.spyOn(service, 'statistiques').mockResolvedValue({
        total: 5, last24h: 0, unreliableCount: 0, unreliableRate: 0,
        averageConfidence: 0, averageInferenceMs: 1.2, averageRoundTripMs: 8,
        byClass: [],
      });

      render(<Statistiques />);
      await screen.findByText('5');

      const tirets = screen.getAllByText('—');
      expect(tirets.length).toBeGreaterThan(0);
    },
  );
});
