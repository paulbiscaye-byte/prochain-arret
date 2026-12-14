import { NBSP } from './questions/wording';
import { parisDay } from './streak';

// Défi du jour (docs/jeux.md, 6. Défi du jour) : la même partie pour tout le monde le même
// jour. La graine vient de la date à Paris ; rien ne dépend du téléphone ni du joueur.

/** Graine du jour : FNV-1a 32 bits sur la date, ex. "2026-12-14". */
export function dailySeed(day: string): number {
  let hash = 0x811c9dc5;
  for (const char of `prochain-arret:defi:${day}`) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash;
}

const MONTHS = [
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre',
];

/** « 14 décembre », « 1er janvier ». */
export function dayLabel(day: string): string {
  const [, month, date] = day.split('-').map(Number);
  return `${date === 1 ? '1er' : date}${NBSP}${MONTHS[month - 1]}`;
}

const parisOffset = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Europe/Paris',
  timeZoneName: 'longOffset',
});

/** Décalage de Paris sur l'heure universelle à cet instant, en millisecondes (+1 h ou +2 h). */
function parisOffsetMs(at: Date): number {
  const name = parisOffset.formatToParts(at).find((p) => p.type === 'timeZoneName')?.value;
  const m = /GMT([+-])(\d{2}):(\d{2})/.exec(name ?? '');
  if (!m) return 0;
  const sign = m[1] === '-' ? -1 : 1;
  return sign * (Number(m[2]) * 60 + Number(m[3])) * 60_000;
}

/**
 * Temps qui reste avant minuit à Paris (le prochain défi), en millisecondes. Juste aussi les
 * jours de changement d'heure : on cherche l'instant exact du prochain minuit à Paris.
 */
export function msUntilParisMidnight(now: Date): number {
  const [y, m, d] = parisDay(now).split('-').map(Number);
  const wall = Date.UTC(y, m - 1, d + 1); // minuit du lendemain, « heure de Paris »
  // Deux essais suffisent : le décalage à minuit peut différer de celui de maintenant.
  let at = wall - parisOffsetMs(now);
  at = wall - parisOffsetMs(new Date(at));
  return Math.max(0, at - now.getTime());
}

/** « 9 h 12 », « 45 min », « 1 min » : le temps avant le prochain défi. */
export function countdownLabel(ms: number): string {
  const minutes = Math.max(1, Math.ceil(ms / 60_000));
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}${NBSP}min`;
  return `${h}${NBSP}h${NBSP}${String(m).padStart(2, '0')}`;
}
