import { describe, expect, it } from 'vitest';
import type { Station } from '../src/domain/network.ts';
import { findStation, parseCsvLine, type Stop } from './gtfs.ts';

describe('parseCsvLine', () => {
  it('découpe des champs simples ou vides', () => {
    expect(parseCsvLine('IDFM:1,,Nation,')).toEqual(['IDFM:1', '', 'Nation', '']);
  });

  it('lit les virgules et guillemets entre guillemets', () => {
    expect(parseCsvLine('1,"Gare, côté ""Nord""",2')).toEqual(['1', 'Gare, côté "Nord"', '2']);
  });

  it('refuse un guillemet jamais refermé', () => {
    expect(() => parseCsvLine('1,"Nation')).toThrow();
  });
});

describe('findStation', () => {
  const station = { id: 'pont-marie', name: 'Pont Marie', zdc: 71300, lat: 48.8535, lon: 2.3576 };
  const stations = [station as Station];
  const stop = (changes: Partial<Stop>): Stop => ({
    stop_id: 'IDFM:22000',
    stop_name: 'Pont Marie',
    stop_lat: '48.8536',
    stop_lon: '2.3577',
    parent_station: 'IDFM:99999',
    ...changes,
  });

  it('rattache par la zone de correspondance, quel que soit le nom', () => {
    const found = findStation(stop({ parent_station: 'IDFM:71300', stop_name: 'Autre' }), stations);
    expect(found?.id).toBe('pont-marie');
  });

  it('sinon rattache par le nom, à moins de 300 m', () => {
    expect(findStation(stop({}), stations)?.id).toBe('pont-marie');
  });

  it('ne rattache ni un autre nom, ni un arrêt trop loin', () => {
    expect(findStation(stop({ stop_name: 'Saint-Paul' }), stations)).toBeUndefined();
    expect(findStation(stop({ stop_lat: '48.86' }), stations)).toBeUndefined();
  });
});
