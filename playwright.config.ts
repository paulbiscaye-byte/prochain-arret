// Tests de bout en bout (docs/architecture.md, Choix techniques) : le site construit, servi
// comme en ligne (service worker compris), dans un écran de téléphone de 360 × 740.
import { defineConfig, devices } from '@playwright/test';

const PORT = 4174;

export default defineConfig({
  testDir: 'tests',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    ...devices['Pixel 7'],
    // Taille de référence de la maquette.
    viewport: { width: 360, height: 740 },
    // Le Chrome installé sur le Mac : pas de navigateur à télécharger.
    // Sans Chrome : `npx playwright install chromium`, puis retirer cette ligne.
    channel: 'chrome',
    locale: 'fr-FR',
    timezoneId: 'Europe/Paris',
    serviceWorkers: 'allow',
  },
  webServer: {
    command: `npm run build && npx vite preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
