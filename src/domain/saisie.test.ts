import { describe, expect, it } from 'vitest';
import { generators } from './questions/registry';
import type { Question } from './questions/types';
import { createRng } from './rng';
import { submitTyped } from './saisie';
import { scopeNetwork } from './scope';
import { realNetwork } from './testing/realNetwork';

const net = scopeNetwork(realNetwork, 'base');

function q1(line: string): Question {
  return generators['terminus-de-ligne']({
    net,
    rng: createRng(1),
    mode: 'saisie',
    line,
    weights: () => 1,
    exclude: new Set(),
  })!;
}

function q4(seed = 1): Question {
  return generators['station-entre-lignes']({
    net,
    rng: createRng(seed),
    mode: 'saisie',
    weights: () => 1,
    exclude: new Set(),
  })!;
}

describe('submitTyped', () => {
  it('reconnaît un terminus, même avec une faute', () => {
    const q = q1('M7');
    expect(submitTyped(q, net, [], 'mairie d ivry')).toEqual({
      kind: 'trouvee',
      stationId: 'mairie-d-ivry',
      typed: undefined,
    });
    expect(submitTyped(q, net, [], 'mairie divry ')).toMatchObject({
      kind: 'trouvee',
      stationId: 'mairie-d-ivry',
      typed: 'mairie divry',
    });
  });

  it('une station de la ligne qui n’est pas au bout : erreur, avec le message de la question', () => {
    const r = submitTyped(q1('M7'), net, [], 'porte de la villette');
    expect(r).toMatchObject({
      kind: 'fausse',
      stationId: 'porte-de-la-villette',
      notice: {
        reason: 'Pas un terminus :',
        detail: 'Porte de la Villette est bien sur la 7, mais pas au bout.',
      },
    });
  });

  it('une station hors de la ligne : erreur, avec ses lignes', () => {
    const r = submitTyped(q1('M7'), net, [], 'nation');
    expect(r.kind).toBe('fausse');
    if (r.kind !== 'fausse') return;
    expect(r.notice.detail).toBe('Nation n’est pas sur la 7 (lignes 1, 2, 6 et 9).');
  });

  it('déjà donnée, inconnue ou ambiguë : pas une erreur', () => {
    const q = q1('M7');
    expect(submitTyped(q, net, ['mairie-d-ivry'], 'mairie d’ivry')).toMatchObject({
      kind: 'deja',
      notice: { reason: 'Déjà trouvée :' },
    });
    expect(submitTyped(q, net, ['nation'], 'nation')).toMatchObject({
      kind: 'deja',
      notice: { reason: 'Déjà tapée :' },
    });
    expect(submitTyped(q, net, [], 'xyzzy').kind).toBe('inconnue');
    const amb = submitTyped(q, net, [], 'villejuif');
    expect(amb.kind).toBe('ambigu');
    if (amb.kind === 'ambigu') expect(amb.notice.detail).toContain('Villejuif – Louis Aragon');
  });

  it('Q4 : toute station commune est juste, une autre est une erreur', () => {
    const q = q4();
    for (const id of q.expected) {
      const name = net.station(id)!.name;
      expect(submitTyped(q, net, [], name)).toMatchObject({ kind: 'trouvee', stationId: id });
    }
    const other = net.stations.find((s) => !q.expected.includes(s.id))!;
    const r = submitTyped(q, net, [], other.name);
    expect(r).toMatchObject({ kind: 'fausse', notice: { reason: 'Pas la bonne station :' } });
    if (r.kind === 'fausse') expect(r.notice.detail).toMatch(/^.+\u00a0: lignes? /);
  });
});
