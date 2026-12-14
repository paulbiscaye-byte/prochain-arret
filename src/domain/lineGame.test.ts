import { describe, expect, it } from 'vitest';
import {
  addFound,
  autoMatch,
  clockLabel,
  createLineGame,
  elapsedMs,
  giveUp,
  isBetterLineScore,
  isLineGameOver,
  lineShareText,
  recordLineGame,
  remainingStations,
  submitLineEntry,
  type LineGame,
} from './lineGame';
import { levelOf } from './mastery';
import { scopeNetwork } from './scope';
import type { Progress } from './session';
import { NO_STREAK } from './streak';
import { realNetwork } from './testing/realNetwork';

const net = scopeNetwork(realNetwork, 'base');
const NBSP = ' ';

function emptyProgress(): Progress {
  return { mastery: {}, records: {}, streak: { ...NO_STREAK }, played: 0 };
}

/** Joue une entrée comme l'écran : validation automatique, sinon Entrée. */
function play(game: LineGame, text: string, now = 0, scoped = net): LineGame {
  const auto = autoMatch(game, scoped, text);
  if (auto) return addFound(game, auto, now);
  const outcome = submitLineEntry(game, scoped, text);
  return outcome.kind === 'trouvee' ? addFound(game, outcome.stationId, now) : game;
}

describe('La ligne : toutes les stations de la 7, avec fautes et sans accents', () => {
  // Une entrée par station, telle qu'on la taperait vite sur un téléphone.
  const typed = [
    'la courneuve 8 mai 1945',
    'fort d aubervilliers',
    'quatre chemins',
    'porte de la villete', // faute
    'corentin cariou',
    'crimee',
    'riquet',
    'stalingrad',
    'louis blanc',
    'chateau landon',
    'gare de l est',
    'poissonniere',
    'cadet',
    'le peletier',
    'chaussee d antin',
    'opera',
    'pyramides',
    'palais royal',
    'pont neuf',
    'CHATELET',
    'pont marie',
    'sully morland',
    'jussieu',
    'place monge',
    'censier daubenton',
    'les gobelins',
    'place d’italie',
    'tolbiak', // faute
    'maison blanche',
    'le kremlin bicetre',
    'leo lagrange',
    'paul vaillant couturier',
    'louis aragon',
    'porte d italie',
    'porte de choisy',
    'porte d’ivry',
    'pierre et marie curie',
    'mairie d ivry',
  ];

  it('trouve les 38 stations et finit la partie', () => {
    let game = createLineGame(net, 'M7', 1000);
    expect(game.stationIds).toHaveLength(typed.length);
    typed.forEach((text, i) => {
      const before = game.found.length;
      game = play(game, text, 1000 + i * 1000);
      expect(game.found.length, text).toBe(before + 1);
    });
    expect(remainingStations(game)).toEqual([]);
    expect(isLineGameOver(game)).toBe(true);
    expect(elapsedMs(game, 999_999)).toBe(37_000);
  });

  it('valide tout seul un nom exact, mais pas une faute (il faut Entrée)', () => {
    const game = createLineGame(net, 'M7', 0);
    expect(autoMatch(game, net, 'Châtelet')).toBe('chatelet');
    expect(autoMatch(game, net, 'chatelet ')).toBe('chatelet');
    expect(autoMatch(game, net, 'louis aragon')).toBe('villejuif-louis-aragon');
    expect(autoMatch(game, net, 'tolbiak')).toBeNull();
    expect(autoMatch(game, net, 'chatel')).toBeNull();
    // Gare du Nord est une station, mais pas de la 7 : jamais validée toute seule.
    expect(autoMatch(game, net, 'gare du nord')).toBeNull();
    const corrected = submitLineEntry(game, net, 'tolbiak');
    expect(corrected).toEqual({ kind: 'trouvee', stationId: 'tolbiac', typed: 'tolbiak' });
  });

  it('attend la suite si une autre station de la ligne commence par ce texte', () => {
    const game = createLineGame(net, 'M7', 0);
    const fake = {
      ...net,
      station: (id: string) =>
        id === 'pont-marie'
          ? { ...net.station(id)!, name: 'Pont Neuf Marie', aliases: [] }
          : net.station(id),
    };
    expect(autoMatch(game, fake, 'pont neuf')).toBeNull();
    expect(autoMatch(game, net, 'pont neuf')).toBe('pont-neuf');
  });

  it('ne valide pas deux fois la même station', () => {
    let game = createLineGame(net, 'M7', 0);
    game = play(game, 'opera');
    expect(autoMatch(game, net, 'opera')).toBeNull();
    const again = submitLineEntry(game, net, 'opéra');
    expect(again.kind).toBe('deja');
    expect(again.kind === 'deja' && again.stationId).toBe('opera');
    expect(addFound(game, 'opera', 5).found).toEqual(['opera']);
  });
});

