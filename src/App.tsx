import { RouterProvider } from 'react-router/dom';
import { router } from './routes';
import { useSettings } from './state/settings';
import { Announcer } from './ui/Announcer';
import { useAppliedTheme } from './ui/applyTheme';

export function App() {
  useAppliedTheme(useSettings().theme);
  return (
    <>
      <RouterProvider router={router} />
      <Announcer />
    </>
  );
}
