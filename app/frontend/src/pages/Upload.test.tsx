import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as service from '../api/predictionService';
import Upload from './Upload';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Upload', () => {
  it("refuse un fichier qui n'est pas une image, sans appel réseau", async () => {
    const spy = vi.spyOn(service, 'televerser');
    render(<Upload />);

    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    const fichier = new File(['x'], 'notes.txt', { type: 'text/plain' });
    fireEvent.change(input, { target: { files: [fichier] } });

    expect(await screen.findByText("Ce fichier n'est pas une image.")).toBeInTheDocument();
    expect(spy).not.toHaveBeenCalled();
  });

  it('téléverse une image valide et affiche le résultat', async () => {
    let resoudre: (p: unknown) => void = () => {};
    const promesse = new Promise((resolve) => {
      resoudre = resolve;
    });
    vi.spyOn(service, 'televerser').mockReturnValue(promesse as ReturnType<typeof service.televerser>);

    render(<Upload />);
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    const fichier = new File(['x'], 'stop.png', { type: 'image/png' });
    fireEvent.change(input, { target: { files: [fichier] } });

    expect(await screen.findByText('Analyse en cours…')).toBeInTheDocument();

    resoudre({
      id: '1',
      classId: 14,
      label: 'Stop',
      confidence: 0.98,
      reliable: true,
      candidates: [{ classId: 14, label: 'Stop', confidence: 0.98 }],
      inferenceMs: 0.3,
      roundTripMs: 10,
      source: 'UPLOAD',
      createdAt: '2026-08-13T20:07:22Z',
    });

    await waitFor(() => expect(screen.getByText('Reconnu')).toBeInTheDocument());
  });

  it("affiche le message d'erreur renvoyé par le service en cas d'échec", async () => {
    vi.spyOn(service, 'televerser').mockRejectedValue(new Error('Image illisible.'));

    render(<Upload />);
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    const fichier = new File(['x'], 'stop.png', { type: 'image/png' });
    fireEvent.change(input, { target: { files: [fichier] } });

    expect(await screen.findByText('Image illisible.')).toBeInTheDocument();
  });
});