describe('La ligne : retours', () => {
  const game = createLineGame(net, 'M7', 0);

  it('« Gare du Nord n’est pas sur la 7 (lignes 4 et 5) »', () => {
    const outcome = submitLineEntry(game, net, 'gare du nord');
    expect(outcome.kind).toBe('ailleurs');
    expect(outcome.kind !== 'trouvee' && outcome.notice).toEqual({
      reason: `Pas sur cette ligne${NBSP}:`,
      detail: 'Gare du Nord n’est pas sur la 7 (lignes 4 et 5).',
    });
  });

  it('une station d’une autre ligne n’est pas prise pour une faute sur la 7', () => {
    // Mairie d'Issy (12) est à deux lettres de Mairie d'Ivry (7).
    const outcome = submitLineEntry(game, net, 'mairie d issy');
    expect(outcome.kind).toBe('ailleurs');
  });

  it('station inconnue, et mot partagé par plusieurs stations', () => {
    expect(submitLineEntry(game, net, 'zzzzzz').kind).toBe('inconnue');
    const many = submitLineEntry(game, net, 'villejuif');
    expect(many.kind).toBe('ambigu');
    expect(many.kind !== 'trouvee' && many.notice.detail).toContain('Précise ta réponse.');
    // Un mot d'un seul nom, qui n'est pas un alias : pas « Plusieurs stations ».
    const one = submitLineEntry(game, net, 'aragon');
    expect(one.kind).toBe('ambigu');
    expect(one.kind !== 'trouvee' && one.notice).toEqual({
      reason: `Nom incomplet${NBSP}:`,
      detail: 'tape le nom en entier (Villejuif – Louis Aragon).',
    });
  });
});

describe('La ligne : « Je sèche », fin et record', () => {
  it('révèle les stations manquantes et finit la partie', () => {
    let game = createLineGame(net, 'M7', 0);
    game = play(game, 'opera', 1000);
    game = play(game, 'tolbiac', 2000);
    game = giveUp(game, 60_000);
    expect(isLineGameOver(game)).toBe(true);
    expect(game.missed).toHaveLength(36);
    expect(game.missed).not.toContain('opera');
    expect(elapsedMs(game, 120_000)).toBe(60_000);
    // Plus rien ne change ensuite.
    expect(play(game, 'chatelet', 70_000)).toEqual(game);
    expect(giveUp(game, 90_000)).toBe(game);
  });

  it('compte les trouvées (+2) et les révélées (−1) pour la maîtrise', () => {
    let game = createLineGame(net, 'M7', 0);
    game = play(game, 'opera', 1000);
    game = giveUp(game, 2000);
    const progress = emptyProgress();
    progress.mastery['station:chatelet'] = 2;
    const { progress: next, newRecord } = recordLineGame(progress, game, '2026-12-14');
    expect(levelOf(next.mastery, { kind: 'station', id: 'opera' })).toBe(2);
    expect(levelOf(next.mastery, { kind: 'station', id: 'chatelet' })).toBe(1);
    expect(newRecord).toBe(true);
    expect(next.records['ligne:M7']).toEqual({ score: 1, timeMs: 2000, day: '2026-12-14' });
    expect(next.played).toBe(1);
    expect(next.streak.current).toBe(1);
  });

  it('une partie en cours ne compte pas', () => {
    const game = createLineGame(net, 'M7', 0);
    expect(() => recordLineGame(emptyProgress(), game, '2026-12-14')).toThrow();
  });

  it('record : plus de stations, puis moins de temps', () => {
    const best = { score: 21, timeMs: 372_000, day: '2026-12-13' };
    expect(isBetterLineScore(undefined, 0, 1000)).toBe(false);
    expect(isBetterLineScore(undefined, 1, 1000)).toBe(true);
    expect(isBetterLineScore(best, 22, 999_999)).toBe(true);
    expect(isBetterLineScore(best, 20, 1000)).toBe(false);
    expect(isBetterLineScore(best, 21, 371_000)).toBe(true);
    expect(isBetterLineScore(best, 21, 372_000)).toBe(false);
    expect(isBetterLineScore({ score: 21, day: '2026-12-13' }, 21, 500_000)).toBe(true);
  });

  it('un record par ligne', () => {
    let game = createLineGame(net, 'M7', 0);
    game = giveUp(play(game, 'opera', 1), 10);
    const first = recordLineGame(emptyProgress(), game, '2026-12-14').progress;
    let other = createLineGame(net, 'M1', 0);
    other = giveUp(play(other, 'chatelet', 1), 10);
    const { progress, newRecord } = recordLineGame(first, other, '2026-12-14');
    expect(newRecord).toBe(true);
    expect(Object.keys(progress.records).sort()).toEqual(['ligne:M1', 'ligne:M7']);
  });
});

describe('La ligne : textes', () => {
  it('chrono « 06:12 »', () => {
    expect(clockLabel(0)).toBe('00:00');
    expect(clockLabel(372_999)).toBe('06:12');
    expect(clockLabel(3_725_000)).toBe('1:02:05');
  });

  it('texte partagé', () => {
    expect(
      lineShareText({
        lineLabel: '7',
        found: 21,
        total: 38,
        timeMs: 372_000,
        streak: 5,
        url: 'https://x',
      }),
    ).toBe('Prochain arrêt · La ligne 7\n21/38 en 06:12 · série de 5 jours\nhttps://x');
  });

  it('chaque ligne se finit en tapant ses noms, boucles de la 10 et de la 7bis comprises', () => {
    for (const { id } of net.lines) {
      const line = net.line(id)!;
      let game = createLineGame(net, id, 0);
      for (const station of net.stationsOf(id)) game = play(game, station.name);
      expect(game.found, id).toHaveLength(line.stationIds.length);
      expect(isLineGameOver(game)).toBe(true);
    }
  });

  it('en « + RER et tram », chaque ligne se finit aussi en tapant ses noms', () => {
    const extended = scopeNetwork(realNetwork, 'etendu');
    for (const { id } of extended.lines) {
      const line = extended.line(id)!;
      let game = createLineGame(extended, id, 0);
      for (const station of extended.stationsOf(id)) {
        game = play(game, station.name, 0, extended);
      }
      expect(game.found, id).toHaveLength(line.stationIds.length);
      expect(isLineGameOver(game)).toBe(true);
    }
  });
});
