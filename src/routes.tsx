import { createBrowserRouter } from 'react-router';
import { AboutScreen } from './screens/AboutScreen';
import { GamePending } from './screens/GamePending';
import { Home } from './screens/Home';
import { SettingsScreen } from './screens/SettingsScreen';

export const router = createBrowserRouter([
  { path: '/', element: <Home /> },
  { path: '/reglages', element: <SettingsScreen /> },
  { path: '/a-propos', element: <AboutScreen /> },
  { path: '/jeu/:gameId', element: <GamePending /> },
  {
    // Page de démonstration : chargée à part, elle ne pèse pas sur le démarrage de l'appli.
    path: '/dev/composants',
    lazy: () => import('./screens/DevComponents').then((m) => ({ Component: m.DevComponents })),
  },
  // Les autres adresses mènent à l'accueil.
  { path: '*', element: <Home /> },
]);
