import type { Prediction } from '../api/types';
import { formatDecimal, formatPourcentage } from '../format';
import './CartePrediction.css';

interface Props {
  resultat: Prediction;
}

export default function CartePrediction({ resultat }: Props) {
  const { label, classId, confidence, reliable, candidates, inferenceMs, roundTripMs } = resultat;
  const autresCandidats = candidates.slice(1);

  return (
    <article className={`carte${reliable ? '' : ' incertain'}`}>
      <header>
        <span className="pastille">{reliable ? 'Reconnu' : 'Incertain'}</span>
        <h3>{label}</h3>
        <p className="classe">Classe {classId}</p>
      </header>

      <div className="jauge" aria-label={`Confiance ${formatPourcentage(confidence)}`}>
        <div className="remplissage" style={{ width: `${confidence * 100}%` }} />
      </div>
      <p className="confiance">{formatPourcentage(confidence)} de confiance</p>

      {!reliable && (
        <p className="avertissement">
          Confiance insuffisante. Le système préfère s'abstenir plutôt que d'afficher une lecture
          qui pourrait être fausse.
        </p>
      )}

      {autresCandidats.length > 0 && (
        <section className="candidats">
          <h4>Autres hypothèses</h4>
          <ul>
            {autresCandidats.map((candidat) => (
              <li key={candidat.classId}>
                <span>{candidat.label}</span>
                <span className="petit">{formatPourcentage(candidat.confidence)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <footer>
        <span>Inférence {formatDecimal(inferenceMs, 2)} ms</span>
        {roundTripMs ? <span>Aller-retour {formatDecimal(roundTripMs, 0)} ms</span> : null}
      </footer>
    </article>
  );
}
