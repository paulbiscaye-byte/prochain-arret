import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { appStore } from './state/store';
import { applyTheme } from './ui/applyTheme';
import './styles/fonts.css';
import './styles/tokens.css';
import './styles/base.css';

const container = document.getElementById('root');
if (!container) throw new Error('Élément #root introuvable dans index.html');

// Le thème mémorisé est posé avant le premier affichage, pour éviter un éclair du mode Jour.
applyTheme(appStore.getState().settings.theme);

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
