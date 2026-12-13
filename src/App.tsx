import { RouterProvider } from 'react-router/dom';
import { router } from './routes';
import { Announcer } from './ui/Announcer';

export function App() {
  return (
    <>
      <RouterProvider router={router} />
      <Announcer />
    </>
  );
}
