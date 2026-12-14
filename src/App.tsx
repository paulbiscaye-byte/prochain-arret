import { useEffect, useState, useSyncExternalStore } from 'react';
import { RouterProvider } from 'react-router/dom';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { router } from './routes';
import { startScoreSync } from './state/league';
import { useSettings } from './state/settings';
import { Announcer } from './ui/Announcer';
import { useAppliedTheme } from './ui/applyTheme';
import { UpdateBanner } from './ui/UpdateBanner';

export function App() {
  useAppliedTheme(useSettings().theme);
  // Classement entre amis : les scores en attente partent dès que possible.
  useEffect(() => startScoreSync(), []);
  return (
    <>
      <RouterProvider router={router} />
      <UpdatePrompt />
      <Announcer />
    </>
  );
}

/** Une partie, et son écran de fin, vivent à cette adresse. */
const GAME_PATH = '/jeu/';

/**
 * Propose la nouvelle version quand elle est prête (docs/architecture.md, Hors ligne et mises à
 * jour), jamais en pleine partie : le bandeau attend le retour à l'accueil.
 */
function UpdatePrompt() {
  const [registration, setRegistration] = useState<ServiceWorkerRegistration>();
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({ onRegisteredSW: (_url, r) => setRegistration(r) });
  const pathname = useSyncExternalStore(
    (onChange) => router.subscribe(onChange),
    () => router.state.location.pathname,
  );

  // Une appli installée reste souvent ouverte des jours : on cherche une nouvelle version
  // chaque fois qu'elle revient au premier plan.
  useEffect(() => {
    if (!registration) return;
    const check = () => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        registration.update().catch(() => {});
      }
    };
    document.addEventListener('visibilitychange', check);
    return () => document.removeEventListener('visibilitychange', check);
  }, [registration]);

  if (!needRefresh || pathname.startsWith(GAME_PATH)) return null;
  return (
    <UpdateBanner
      onReload={() => void updateServiceWorker()}
      onLater={() => setNeedRefresh(false)}
    />
  );
}
