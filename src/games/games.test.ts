// Parties simulées de bout en bout sur le vrai réseau (roadmap T2.3).
import { describe, expect, it } from 'vitest';
import type { Answer, Question } from '../domain/questions/types';
import { createRng } from '../domain/rng';
import { scopeNetwork } from '../domain/scope';
import {
  type GameConfig,
  answerCurrent,
  createSession,
  currentQuestion,
  isFinished,
  recordFinishedGame,
  sessionScore,
  stopSession,
  timeLeftMs,
} from '../domain/session';
import { realNetwork } from '../domain/testing/realNetwork';
import { gameIds, games } from '.';

const net = scopeNetwork(realNetwork, 'base');

const right = (q: Question): Answer => ({
  ids: q.input.kind === 'text' ? q.expected.slice(0, q.input.slots) : q.expected,
});

it('Correspondances : cocher une ligne rejointe par un couloir reste juste', () => {
  let checked = 0;
  for (let seed = 0; seed < 200; seed++) {
    const s = createSession({
      config: games.correspondances,
      net,
      mode: 'choix',
      rng: createRng(seed),
      mastery: {},
    });
    for (const q of s.questions.filter((q) => (q.tolerated ?? []).length > 0)) {
      const one = { ...s, questions: [q], results: [] };
      expect(sessionScore(answerCurrent(one, { ids: [...q.expected, ...q.tolerated!] }))).toBe(1);
      checked++;
    }
  }
  expect(checked).toBeGreaterThan(0);
});

// Les jeux à deux types en 70 % et 30 % (Terminus, Correspondances).
const shareGames = gameIds.filter((id) => games[id].mix.length === 2);

describe.each(gameIds)('jeu %s', (id) => {
  const config: GameConfig = games[id];
  // Focus ligne : une partie sur chaque ligne, à tour de rôle.
  const lineFor = (seed: number) =>
    config.perLine ? net.lines[seed % net.lines.length].id : undefined;

  const n = config.questionCount;

  it.each(config.modes)('partie complète en %s : toutes les questions, sans doublon', (mode) => {
    for (let seed = 0; seed < 100; seed++) {
      let s = createSession({
        config,
        net,
        mode,
        rng: createRng(seed),
        mastery: {},
        line: lineFor(seed),
      });
      expect(s.questions).toHaveLength(n);
      expect(new Set(s.questions.map((q) => q.key)).size).toBe(n);
      while (!isFinished(s)) s = answerCurrent(s, right(currentQuestion(s)!));
      expect(s.results).toHaveLength(n);
      expect(sessionScore(s)).toBe(n);
    }
  });

  it.skipIf(!shareGames.includes(id)).each(config.modes)(
    'respecte 70 %% et 30 %% en %s',
    (mode) => {
      for (let seed = 0; seed < 20; seed++) {
        const s = createSession({ config, net, mode, rng: createRng(seed), mastery: {} });
        expect(s.questions.filter((q) => q.type === config.mix[0].type)).toHaveLength(7);
        expect(s.questions.filter((q) => q.type === config.mix[1].type)).toHaveLength(3);
      }
    },
  );

  it.each(config.modes)('tout faux ou passé en %s : 0', (mode) => {
    let s = createSession({ config, net, mode, rng: createRng(9), mastery: {}, line: lineFor(9) });
    while (!isFinished(s)) {
      const q = currentQuestion(s)!;
      const wrong =
        q.input.kind === 'options'
          ? q.input.options.find((o) => !q.expected.includes(o.id))!.id
          : null;
      s = answerCurrent(s, { ids: wrong ? [wrong] : [] });
    }
    expect(sessionScore(s)).toBe(0);
  });
});

