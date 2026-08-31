import { useCallback, useRef, useState } from 'react';
import { televerser } from '../api/predictionService';
import type { Prediction } from '../api/types';
import CartePrediction from '../components/CartePrediction';
import { useTitreDocument } from '../useTitreDocument';
import { IconUpload } from '../icons';
import './Upload.css';

export default function Upload() {
  useTitreDocument('Reconnaître un panneau');

  const [survol, setSurvol] = useState(false);
  const [apercu, setApercu] = useState<string | null>(null);
  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [resultat, setResultat] = useState<Prediction | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const traiterFichier = useCallback((fichier: File | undefined) => {
    if (!fichier) return;

    if (!fichier.type.startsWith('image/')) {
      setErreur("Ce fichier n'est pas une image.");
      return;
    }

    setErreur(null);
    setResultat(null);
    setChargement(true);

    const lecteur = new FileReader();
    lecteur.onload = () => setApercu(lecteur.result as string);
    lecteur.readAsDataURL(fichier);

    televerser(fichier)
      .then((prediction) => setResultat(prediction))
      .catch((err: Error) => setErreur(err.message))
      .finally(() => setChargement(false));
  }, []);

  return (
    <div className="page-upload">
      <section className="intro">
        <h2>
          Chaque panneau.
          <br />
          Reconnu en un instant.
        </h2>
        <p>
          Notre modèle analyse votre image, l'identifie parmi 43 catégories et mesure sa
          fiabilité — avec une précision pensée pour la route.
        </p>
      </section>

      <div
        className={`depot${survol ? ' survol' : ''}`}
        role="button"
        tabIndex={0}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === 'Enter') inputRef.current?.click();
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setSurvol(true);
        }}
        onDragLeave={() => setSurvol(false)}
        onDrop={(e) => {
          e.preventDefault();
          setSurvol(false);
          traiterFichier(e.dataTransfer.files[0]);
        }}
      >
        <input
          ref={inputRef}
          type="file"
          hidden
          accept="image/png,image/jpeg,image/webp,image/bmp"
          onChange={(e) => traiterFichier(e.target.files?.[0])}
        />
        {apercu ? (
          <img src={apercu} alt="Aperçu du panneau téléversé" />
        ) : (
          <>
            <span className="icone-depot">
              <IconUpload />
            </span>
            <p className="consigne">Déposez votre panneau ici</p>
            <p className="formats">
              ou <strong>parcourez vos fichiers</strong> · PNG, JPEG, WEBP · MAX 5 MO
            </p>
          </>
        )}
      </div>

      {erreur && <p className="erreur">{erreur}</p>}
      {chargement && <p className="etat">Analyse en cours…</p>}
      {resultat && <CartePrediction resultat={resultat} />}
    </div>
  );
}
