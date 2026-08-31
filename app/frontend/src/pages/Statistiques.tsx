import { useEffect, useState } from 'react';
import { statistiques } from '../api/predictionService';
import type { Statistiques as StatistiquesType } from '../api/types';
import { formatDecimal, formatEntier, formatPourcentage } from '../format';
import { useTitreDocument } from '../useTitreDocument';
import './Statistiques.css';

// Reproduit fidèlement le test `s.averageX ? ... : '—'` du code d'origine :
// une valeur strictement égale à 0 est donc, elle aussi, affichée comme `—`.
function formatMoyenne(valeur: number | null, formatter: (v: number) => string): string {
  return valeur ? formatter(valeur) : '—';
}

export default function Statistiques() {
  useTitreDocument('Statistiques');

  const [stats, setStats] = useState<StatistiquesType | null>(null);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    statistiques()
      .then((s) => setStats(s))
      .catch((err: Error) => setErreur(err.message))
      .finally(() => setChargement(false));
  }, []);

  return (
    <div className="page-statistiques">
      <section className="intro">
        <h2>Vision d'ensemble.</h2>
        <p>Les signaux clés de votre système de reconnaissance, réunis en temps réel.</p>
      </section>

      {erreur && <p className="erreur">{erreur}</p>}

      {chargement ? (
        <p className="etat">Chargement…</p>
      ) : stats ? (
        <>
          <dl className="indicateurs">
            <div>
              <dt>Reconnaissances</dt>
              <dd>{formatEntier(stats.total)}</dd>
            </div>
            <div>
              <dt>Dernières 24 h</dt>
              <dd>{formatEntier(stats.last24h)}</dd>
            </div>
            <div>
              <dt>Taux d'abstention</dt>
              <dd>{formatPourcentage(stats.unreliableRate)}</dd>
            </div>
            <div>
              <dt>Confiance moyenne</dt>
              <dd>{formatMoyenne(stats.averageConfidence, formatPourcentage)}</dd>
            </div>
            <div>
              <dt>Inférence moyenne</dt>
              <dd>{formatMoyenne(stats.averageInferenceMs, (v) => `${formatDecimal(v, 2)} ms`)}</dd>
            </div>
            <div>
              <dt>Aller-retour moyen</dt>
              <dd>{formatMoyenne(stats.averageRoundTripMs, (v) => `${formatDecimal(v, 0)} ms`)}</dd>
            </div>
          </dl>

          {stats.byClass.length > 0 ? (
            <>
              <h3>Répartition par panneau</h3>
              <ul className="repartition">
                {stats.byClass.map((classe) => {
                  const part = stats.total > 0 ? (classe.count / stats.total) * 100 : 0;
                  return (
                    <li key={classe.classId}>
                      <span>{classe.label}</span>
                      <span className="barre">
                        <span className="remplissage" style={{ width: `${part}%` }} />
                      </span>
                      <span className="valeur">{classe.count}</span>
                      <span className="petit">
                        {classe.averageConfidence !== null
                          ? `${formatDecimal(classe.averageConfidence * 100, 0)} %`
                          : '—'}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </>
          ) : (
            <p className="vide">Aucune donnée à agréger pour le moment.</p>
          )}
        </>
      ) : null}
    </div>
  );
}
