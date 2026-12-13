import { describe, expect, it } from 'vitest';
import { NO_STREAK, displayedStreak, extendStreak, parisDay, previousDay } from './streak';

describe('jour à Paris', () => {
  it('change à minuit, heure de Paris, en hiver (UTC+1)', () => {
    expect(parisDay(new Date('2026-12-13T22:59:59Z'))).toBe('2026-12-13');
    expect(parisDay(new Date('2026-12-13T23:00:00Z'))).toBe('2026-12-14');
  });

  it('et en été (UTC+2)', () => {
    expect(parisDay(new Date('2026-07-01T21:59:59Z'))).toBe('2026-07-01');
    expect(parisDay(new Date('2026-07-01T22:00:00Z'))).toBe('2026-07-02');
  });

  it('jour précédent, fins de mois et d’année comprises', () => {
    expect(previousDay('2026-03-01')).toBe('2026-02-28');
    expect(previousDay('2028-03-01')).toBe('2028-02-29');
    expect(previousDay('2027-01-01')).toBe('2026-12-31');
  });
});

describe('série', () => {
  it('commence à 1, monte d’un jour sur l’autre, ne bouge pas le même jour', () => {
    let s = extendStreak(NO_STREAK, '2026-12-13');
    expect(s).toEqual({ current: 1, best: 1, lastDay: '2026-12-13' });
    s = extendStreak(s, '2026-12-13');
    expect(s.current).toBe(1);
    s = extendStreak(s, '2026-12-14');
    expect(s).toEqual({ current: 2, best: 2, lastDay: '2026-12-14' });
  });

  it('ne recule pas si l’horloge revient en arrière', () => {
    const s = { current: 4, best: 6, lastDay: '2026-12-12' };
    expect(extendStreak(s, '2026-12-10')).toBe(s);
  });

  it('repart à 1 après un jour sans partie, en gardant le meilleur', () => {
    const s = extendStreak({ current: 5, best: 5, lastDay: '2026-12-10' }, '2026-12-12');
    expect(s).toEqual({ current: 1, best: 5, lastDay: '2026-12-12' });
  });

  it('affichée tant qu’on peut encore la prolonger', () => {
    const s = { current: 4, best: 6, lastDay: '2026-12-12' };
    expect(displayedStreak(s, '2026-12-12')).toBe(4);
    expect(displayedStreak(s, '2026-12-13')).toBe(4);
    expect(displayedStreak(s, '2026-12-14')).toBe(0);
    expect(displayedStreak(NO_STREAK, '2026-12-14')).toBe(0);
  });
});
