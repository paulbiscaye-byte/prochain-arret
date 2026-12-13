import { Navigate, useParams } from 'react-router';
import { useSettings } from '../state/settings';
import { PageHeader } from '../ui/PageHeader';
import { gameInfo } from './gameInfo';
import './SettingsScreen.css';

/**
 * Écran d'attente de /jeu/:id : le bouton « Jouer » mène ici tant que l'écran de partie
 * n'existe pas (T3.3, qui le remplace).
 */
export function GamePending() {
  const { gameId = '' } = useParams();
  const settings = useSettings();
  const info = gameInfo(gameId);
  if (!info) return <Navigate to="/" replace />;
  const mode = settings.games[info.id].mode === 'saisie' ? 'Saisie' : 'Choix';
  return (
    <main className="page">
      <PageHeader title={info.name} back="/" backLabel="Accueil" />
      <p className="page__text">
        L’écran de partie arrive avec la prochaine mise à jour. Tes réglages sont prêts&nbsp;:
        réponses en {mode}.
      </p>
    </main>
  );
}
