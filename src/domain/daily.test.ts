import { expect, it } from 'vitest';
import { countdownLabel, dailySeed, dayLabel, msUntilParisMidnight } from './daily';

it('une graine stable par jour, différente d’un jour à l’autre', () => {
  expect(dailySeed('2026-12-14')).toBe(dailySeed('2026-12-14'));
  expect(dailySeed('2026-12-14')).not.toBe(dailySeed('2026-12-15'));
  expect(Number.isInteger(dailySeed('2026-12-14'))).toBe(true);
});

it('écrit le jour en français', () => {
  expect(dayLabel('2026-12-14')).toBe('14 décembre');
  expect(dayLabel('2027-01-01')).toBe('1er janvier');
  expect(dayLabel('2027-08-05')).toBe('5 août');
});

it('compte le temps jusqu’à minuit à Paris, en hiver comme en été', () => {
  // 14 h 48 min 00 s à Paris en hiver (UTC+1) : 9 h 12 avant minuit.
  expect(msUntilParisMidnight(new Date('2026-12-14T13:48:00Z'))).toBe((9 * 60 + 12) * 60_000);
  // 23 h 30 à Paris en été (UTC+2) : 30 minutes.
  expect(msUntilParisMidnight(new Date('2026-07-01T21:30:00Z'))).toBe(30 * 60_000);
  // Jours de changement d'heure : le 29 mars 2026 ne dure que 23 h, le 25 octobre 25 h.
  expect(msUntilParisMidnight(new Date('2026-03-29T00:30:00Z'))).toBe((21 * 60 + 30) * 60_000);
  expect(msUntilParisMidnight(new Date('2026-10-25T00:30:00Z'))).toBe((22 * 60 + 30) * 60_000);
  expect(countdownLabel((9 * 60 + 12) * 60_000)).toBe('9\u00a0h\u00a012');
  expect(countdownLabel(5 * 60_000 + 1)).toBe('6\u00a0min');
  expect(countdownLabel(0)).toBe('1\u00a0min');
  expect(countdownLabel(60 * 60_000)).toBe('1\u00a0h\u00a000');
});
