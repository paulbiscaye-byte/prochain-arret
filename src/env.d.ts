/// <reference types="vite-plugin-pwa/react" />

// Valeurs posées au moment du build par vite.config.ts.

/** Version de l'appli, reprise de package.json. */
declare const __APP_VERSION__: string;
/** Les 7 premiers caractères du commit déployé, ou « local ». */
declare const __APP_BUILD__: string;
