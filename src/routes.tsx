import { createBrowserRouter } from 'react-router';
import { Home } from './screens/Home';

export const router = createBrowserRouter([
  { path: '/', element: <Home /> },
  {
    // Page de démonstration : chargée à part, elle ne pèse pas sur le démarrage de l'appli.
    path: '/dev/composants',
    lazy: () => import('./screens/DevComponents').then((m) => ({ Component: m.DevComponents })),
  },
  // Les autres adresses mènent à l'accueil tant que leurs écrans n'existent pas.
  { path: '*', element: <Home /> },
]);
