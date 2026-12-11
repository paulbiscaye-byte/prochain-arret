import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  build: {
    // Navigateurs visés (docs/architecture.md) : Safari iOS 16.4 et plus.
    // Cette cible fait aussi traduire light-dark() au moment du build.
    target: ['chrome111', 'edge111', 'firefox114', 'safari16.4', 'ios16.4'],
  },
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
