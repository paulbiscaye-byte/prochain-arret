import { createBrowserRouter } from 'react-router';
import { Home } from './screens/Home';

export const router = createBrowserRouter([
  { path: '/', element: <Home /> },
  // Les autres adresses mènent à l'accueil tant que leurs écrans n'existent pas.
  { path: '*', element: <Home /> },
]);
