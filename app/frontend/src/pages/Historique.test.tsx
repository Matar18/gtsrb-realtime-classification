import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as service from '../api/predictionService';
import Historique from './Historique';

afterEach(() => {
  vi.restoreAllMocks();
});

const prediction = {
  id: '1',
  classId: 14,
  label: 'Stop',
  confidence: 0.98,
  reliable: true,
  candidates: [],
  inferenceMs: 0.3,
  roundTripMs: 12,
  source: 'UPLOAD' as const,
  createdAt: '2026-08-13T20:07:22Z',
};

describe('Historique', () => {
  it("affiche l'état vide quand il n'y a aucune prédiction", async () => {
    vi.spyOn(service, 'historique').mockResolvedValue({
      content: [], totalElements: 0, totalPages: 1, number: 0, size: 20, first: true, last: true,
    });

    render(<Historique />);

    expect(await screen.findByText('Aucune reconnaissance enregistrée pour le moment.')).toBeInTheDocument();
  });

  it('affiche le tableau et désactive Précédent sur la première page', async () => {
    vi.spyOn(service, 'historique').mockResolvedValue({
      content: [prediction], totalElements: 1, totalPages: 1, number: 0, size: 20, first: true, last: true,
    });

    render(<Historique />);

    expect(await screen.findByText('Stop')).toBeInTheDocument();
    expect(screen.getByText('oui')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Précédent' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Suivant' })).toBeDisabled();
    expect(screen.getByText('Page 1 sur 1')).toBeInTheDocument();
  });

  it('charge la page suivante au clic sur Suivant', async () => {
    const spy = vi.spyOn(service, 'historique').mockResolvedValue({
      content: [prediction], totalElements: 2, totalPages: 2, number: 0, size: 20, first: true, last: false,
    });

    render(<Historique />);
    await screen.findByText('Stop');

    spy.mockResolvedValueOnce({
      content: [prediction], totalElements: 2, totalPages: 2, number: 1, size: 20, first: false, last: true,
    });
    await userEvent.click(screen.getByRole('button', { name: 'Suivant' }));

    await waitFor(() => expect(spy).toHaveBeenLastCalledWith(1));
  });
});
