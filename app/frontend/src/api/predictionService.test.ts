import { afterEach, describe, expect, it, vi } from 'vitest';
import { classes, historique, statistiques, televerser } from './predictionService';

function reponseJson(corps: unknown, status = 200, statusText = 'OK'): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText,
    json: async () => corps,
  } as Response;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('televerser', () => {
  it('envoie un FormData avec le champ "file" et renvoie la prédiction', async () => {
    const prediction = { id: '1', classId: 14, label: 'Stop', confidence: 0.98 };
    const fetchMock = vi.fn().mockResolvedValue(reponseJson(prediction));
    vi.stubGlobal('fetch', fetchMock);

    const fichier = new File(['x'], 'stop.png', { type: 'image/png' });
    const resultat = await televerser(fichier);

    expect(resultat).toEqual(prediction);
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/v1/predictions');
    expect(options.method).toBe('POST');
    expect(options.body).toBeInstanceOf(FormData);
    expect((options.body as FormData).get('file')).toBe(fichier);
  });
});

describe('historique', () => {
  it('construit les query params attendus', async () => {
    const page = { content: [], totalElements: 0, totalPages: 1, number: 0, size: 20, first: true, last: true };
    const fetchMock = vi.fn().mockResolvedValue(reponseJson(page));
    vi.stubGlobal('fetch', fetchMock);

    await historique(2);

    const [url] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/v1/predictions?page=2&size=20&sort=createdAt%2Cdesc');
  });
});

describe('statistiques', () => {
  it('appelle le bon endpoint', async () => {
    const stats = { total: 0, last24h: 0, unreliableCount: 0, unreliableRate: 0, averageConfidence: null, averageInferenceMs: null, averageRoundTripMs: null, byClass: [] };
    const fetchMock = vi.fn().mockResolvedValue(reponseJson(stats));
    vi.stubGlobal('fetch', fetchMock);

    await statistiques();

    expect(fetchMock).toHaveBeenCalledWith('/api/v1/predictions/stats', undefined);
  });
});

describe('classes', () => {
  it("relaie l'endpoint /classes", async () => {
    const fetchMock = vi.fn().mockResolvedValue(reponseJson([{ classId: 0, label: 'Limitation à 20 km/h' }]));
    vi.stubGlobal('fetch', fetchMock);

    const resultat = await classes();

    expect(resultat).toEqual([{ classId: 0, label: 'Limitation à 20 km/h' }]);
  });
});

describe("traduction des erreurs", () => {
  it('affiche error.message quand le corps suit le format ApiError', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(reponseJson({ error: { code: 'invalid_image', message: 'Image illisible.' } }, 422, 'Unprocessable Entity'));
    vi.stubGlobal('fetch', fetchMock);

    const fichier = new File(['x'], 'x.png', { type: 'image/png' });
    await expect(televerser(fichier)).rejects.toThrow('Image illisible.');
  });

  it('affiche un message générique quand le serveur est injoignable', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'));
    vi.stubGlobal('fetch', fetchMock);

    const fichier = new File(['x'], 'x.png', { type: 'image/png' });
    await expect(televerser(fichier)).rejects.toThrow(
      'Le serveur est injoignable. Vérifiez que le backend est démarré.',
    );
  });

  it('affiche "Erreur {status} — {statusText}" en dernier recours', async () => {
    const fetchMock = vi.fn().mockResolvedValue(reponseJson(null, 500, 'Internal Server Error'));
    vi.stubGlobal('fetch', fetchMock);

    const fichier = new File(['x'], 'x.png', { type: 'image/png' });
    await expect(televerser(fichier)).rejects.toThrow('Erreur 500 — Internal Server Error');
  });
});
