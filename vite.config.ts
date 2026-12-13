import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Versions affichées dans « À propos ». Vercel fournit le commit déployé.
  define: {
    __APP_VERSION__: JSON.stringify(process.env.npm_package_version ?? '0.0.0'),
    __APP_BUILD__: JSON.stringify((process.env.VERCEL_GIT_COMMIT_SHA ?? 'local').slice(0, 7)),
  },
  plugins: [
    react(),
    VitePWA({
      // Jamais de rechargement automatique (docs/architecture.md, Hors ligne) : une nouvelle
      // version est proposée par un bandeau (src/App.tsx, UpdatePrompt), hors partie.
      registerType: 'prompt',
      // Les icônes sont déjà prises par globPatterns : sinon elles seraient listées deux fois.
      includeManifestIcons: false,
      manifest: {
        id: '/',
        name: 'Prochain arrêt',
        short_name: 'Prochain arrêt',
        description: 'Un jeu pour apprendre le réseau de transport parisien.',
        lang: 'fr',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#ffffff',
        theme_color: '#1a2b66',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'icons/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // Tout ce qu'il faut hors ligne ; `json` couvre data/network.json quand il existera.
        // Les polices .woff, pour de très vieux navigateurs, sont inutiles ici.
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,json}'],
        navigateFallbackDenylist: [/^\/data\//],
      },
    }),
  ],
  build: {
    // Navigateurs visés (docs/architecture.md) : Safari iOS 16.4 et plus.
    // Cette cible fait aussi traduire light-dark() au moment du build.
    target: ['chrome111', 'edge111', 'firefox114', 'safari16.4', 'ios16.4'],
  },
  test: {
    include: ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.ts'],
  },
});