describe('Focus ligne', () => {
  const config = games['focus-ligne'];
  const count = (qs: Question[], type: string) => qs.filter((q) => q.type === type).length;
  const onLine = (q: Question, line: string) => {
    const [, rest] = q.key.split(':');
    if (q.type === 'lignes-de-station') return net.station(rest)!.lineIds.includes(line);
    if (q.type === 'station-entre-lignes') return rest.split('+').includes(line);
    return rest === line;
  };

  it('exige une ligne', () => {
    expect(() =>
      createSession({ config, net, mode: 'choix', rng: createRng(1), mastery: {} }),
    ).toThrow();
  });

  it('pose 10 questions sur la ligne choisie, dans la répartition de jeux.md', () => {
    for (const line of net.lines) {
      for (let seed = 0; seed < 20; seed++) {
        const s = createSession({
          config,
          net,
          mode: 'choix',
          rng: createRng(seed),
          mastery: {},
          line: line.id,
        });
        const qs = s.questions;
        expect(qs, line.id).toHaveLength(10);
        for (const q of qs) expect(onLine(q, line.id), q.key).toBe(true);
        // Q8 au plus une fois, et à la place de Q4.
        expect(count(qs, 'nombre-de-stations')).toBeLessThanOrEqual(1);
        // La 7 a tout ce qu'il faut : la répartition exacte.
        if (line.id === 'M7') {
          expect(count(qs, 'terminus-de-ligne')).toBe(1);
          expect(count(qs, 'station-suivante')).toBe(3);
          expect(count(qs, 'intrus')).toBe(2);
          expect(count(qs, 'plus-grosse-correspondance')).toBe(1);
          expect(count(qs, 'lignes-de-station')).toBe(2);
          expect(count(qs, 'station-entre-lignes') + count(qs, 'nombre-de-stations')).toBe(1);
        }
        // Q4 nomme d'abord la ligne choisie.
        for (const q of qs.filter((x) => x.type === 'station-entre-lignes')) {
          expect(q.prompt.text.startsWith(`Quelle station relie la ligne ${line.label} `)).toBe(
            true,
          );
        }
      }
    }
  });

  it('remplace Q7 par Q5 quand le maximum n’est pas unique (3bis)', () => {
    const s = createSession({
      config,
      net,
      mode: 'choix',
      rng: createRng(3),
      mastery: {},
      line: 'M3bis',
    });
    expect(count(s.questions, 'plus-grosse-correspondance')).toBe(0);
  });

  it('en Saisie, ni intrus ni fourchettes', () => {
    for (let seed = 0; seed < 20; seed++) {
      const s = createSession({
        config,
        net,
        mode: 'saisie',
        rng: createRng(seed),
        mastery: {},
        line: 'M7',
      });
      expect(s.questions).toHaveLength(10);
      expect(count(s.questions, 'intrus') + count(s.questions, 'nombre-de-stations')).toBe(0);
    }
  });

  it('garde le record par ligne', () => {
    let s = createSession({
      config,
      net,
      mode: 'choix',
      rng: createRng(1),
      mastery: {},
      line: 'M7',
    });
    expect(s.recordKey).toBe('focus:M7');
    while (!isFinished(s)) s = answerCurrent(s, right(currentQuestion(s)!));
    const { progress, newRecord } = recordFinishedGame(
      {
        mastery: {},
        records: { 'focus:M1': { score: 10, day: '2026-12-12' } },
        streak: { current: 0, best: 0, lastDay: '' },
        played: 0,
      },
      s,
      '2026-12-13',
    );
    expect(newRecord).toBe(true);
    expect(progress.records['focus:M7']).toEqual({ score: 10, day: '2026-12-13' });
    expect(progress.records['focus:M1'].score).toBe(10);
  });
});

describe('Quiz express', () => {
  const config = games['quiz-express'];
  const start = (seed: number, mode: 'choix' | 'saisie' = 'choix') =>
    createSession({ config, net, mode, rng: createRng(seed), mastery: {} });

  it('mélange les types Q1 à Q7, sans Q8', () => {
    const types = new Set(start(1).questions.map((q) => q.type));
    expect([...types].sort()).toEqual(
      [
        'intrus',
        'ligne-du-terminus',
        'lignes-de-station',
        'plus-grosse-correspondance',
        'station-entre-lignes',
        'station-suivante',
        'terminus-de-ligne',
      ].sort(),
    );
    expect(start(1, 'saisie').questions.some((q) => q.type === 'intrus')).toBe(false);
  });

  it('compte les bonnes réponses, sans demi-point', () => {
    let s = start(2);
    s = answerCurrent(s, right(currentQuestion(s)!));
    // Une réponse « presque » ou fausse ne rapporte rien.
    const q = currentQuestion(s)!;
    s = answerCurrent(s, { ids: q.expected.slice(0, Math.max(0, q.expected.length - 1)) });
    expect(s.results[1].verdict.outcome).not.toBe('juste');
    expect(sessionScore(s)).toBe(1);
  });

  it('le temps écoulé arrête la partie, et elle compte', () => {
    let s = start(3);
    for (let i = 0; i < 4; i++) s = answerCurrent(s, right(currentQuestion(s)!));
    const stopped = stopSession(s);
    expect(isFinished(stopped)).toBe(true);
    expect(stopped.questions).toHaveLength(4);
    const { progress, newRecord } = recordFinishedGame(
      { mastery: {}, records: {}, streak: { current: 0, best: 0, lastDay: '' }, played: 0 },
      stopped,
      '2026-12-13',
    );
    expect(newRecord).toBe(true);
    expect(progress.records['quiz-express'].score).toBe(4);
  });
});

describe('chrono', () => {
  it('se calcule sur l’heure réelle, même après un passage en arrière-plan', () => {
    const t0 = 1_000_000;
    expect(timeLeftMs(t0, t0, 60)).toBe(60_000);
    expect(timeLeftMs(t0, t0 + 12_345, 60)).toBe(47_655);
    // L'appli revient après 2 minutes en arrière-plan : le temps est écoulé.
    expect(timeLeftMs(t0, t0 + 120_000, 60)).toBe(0);
    // Une horloge qui recule ne rend pas plus de temps que la durée de la partie.
    expect(timeLeftMs(t0, t0 - 5_000, 60)).toBe(60_000);
  });
});
