// Vérifie les budgets de poids de docs/architecture.md sur le build (dist/).
// Lancé à la fin de `npm run build` : un build trop lourd échoue, sur le Mac comme sur Vercel.
// Les budgets de temps (premier affichage, démarrage d'une partie) sont mesurés par Playwright.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const DIST = fileURLToPath(new URL('../dist/', import.meta.url));
const KB = 1024;

/** JavaScript initial (compressé) : < 200 Ko. */
const JS_BUDGET = 200 * KB;
/** network.json (compressé, métro + RER + tram) : < 150 Ko. */
const NETWORK_BUDGET = 150 * KB;

const gzipped = (path: string) => gzipSync(readFileSync(join(DIST, path))).length;

const html = readFileSync(join(DIST, 'index.html'), 'utf8');
// Script d'entrée et modules préchargés : tout ce qui part avant le premier affichage.
const initialJs = [
  ...html.matchAll(/<script[^>]*type="module"[^>]*src="\/([^"]+)"/g),
  ...html.matchAll(/<link[^>]*rel="modulepreload"[^>]*href="\/([^"]+)"/g),
].map((m) => m[1]);

if (initialJs.length === 0) {
  console.error('Budgets : aucun script trouvé dans dist/index.html.');
  process.exit(1);
}

const checks = [
  {
    name: 'JavaScript initial',
    size: initialJs.reduce((s, f) => s + gzipped(f), 0),
    budget: JS_BUDGET,
  },
  { name: 'network.json', size: gzipped('data/network.json'), budget: NETWORK_BUDGET },
];

let failed = false;
for (const { name, size, budget } of checks) {
  const ok = size < budget;
  failed ||= !ok;
  const line = `${name} (compressé) : ${(size / KB).toFixed(1)} Ko, budget ${budget / KB} Ko`;
  if (ok) console.log(`Budgets : ${line}.`);
  else console.error(`Budgets : DÉPASSÉ, ${line}.`);
}
if (failed) process.exit(1);
