import { Link, useNavigate } from 'react-router';
import { NBSP } from '../domain/questions/wording';
import './PageHeader.css';

interface PageHeaderProps {
  title: string;
  /** Où mène la flèche de retour. */
  back: string;
  /** Nom de l'écran de retour, pour les lecteurs d'écran : « Accueil », « Réglages ». */
  backLabel: string;
}

/** En-tête d'un écran secondaire : flèche de retour et titre. */
export function PageHeader({ title, back, backLabel }: PageHeaderProps) {
  const navigate = useNavigate();
  return (
    <header className="page-header">
      <Link
        to={back}
        className="page-header__back"
        onClick={(event) => {
          // Arrivé depuis l'appli : on revient en arrière, pour que le bouton retour du
          // téléphone ne ramène pas ici. Arrivé par une adresse directe : on suit le lien.
          if ((window.history.state as { idx?: number } | null)?.idx) {
            event.preventDefault();
            void navigate(-1);
          }
        }}
        aria-label={`Retour${NBSP}: ${backLabel}`}
      >
        <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M15 5l-7 7 7 7" />
        </svg>
      </Link>
      <h1 className="page-header__title">{title}</h1>
    </header>
  );
}
