import { Routes } from '@angular/router';

/**
 * Les composants sont chargés à la demande. Le module de la webcam, en
 * particulier, n'a aucune raison d'être téléchargé par un utilisateur qui ne
 * fait que consulter les statistiques.
 */
export const routes: Routes = [
  { path: '', redirectTo: 'reconnaitre', pathMatch: 'full' },
  {
    path: 'reconnaitre',
    title: 'Reconnaître un panneau',
    loadComponent: () => import('./pages/upload/upload').then((m) => m.Upload),
  },
  {
    path: 'webcam',
    title: 'Démonstration temps réel',
    loadComponent: () => import('./pages/webcam/webcam').then((m) => m.Webcam),
  },
  {
    path: 'historique',
    title: 'Historique',
    loadComponent: () => import('./pages/historique/historique').then((m) => m.Historique),
  },
  {
    path: 'statistiques',
    title: 'Statistiques',
    loadComponent: () =>
      import('./pages/statistiques/statistiques').then((m) => m.Statistiques),
  },
  { path: '**', redirectTo: 'reconnaitre' },
];
