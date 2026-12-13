import { expect, it } from 'vitest';
import { distanceMeters } from './geo';

it('mesure la distance entre deux points', () => {
  const p = { lat: 48.8566, lon: 2.3522 };
  expect(distanceMeters(p, p)).toBe(0);
  // Un millième de degré de latitude fait environ 111 m.
  expect(distanceMeters(p, { lat: 48.8576, lon: 2.3522 })).toBeCloseTo(111.2, 0);
});
