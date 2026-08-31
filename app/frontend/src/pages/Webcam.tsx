import { useCallback, useEffect, useRef, useState } from 'react';
import { analyserFrame } from '../api/predictionService';
import type { Prediction } from '../api/types';
import { formatDecimal } from '../format';
import { useTitreDocument } from '../useTitreDocument';
import './Webcam.css';

type Camera = 'environment' | 'user';

const TAILLE_FENETRE = 30;

function moyenne(valeurs: number[]): number {
  if (valeurs.length === 0) return 0;
  return valeurs.reduce((a, b) => a + b, 0) / valeurs.length;
}

export default function Webcam() {
  useTitreDocument('Démonstration temps réel');

  const [actif, setActif] = useState(false);
  const [camera, setCamera] = useState<Camera>('environment');
  const [erreur, setErreur] = useState<string | null>(null);
  const [seuil, setSeuil] = useState(0.7);
  const [derniere, setDerniere] = useState<Prediction | null>(null);
  const [compteur, setCompteur] = useState(0);
  const [abstentions, setAbstentions] = useState(0);
  const [fps, setFps] = useState(0);
  const [latence, setLatence] = useState(0);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const enCoursRef = useRef(false);
  const actifRef = useRef(false);
  const fenetreFpsRef = useRef<number[]>([]);
  const fenetreLatenceRef = useRef<number[]>([]);
  const dernierTraitementRef = useRef<number | null>(null);
  const seuilRef = useRef(seuil);
  seuilRef.current = seuil;

  const arreterPistes = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    streamRef.current?.getTracks().forEach((piste) => piste.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  const arreter = useCallback(() => {
    arreterPistes();
    actifRef.current = false;
    setActif(false);
    setDerniere(null);
    fenetreFpsRef.current = [];
    fenetreLatenceRef.current = [];
    dernierTraitementRef.current = null;
    setFps(0);
    setLatence(0);
    // Note : `compteur` et `abstentions` ne sont volontairement PAS remis à
    // zéro ici — comportement identique à l'original (voir README/notes).
  }, [arreterPistes]);

  const boucle = useCallback(() => {
    if (!actifRef.current) return;

    const video = videoRef.current;
    const canvas = canvasRef.current;

    if (!enCoursRef.current && video && canvas && video.videoWidth > 0) {
      const cote = Math.floor(Math.min(video.videoWidth, video.videoHeight) * 0.45);
      const sx = (video.videoWidth - cote) / 2;
      const sy = (video.videoHeight - cote) / 2;
      canvas.width = cote;
      canvas.height = cote;
      const ctx = canvas.getContext('2d');

      if (ctx) {
        ctx.drawImage(video, sx, sy, cote, cote, 0, 0, cote, cote);
        const image = canvas.toDataURL('image/jpeg', 0.8);

        enCoursRef.current = true;
        const debut = performance.now();

        analyserFrame(image)
          .then((prediction) => {
            const maintenant = performance.now();
            const lat = maintenant - debut;
            fenetreLatenceRef.current = [...fenetreLatenceRef.current, lat].slice(-TAILLE_FENETRE);
            setLatence(moyenne(fenetreLatenceRef.current));

            if (dernierTraitementRef.current !== null) {
              const delta = maintenant - dernierTraitementRef.current;
              const fpsInstant = 1000 / Math.max(delta, 1);
              fenetreFpsRef.current = [...fenetreFpsRef.current, fpsInstant].slice(-TAILLE_FENETRE);
              setFps(moyenne(fenetreFpsRef.current));
            }
            dernierTraitementRef.current = maintenant;

            setDerniere(prediction);
            setCompteur((c) => c + 1);
            if (prediction.confidence < seuilRef.current) {
              setAbstentions((a) => a + 1);
            }
          })
          .catch((err: Error) => {
            setErreur(err.message);
            arreter();
          })
          .finally(() => {
            enCoursRef.current = false;
          });
      }
    }

    rafRef.current = requestAnimationFrame(boucle);
  }, [arreter]);

  const demarrer = useCallback(async () => {
    setErreur(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: { ideal: camera } },
      });
      streamRef.current = stream;
      if (videoRef.current) videoRef.current.srcObject = stream;
      actifRef.current = true;
      setActif(true);
      rafRef.current = requestAnimationFrame(boucle);
    } catch {
      setErreur(
        "Impossible d'accéder à la caméra. Vérifiez l'autorisation du navigateur, et notez que l'accès exige une connexion sécurisée (https ou localhost).",
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [camera]);

  const changerCamera = useCallback(async () => {
    const nouvelleCamera: Camera = camera === 'environment' ? 'user' : 'environment';
    streamRef.current?.getTracks().forEach((piste) => piste.stop());
    if (videoRef.current) videoRef.current.srcObject = null;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
          facingMode: { exact: nouvelleCamera },
        },
      });
      streamRef.current = stream;
      if (videoRef.current) videoRef.current.srcObject = stream;
      setCamera(nouvelleCamera);
    } catch {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: { ideal: camera } },
        });
        streamRef.current = stream;
        if (videoRef.current) videoRef.current.srcObject = stream;
        setErreur('Cette caméra n\'est pas disponible sur cet appareil.');
      } catch {
        arreter();
        setErreur('Impossible de réactiver la caméra. Vérifiez les autorisations du navigateur.');
      }
    }
  }, [camera, arreter]);

  useEffect(() => {
    return () => arreterPistes();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const estFiable = derniere ? derniere.confidence >= seuil : false;
  const camerDestination = camera === 'environment' ? 'avant' : 'arrière';

  return (
    <div className="page-webcam">
      <section className="intro">
        <h2>
          La vision.
          <br />
          En temps réel.
        </h2>
        <p>
          Présentez un panneau dans le cadre. Le système classe en continu et affiche la latence
          et la cadence réellement mesurées.
        </p>
      </section>

      <div className="commandes">
        {!actif ? (
          <button type="button" onClick={demarrer}>
            Démarrer la caméra
          </button>
        ) : (
          <>
            <button type="button" className="secondaire" onClick={arreter}>
              Arrêter
            </button>
            <button
              type="button"
              className="changer-camera"
              onClick={changerCamera}
              aria-label={`Passer à la caméra ${camerDestination}`}
            >
              ↻ Caméra {camerDestination}
            </button>
          </>
        )}
        <label className="seuil">
          Seuil d'abstention : {Math.round(seuil * 100)} %
          <input
            type="range"
            min="0.3"
            max="0.95"
            step="0.05"
            value={seuil}
            onChange={(e) => setSeuil(Number(e.target.value))}
          />
        </label>
      </div>

      {erreur && <p className="erreur">{erreur}</p>}

      <div className={`scene${actif ? '' : ' masque'}`}>
        <video ref={videoRef} autoPlay playsInline muted />
        <div className={`cadre${estFiable ? ' fiable' : ''}`} />
        {derniere && (
          <div className="bandeau">
            <p className="libelle">{estFiable ? derniere.label : 'Incertain'}</p>
            <p className="details">
              {formatDecimal(derniere.confidence * 100, 0)} % de confiance ·{' '}
              {formatDecimal(derniere.inferenceMs, 2)} ms d'inférence · {formatDecimal(fps, 1)}{' '}
              images/s
            </p>
          </div>
        )}
      </div>
      <canvas ref={canvasRef} hidden />

      {actif && (
        <dl className="mesures">
          <div>
            <dt>Cadence</dt>
            <dd>{formatDecimal(fps, 1)} img/s</dd>
          </div>
          <div>
            <dt>Latence aller-retour</dt>
            <dd>{formatDecimal(latence, 0)} ms</dd>
          </div>
          <div>
            <dt>Images analysées</dt>
            <dd>{compteur}</dd>
          </div>
          <div>
            <dt>Abstentions</dt>
            <dd>{abstentions}</dd>
          </div>
        </dl>
      )}
    </div>
  );
}
