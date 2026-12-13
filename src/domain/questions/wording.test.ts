import { describe, expect, it } from 'vitest';
import type { Line, Mode } from '../network';
import { joinFr, linesPhrase, ofLine, shortLine, theLine, theLinesPhrase } from './wording';

const line = (mode: Mode, label: string): Line => ({
  id: label,
  mode,
  scope: mode === 'metro' ? 'base' : 'etendu',
  label,
  color: '#000000',
  textColor: '#ffffff',
  idfmId: label,
  stationIds: [],
  terminus: [],
  paths: [],
});

describe('formulations', () => {
  it('relie les éléments à la française', () => {
    expect(joinFr([])).toBe('');
    expect(joinFr(['a'])).toBe('a');
    expect(joinFr(['a', 'b', 'c'])).toBe('a, b et c');
  });

  it('nomme une ligne selon son mode', () => {
    expect(theLine(line('metro', '7'))).toBe('la ligne 7');
    expect(ofLine(line('rer', 'A'))).toBe('du RER A');
    expect(shortLine(line('tram', 'T3a'))).toBe('le T3a');
    expect(ofLine(line('tram', 'T3a'))).toBe('du tram T3a');
  });

  it('liste des lignes de plusieurs modes', () => {
    const mixed = [line('metro', '4'), line('rer', 'A'), line('rer', 'B'), line('tram', 'T2')];
    expect(linesPhrase(mixed)).toBe('ligne 4, RER A et B et tram T2');
    expect(linesPhrase([line('tram', 'T3a'), line('tram', 'T3b')])).toBe('trams T3a et T3b');
    expect(theLinesPhrase([line('metro', '3'), line('metro', '9')])).toBe('les lignes 3 et 9');
    expect(theLinesPhrase([line('rer', 'A'), line('rer', 'B'), line('rer', 'D')])).toBe(
      'le RER A, B et D',
    );
  });
});
