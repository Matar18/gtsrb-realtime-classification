import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import App from './App';
import './index.css';
import Historique from './pages/Historique';
import Statistiques from './pages/Statistiques';
import Upload from './pages/Upload';
import Webcam from './pages/Webcam';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route element={<App />}>
          <Route index element={<Navigate to="/reconnaitre" replace />} />
          <Route path="reconnaitre" element={<Upload />} />
          <Route path="webcam" element={<Webcam />} />
          <Route path="historique" element={<Historique />} />
          <Route path="statistiques" element={<Statistiques />} />
          <Route path="*" element={<Navigate to="/reconnaitre" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  </StrictMode>,
);
