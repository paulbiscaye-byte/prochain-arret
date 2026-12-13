import { expect, it } from 'vitest';
import { dailySeed, dayLabel } from './daily';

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
