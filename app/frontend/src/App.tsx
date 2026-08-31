import { NavLink, Outlet } from 'react-router-dom';
import './App.css';
import { IconHistorique, IconInsights, IconLive, IconLogo, IconScanner } from './icons';

function lienActif({ isActive }: { isActive: boolean }): string {
  return isActive ? 'actif' : '';
}

export default function App() {
  return (
    <>
      <header className="entete">
        <NavLink to="/reconnaitre" className="marque" aria-label="Accueil RoadSense AI">
          <span className="monogramme">
            <IconLogo />
          </span>
          <span>
            <strong>RoadSense</strong>
            <small>VISION INTELLIGENCE</small>
          </span>
        </NavLink>
        <nav aria-label="Navigation principale">
          <NavLink to="/reconnaitre" className={lienActif}>
            <IconScanner />
            <span>Scanner</span>
          </NavLink>
          <NavLink to="/webcam" className={lienActif}>
            <IconLive />
            <span>Live</span>
          </NavLink>
          <NavLink to="/historique" className={lienActif}>
            <IconHistorique />
            <span>Historique</span>
          </NavLink>
          <NavLink to="/statistiques" className={lienActif}>
            <IconInsights />
            <span>Insights</span>
          </NavLink>
        </nav>
        <div className="statut">
          <i />
          <span>Système opérationnel</span>
        </div>
      </header>

      <main>
        <Outlet />
      </main>

      <footer className="pied">
        <div>
          <strong>RoadSense AI</strong>
          <span>La route, comprise autrement.</span>
        </div>
        <p>Projet M1 IA &amp; Data Science · ISM Dakar · 2026</p>
      </footer>
    </>
  );
}
