// Série de jours (docs/jeux.md, Série) : jours consécutifs avec au moins une partie terminée.
// La journée change à minuit, heure de Paris, quel que soit le fuseau du téléphone.

export interface Streak {
  current: number;
  best: number;
  /** Dernier jour avec une partie terminée, à Paris : "2026-12-02". Vide si aucun. */
  lastDay: string;
}

export const NO_STREAK: Streak = { current: 0, best: 0, lastDay: '' };

const parisDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Paris',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Le jour à Paris à cet instant : "2026-12-02". */
export function parisDay(now: Date): string {
  const part = (type: string) => parisDate.formatToParts(now).find((p) => p.type === type)?.value;
  return `${part('year')}-${part('month')}-${part('day')}`;
}

/** Le jour d'avant : "2026-03-01" → "2026-02-28". */
export function previousDay(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d - 1)).toISOString().slice(0, 10);
}

/** La série après une partie terminée ce jour-là. */
export function extendStreak(streak: Streak, today: string): Streak {
  // Même jour, ou horloge du téléphone revenue en arrière : rien ne change.
  if (streak.lastDay >= today) return streak;
  const current = streak.lastDay === previousDay(today) ? streak.current + 1 : 1;
  return { current, best: Math.max(streak.best, current), lastDay: today };
}

/** La série à afficher aujourd'hui : 0 si le dernier jour joué est avant-hier ou plus tôt. */
export function displayedStreak(streak: Streak, today: string): number {
  return streak.lastDay === today || streak.lastDay === previousDay(today) ? streak.current : 0;
}
