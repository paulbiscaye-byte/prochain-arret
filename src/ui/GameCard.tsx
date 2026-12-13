import type { ReactNode } from 'react';
import { NBSP } from '../domain/questions/wording';
import './GameCard.css';

interface GameCardProps {
  /** Petit dessin de 30 px aux couleurs des lignes. */
  icon: ReactNode;
  name: string;
  description: string;
  /** Étiquette de niveau : « Débutant », « Moyen »… */
  level: string;
  onClick: () => void;
}

/** Tuile d'un jeu sur l'accueil. */
export function GameCard({ icon, name, description, level, onClick }: GameCardProps) {
  return (
    <button type="button" className="game-card" onClick={onClick}>
      <span className="game-card__icon" aria-hidden="true">
        {icon}
      </span>
      <span className="game-card__text">
        <span className="game-card__name">
          {name}
          <span className="visually-hidden">.</span>
        </span>
        <span className="game-card__description">
          {description}
          <span className="visually-hidden">. Niveau{NBSP}:</span>
        </span>
      </span>
      <span className="game-card__level">{level}</span>
    </button>
  );
}
