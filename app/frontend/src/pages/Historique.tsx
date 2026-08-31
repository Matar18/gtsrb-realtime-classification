import { useEffect, useState } from 'react';
import { historique } from '../api/predictionService';
import type { Page, Prediction } from '../api/types';
import { formatDate, formatDecimal, formatPourcentage } from '../format';
import { useTitreDocument } from '../useTitreDocument';
import './Historique.css';

export default function Historique() {
  useTitreDocument('Historique');

  const [donnees, setDonnees] = useState<Page<Prediction> | null>(null);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState<string | null>(null);

  const charger = (numero: number) => {
    setChargement(true);
    setErreur(null);
    historique(numero)
      .then((page) => setDonnees(page))
      .catch((err: Error) => setErreur(err.message))
      .finally(() => setChargement(false));
  };

  useEffect(() => {
    charger(0);
  }, []);

  return (
    <div className="page-historique">
      <section className="intro">
        <h2>Mémoire de la route.</h2>
        <p>
          Les reconnaissances effectuées par téléversement. Les analyses issues du flux vidéo n'y
          figurent pas : elles ne sont pas conservées.
        </p>
      </section>

      {erreur && <p className="erreur">{erreur}</p>}

      {chargement ? (
        <p className="etat">Chargement…</p>
      ) : donnees && donnees.content.length === 0 ? (
        <p className="vide">Aucune reconnaissance enregistrée pour le moment.</p>
      ) : donnees ? (
        <>
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Panneau</th>
                <th className="droite">Confiance</th>
                <th>Fiable</th>
                <th className="droite">Inférence</th>
                <th className="droite">Aller-retour</th>
              </tr>
            </thead>
            <tbody>
              {donnees.content.map((prediction) => (
                <tr key={prediction.id ?? `${prediction.classId}-${prediction.createdAt}`}>
                  <td className="petit">{formatDate(prediction.createdAt)}</td>
                  <td>{prediction.label}</td>
                  <td className="droite">{formatPourcentage(prediction.confidence)}</td>
                  <td>
                    <span className={`pastille${prediction.reliable ? '' : ' non'}`}>
                      {prediction.reliable ? 'oui' : 'non'}
                    </span>
                  </td>
                  <td className="droite">{formatDecimal(prediction.inferenceMs, 2)} ms</td>
                  <td className="droite">{formatDecimal(prediction.roundTripMs, 0)} ms</td>
                </tr>
              ))}
            </tbody>
          </table>

          <nav className="pagination">
            <button type="button" disabled={donnees.first} onClick={() => charger(donnees.number - 1)}>
              Précédent
            </button>
            <span>
              Page {donnees.number + 1} sur {donnees.totalPages || 1}
            </span>
            <button type="button" disabled={donnees.last} onClick={() => charger(donnees.number + 1)}>
              Suivant
            </button>
          </nav>
        </>
      ) : null}
    </div>
  );
}
