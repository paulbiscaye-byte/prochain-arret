// Contrastes (docs/design.md, Accessibilité) : AA pour tout texte, en Jour et en Nuit.
// Les couleurs sont lues dans tokens.css : changer un jeton relance la vérification.
/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { realNetwork } from '../domain/testing/realNetwork';

// Lu sur le disque : Vitest ne charge pas le contenu des fichiers CSS.
const tokensCss = readFileSync(new URL('./tokens.css', import.meta.url), 'utf8');

type Rgb = [number, number, number];
type Theme = 'jour' | 'nuit';

function readTokens(css: string): Record<Theme, Record<string, string>> {
  const tokens: Record<Theme, Record<string, string>> = { jour: {}, nuit: {} };
  for (const [, name, day, night] of css.matchAll(
    /--([\w-]+):\s*light-dark\((#[0-9a-f]{6}),\s*(#[0-9a-f]{6})\)/gi,
  )) {
    tokens.jour[name] = day;
    tokens.nuit[name] = night;
  }
  for (const [, name, both] of css.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6});/gi)) {
    tokens.jour[name] = both;
    tokens.nuit[name] = both;
  }
  return tokens;
}

function hex(color: string): Rgb {
  const h = color.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as Rgb;
}

/** Luminance relative, selon WCAG 2. */
function luminance([r, g, b]: Rgb): number {
  const [lr, lg, lb] = [r, g, b].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
}

function contrast(a: Rgb, b: Rgb): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** `color-mix(in srgb, color p%, base)`. */
function mix(color: Rgb, base: Rgb, p: number): Rgb {
  return color.map((v, i) => v * p + base[i] * (1 - p)) as Rgb;
}

const TOKENS = readTokens(tokensCss);

/** Texte sur fond, tels qu'utilisés dans les fichiers CSS. `ok10` = `--ok` à 10 % sur `--bg`. */
const TEXT_PAIRS: [text: string, background: string][] = [
  ['ink', 'bg'],
  ['ink', 'surface'],
  ['muted', 'bg'],
  ['muted', 'surface'],
  ['ok', 'bg'], // message des Réglages
  ['ko', 'bg'], // bouton « Réinitialiser »
  ['ko', 'surface'],
  ['selink', 'sel'], // bouton principal, proposition choisie, bandeau de mise à jour
  ['sel', 'selink'], // bouton « Recharger » du bandeau
  ['bg', 'ok'], // badge « Nouveau record », pastille ✓ de la grille
  ['bg', 'ko'], // bouton de confirmation rouge, pastille ✕ de la grille
  ['ink', 'ok10'], // proposition ou case trouvée
  ['muted', 'ok10'],
  ['ink', 'ko10'], // bandeau d'erreur, confirmation des Réglages
  ['muted', 'ko10'],
  ['ko', 'ko10'], // « Station inconnue » en gras dans le bandeau
  ['plate-ink', 'plate'],
  ['plate-ink', 'plate-top'],
  ['plate-ink', 'plate-bottom'],
];

/** Signes seuls (✓ en gras) : éléments graphiques, 3:1 suffit (WCAG 1.4.11). */
const SIGN_PAIRS: [text: string, background: string][] = [
  ['ok', 'ok10'],
  ['plate-ok', 'plate-ink'], // carrés de la plaque du Défi du jour
  ['plate-ko', 'plate-ink'],
  ['plate-ink', 'plate'], // contour du bouton choisi au clavier, sur la plaque
];

function color(theme: Theme, name: string): Rgb {
  const t = TOKENS[theme];
  if (name === 'ok10' || name === 'ko10') {
    return mix(hex(t[name.slice(0, 2)]), hex(t.bg), 0.1);
  }
  const value = t[name];
  if (!value) throw new Error(`Jeton --${name} absent de tokens.css`);
  return hex(value);
}

describe('contrastes des jetons', () => {
  for (const theme of ['jour', 'nuit'] as const) {
    it.each(TEXT_PAIRS)(`${theme} : texte --%s sur --%s ≥ 4,5`, (text, bg) => {
      expect(contrast(color(theme, text), color(theme, bg))).toBeGreaterThanOrEqual(4.5);
    });
    it.each(SIGN_PAIRS)(`${theme} : signe --%s sur --%s ≥ 3`, (text, bg) => {
      expect(contrast(color(theme, text), color(theme, bg))).toBeGreaterThanOrEqual(3);
    });
  }
});

describe('contrastes des pastilles', () => {
  // La couleur du texte vient des données IDFM : ce test prévient si une ligne passe sous AA.
  // Pastilles du RER et du tram : revues en T5.2 (docs/roadmap.md).
  it.each(
    realNetwork.lines.filter((l) => l.mode === 'metro').map((l) => [l.label, l.color, l.textColor]),
  )('ligne %s : texte sur fond ≥ 4,5', (_label, bg, text) => {
    expect(contrast(hex(text), hex(bg))).toBeGreaterThanOrEqual(4.5);
  });
});
