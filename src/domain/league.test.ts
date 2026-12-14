import { describe, expect, it } from 'vitest';
import {
  cleanLeague,
  cleanPseudo,
  enqueueScore,
  isValidPseudo,
  isValidScore,
  normalizeGroupCode,
  QUEUE_MAX,
  removeFromQueue,
  scoreVariant,
  sendOutcome,
  splitQueue,
  toRow,
  type League,
} from './league';

const NOW = Date.parse('2026-12-14T12:00:00Z');
const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const league = (over: Partial<League> = {}): League => ({
  deviceId: uuid(999),
  pseudo: 'Paul',
  groupCode: 'K7P2QX',
  queue: [],
  ...over,
});
const terminus = { game: 'terminus', mode: 'choix', scope: 'base' } as const;

describe('pseudo', () => {
  it('retire les espaces en trop et les caractères de contrôle', () => {
    expect(cleanPseudo('  Paul \u0007  B. ')).toBe('Paul B.');
  });
  it('accepte 1 à 20 caractères', () => {
    expect(isValidPseudo('')).toBe(false);
    expect(isValidPseudo('   ')).toBe(false);
    expect(isValidPseudo('a')).toBe(true);
    expect(isValidPseudo('é'.repeat(20))).toBe(true);
    expect(isValidPseudo('a'.repeat(21))).toBe(false);
  });
});

describe('code de groupe', () => {
  it('accepte minuscules, espaces et tirets', () => {
    expect(normalizeGroupCode(' k7p-2qx ')).toBe('K7P2QX');
  });
  it('refuse une mauvaise longueur ou une lettre qu’on confond', () => {
    expect(normalizeGroupCode('K7P2Q')).toBeNull();
    expect(normalizeGroupCode('K7P2QXA')).toBeNull();
    expect(normalizeGroupCode('K7P2Q0')).toBeNull();
    expect(normalizeGroupCode('K7P2QI')).toBeNull();
  });
});

describe('variante', () => {
  it('suit docs/architecture.md', () => {
    expect(scoreVariant(terminus)).toBe('choix');
    expect(scoreVariant({ game: 'correspondances', mode: 'saisie', scope: 'etendu' })).toBe(
      'saisie-etendu',
    );
    expect(scoreVariant({ game: 'focus-ligne', line: 'M7', mode: 'choix', scope: 'base' })).toBe(
      'M7-choix',
    );
    expect(scoreVariant({ game: 'focus-ligne', line: 'M7', mode: 'saisie', scope: 'etendu' })).toBe(
      'M7-saisie-etendu',
    );
    expect(scoreVariant({ game: 'la-ligne', line: 'RA' })).toBe('RA');
    expect(scoreVariant({ game: 'defi-du-jour', day: '2026-12-14' })).toBe('2026-12-14');
  });
});

describe('file d’envoi', () => {
  const add = (l: League, n: number, score = 7.5) =>
    enqueueScore(l, { id: uuid(n), game: terminus, score, durationMs: 61_234, now: NOW });

  it('ajoute un score valable quand on est dans un groupe', () => {
    const l = add(league(), 1);
    expect(l.queue).toEqual([
      {
        id: uuid(1),
        groupCode: 'K7P2QX',
        pseudo: 'Paul',
        game: 'terminus',
        variant: 'choix',
        score: 7.5,
        durationMs: 61_234,
        createdAt: '2026-12-14T12:00:00.000Z',
      },
    ]);
    expect(isValidScore(l.queue[0], NOW)).toBe(true);
  });

  it('n’ajoute rien hors groupe ou sans pseudo', () => {
    expect(add(league({ groupCode: '' }), 1).queue).toEqual([]);
    expect(add(league({ pseudo: '' }), 1).queue).toEqual([]);
  });

  it('refuse un score hors bornes et garde une durée positive', () => {
    expect(add(league(), 1, -1).queue).toEqual([]);
    expect(add(league(), 1, 1001).queue).toEqual([]);
    const l = enqueueScore(league(), {
      id: uuid(1),
      game: terminus,
      score: 3,
      durationMs: 0,
      now: NOW,
    });
    expect(l.queue[0].durationMs).toBe(1);
  });

  it('garde au plus 100 scores, les plus récents', () => {
    let l = league();
    for (let i = 0; i < QUEUE_MAX + 5; i++) l = add(l, i);
    expect(l.queue).toHaveLength(QUEUE_MAX);
    expect(l.queue[0].id).toBe(uuid(5));
  });

  it('retire les scores envoyés', () => {
    const l = add(add(league(), 1), 2);
    expect(removeFromQueue(l, [uuid(1)]).queue.map((s) => s.id)).toEqual([uuid(2)]);
  });

  it('jette les scores de plus de 30 jours', () => {
    const l = add(league(), 1);
    const later = NOW + 31 * 24 * 3600 * 1000;
    expect(splitQueue(l.queue, NOW).send).toHaveLength(1);
    expect(splitQueue(l.queue, later).drop).toHaveLength(1);
  });

  it('écrit une ligne de la table scores', () => {
    const row = toRow(add(league(), 1).queue[0], uuid(999));
    expect(row).toMatchObject({ group_code: 'K7P2QX', device_id: uuid(999), duration_ms: 61_234 });
  });
});

describe('réponse du serveur', () => {
  it('distingue envoyé, refusé, sauté et arrêt', () => {
    expect(sendOutcome(201)).toBe('sent');
    expect(sendOutcome(409)).toBe('sent');
    expect(sendOutcome(400, '23514')).toBe('rejected');
    // 400 sans code de contrainte (schéma pas à jour) : on garde le score.
    expect(sendOutcome(400, 'PGRST204')).toBe('skip');
    expect(sendOutcome(400)).toBe('skip');
    expect(sendOutcome(401)).toBe('skip');
    expect(sendOutcome(429)).toBe('stop');
    expect(sendOutcome(503)).toBe('stop');
    expect(sendOutcome('network')).toBe('stop');
  });
});

describe('relecture', () => {
  it('remet en ordre un état abîmé', () => {
    expect(cleanLeague(null, NOW)).toBeUndefined();
    expect(cleanLeague({ deviceId: 'x' }, NOW)).toBeUndefined();
    const clean = cleanLeague(
      { deviceId: uuid(9), pseudo: 42, groupCode: 'abc', queue: [{ id: 3 }, 'x'] },
      NOW,
    );
    expect(clean).toEqual({ deviceId: uuid(9), pseudo: '', groupCode: '', queue: [] });
  });
  it('garde un état valable', () => {
    const l = enqueueScore(league(), {
      id: uuid(1),
      game: terminus,
      score: 5,
      durationMs: 10,
      now: NOW,
    });
    expect(cleanLeague(JSON.parse(JSON.stringify(l)), NOW)).toEqual(l);
  });
});
