import { describe, expect, it } from 'vitest';
import {
  applyOutcome,
  isMastered,
  levelOf,
  masteredShare,
  progressRows,
  subjectKey,
  weightsFrom,
} from './mastery';
import type { Subject } from './questions/types';
import { scopeNetwork } from './scope';
import { realNetwork } from './testing/realNetwork';

const chatelet: Subject = { kind: 'station', id: 'chatelet' };
const m7: Subject = { kind: 'terminus', lineId: 'M7' };

describe('maîtrise', () => {
  it('clés des sujets', () => {
    expect(subjectKey(chatelet)).toBe('station:chatelet');
    expect(subjectKey(m7)).toBe('terminus:M7');
  });

  it('juste +1 en Choix, +2 en Saisie, au plus 3', () => {
    let m = applyOutcome({}, chatelet, 'juste', 'choix');
    expect(levelOf(m, chatelet)).toBe(1);
    m = applyOutcome(m, chatelet, 'juste', 'saisie');
    expect(levelOf(m, chatelet)).toBe(3);
    m = applyOutcome(m, chatelet, 'juste', 'saisie');
    expect(levelOf(m, chatelet)).toBe(3);
  });

  it('faux −1, au moins 0 ; presque ne change rien', () => {
    let m = applyOutcome({ 'terminus:M7': 2 }, m7, 'presque', 'choix');
    expect(levelOf(m, m7)).toBe(2);
    m = applyOutcome(m, m7, 'faux', 'saisie');
    expect(levelOf(m, m7)).toBe(1);
    m = applyOutcome(applyOutcome(m, m7, 'faux', 'choix'), m7, 'faux', 'choix');
    expect(levelOf(m, m7)).toBe(0);
  });

  it('poids de tirage 4 − niveau', () => {
    const w = weightsFrom({ 'station:chatelet': 3, 'terminus:M7': 1 });
    expect(w(chatelet)).toBe(1);
    expect(w(m7)).toBe(3);
    expect(w({ kind: 'station', id: 'nation' })).toBe(4);
  });

  it('une valeur enregistrée invalide vaut 0', () => {
    expect(levelOf({ 'station:chatelet': 7.5 }, chatelet)).toBe(0);
    expect(levelOf({ 'station:chatelet': 9 }, chatelet)).toBe(3);
  });

  it('maîtrisée à partir du niveau 2', () => {
    expect(isMastered({ 'station:chatelet': 1 }, 'chatelet')).toBe(false);
    expect(isMastered({ 'station:chatelet': 2 }, 'chatelet')).toBe(true);
  });

  it('pourcentage sur les stations distinctes du périmètre, stations disparues ignorées', () => {
    const net = scopeNetwork(realNetwork, 'base');
    const two = net.stations.slice(0, 2).map((s) => [`station:${s.id}`, 2]);
    const m = Object.fromEntries([...two, ['station:station-disparue', 3], ['terminus:M7', 3]]);
    expect(masteredShare(m, net)).toBeCloseTo(2 / net.stations.length);
    expect(masteredShare({}, net)).toBe(0);
  });
});

describe('carte de progression', () => {
  const net = scopeNetwork(realNetwork, 'base');

  it('une rangée par ligne, un point par station dans l’ordre de la ligne', () => {
    const rows = progressRows({}, net);
    expect(rows.map((r) => r.lineId)).toEqual(net.lines.map((l) => l.id));
    for (const [i, row] of rows.entries()) {
      expect(row.dots).toHaveLength(net.lines[i].stationIds.length);
      expect(row.dots.every((d) => !d)).toBe(true);
    }
  });

  it('une station maîtrisée est allumée dans chacune de ses lignes, et seulement à son rang', () => {
    const rows = progressRows({ 'station:chatelet': 2, 'station:nation': 1 }, net);
    const chatelet = net.station('chatelet')!;
    let lit = 0;
    for (const row of rows) {
      const line = net.line(row.lineId)!;
      row.dots.forEach((on, i) => {
        if (on) {
          lit++;
          expect(line.stationIds[i]).toBe('chatelet');
        }
      });
    }
    expect(lit).toBe(chatelet.lineIds.length);
  });
});
