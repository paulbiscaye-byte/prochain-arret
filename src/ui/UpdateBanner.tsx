import { useEffect } from 'react';
import { announce } from './announce';
import './UpdateBanner.css';

interface UpdateBannerProps {
  onReload: () => void;
  onLater: () => void;
}

/**
 * Bandeau du bas « Nouvelle version disponible » (docs/architecture.md, Hors ligne et mises à
 * jour). Il n'est jamais montré pendant une partie : c'est `UpdatePrompt` qui en décide.
 */
export function UpdateBanner({ onReload, onLater }: UpdateBannerProps) {
  useEffect(() => {
    // Une région créée déjà remplie n'est presque jamais lue (docs/design.md, Accessibilité).
    announce('Nouvelle version disponible.');
    // Place sous le contenu, pour que le bandeau ne cache pas le bas de la page.
    const root = document.documentElement;
    root.classList.add('has-update-banner');
    return () => root.classList.remove('has-update-banner');
  }, []);
  return (
    <div className="update-banner">
      <p className="update-banner__text">Nouvelle version disponible</p>
      <button type="button" className="update-banner__reload" onClick={onReload}>
        Recharger
      </button>
      <button
        type="button"
        className="update-banner__later"
        aria-label="Plus tard"
        onClick={onLater}
      >
        <span aria-hidden="true">✕</span>
      </button>
    </div>
  );
}
