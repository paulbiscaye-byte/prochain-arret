// Formulations communes aux questions (docs/design.md, Rédaction) : espaces insécables,
// apostrophe typographique, noms des lignes selon leur mode.

import type { Line } from '../network';

/** Espace insécable, avant « ; : ! ? » et à l'intérieur des guillemets. */
export const NBSP = '\u00a0';

/** « a », « a et b », « a, b et c ». */
export function joinFr(items: readonly string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} et ${items[items.length - 1]}`;
}

export function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** « la ligne 7 », « le RER A », « le tram T3a ». */
export function theLine(line: Line): string {
  if (line.mode === 'rer') return `le RER ${line.label}`;
  if (line.mode === 'tram') return `le tram ${line.label}`;
  return `la ligne ${line.label}`;
}

/** « de la ligne 7 », « du RER A », « du tram T3a ». */
export function ofLine(line: Line): string {
  if (line.mode === 'rer') return `du RER ${line.label}`;
  if (line.mode === 'tram') return `du tram ${line.label}`;
  return `de la ligne ${line.label}`;
}

/** Forme courte : « la 7 », « le RER A », « le T3a ». */
export function shortLine(line: Line): string {
  if (line.mode === 'rer') return `le RER ${line.label}`;
  if (line.mode === 'tram') return `le ${line.label}`;
  return `la ${line.label}`;
}

/** Nom de la ligne en début de phrase, sans article : « Ligne 7 », « RER A », « Tram T3a ». */
export function lineName(line: Line): string {
  if (line.mode === 'rer') return `RER ${line.label}`;
  if (line.mode === 'tram') return `Tram ${line.label}`;
  return `Ligne ${line.label}`;
}

/** Groupe les lignes par mode, dans l'ordre donné. */
function byMode(lines: readonly Line[]): Line[][] {
  const groups = new Map<string, Line[]>();
  for (const line of lines) groups.set(line.mode, [...(groups.get(line.mode) ?? []), line]);
  return [...groups.values()];
}

/** Sans article : « lignes 1, 4 et 7 », « ligne 4 et RER A, B et D », « trams T3a et T3b ». */
export function linesPhrase(lines: readonly Line[]): string {
  const groups = byMode(lines).map((group) => {
    const labels = joinFr(group.map((l) => l.label));
    const many = group.length > 1;
    if (group[0].mode === 'rer') return `RER ${labels}`;
    if (group[0].mode === 'tram') return `${many ? 'trams' : 'tram'} ${labels}`;
    return `${many ? 'lignes' : 'ligne'} ${labels}`;
  });
  return joinFr(groups);
}

/** Avec article : « la ligne 9 », « les lignes 3 et 9 », « le RER A, B et D ». */
export function theLinesPhrase(lines: readonly Line[]): string {
  return joinFr(
    byMode(lines).map((group) => {
      const labels = joinFr(group.map((l) => l.label));
      const many = group.length > 1;
      if (group[0].mode === 'rer') return `le RER ${labels}`;
      if (group[0].mode === 'tram') return many ? `les trams ${labels}` : `le tram ${labels}`;
      return many ? `les lignes ${labels}` : `la ligne ${labels}`;
    }),
  );
}
