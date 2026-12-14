// Parties simulées de bout en bout sur le vrai réseau (roadmap T2.3).
import { describe, expect, it } from 'vitest';
import type { Answer, Question } from '../domain/questions/types';
import { dailySeed } from '../domain/daily';
import { createRng } from '../domain/rng';
import { scopeNetwork } from '../domain/scope';
import {
  type GameConfig,
  answerCurrent,
  createSession,
  currentQuestion,
  isFinished,
  recordFinishedGame,
  dailyResult,
  replayAnswers,
  sessionScore,
  type Session,
  stopSession,
  timeLeftMs,
} from '../domain/session';
import { realNetwork } from '../domain/testing/realNetwork';
import { games, type QuizGameId } from '.';

const quizGameIds = Object.keys(games) as QuizGameId[];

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
const shareGames = quizGameIds.filter((id) => games[id].mix.length === 2);

describe.each(quizGameIds)('jeu %s', (id) => {
  const config: GameConfig = games[id];
  // Focus ligne : une partie sur chaque ligne, à tour de rôle.
  const lineFor = (seed: number) =>
    config.perLine ? net.lines[seed % net.lines.length].id : undefined;
  // Défi du jour : un jour fixe (la graine, ici, vient du test).
  const dayFor = config.daily ? '2026-12-14' : undefined;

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
        day: dayFor,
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
    let s = createSession({
      config,
      net,
      mode,
      rng: createRng(9),
      mastery: {},
      line: lineFor(9),
      day: dayFor,
    });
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

describe('« + RER et tram » : chaque jeu se joue jusqu’au bout', () => {
  const extended = scopeNetwork(realNetwork, 'etendu');
  const playable = quizGameIds.filter((id) => !(games[id] as GameConfig).daily); // le défi reste sur le Métro

  it.each(playable)('%s', (id) => {
    const config: GameConfig = games[id];
    for (const mode of config.modes) {
      for (let seed = 0; seed < extended.lines.length * 2; seed++) {
        const line = config.perLine ? extended.lines[seed % extended.lines.length].id : undefined;
        let s = createSession({
          config,
          net: extended,
          mode,
          rng: createRng(seed),
          mastery: {},
          line,
        });
        expect(new Set(s.questions.map((q) => q.key)).size).toBe(s.questions.length);
        if (!config.timeLimit)
          expect(s.questions, `${line} ${seed}`).toHaveLength(config.questionCount);
        while (!isFinished(s) && currentQuestion(s))
          s = answerCurrent(s, right(currentQuestion(s)!));
        expect(sessionScore(s)).toBe(s.results.length);
      }
    }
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

describe('Défi du jour', () => {
  const config = games['defi-du-jour'];
  const daily = (day: string, mastery = {}) =>
    createSession({ config, net, mode: 'choix', rng: createRng(dailySeed(day)), mastery, day });
  const fingerprint = (s: Session) =>
    s.questions.map((q) => [
      q.key,
      q.input.kind === 'options' || q.input.kind === 'pills' ? JSON.stringify(q.input) : '',
    ]);

  it('le même défi pour tout le monde le même jour, un autre le lendemain', () => {
    const a = daily('2026-12-14');
    // Un autre joueur, qui connaît déjà bien certaines stations : même défi.
    const b = daily('2026-12-14', { 'station:chatelet': 3, 'terminus:M7': 3 });
    expect(fingerprint(b)).toEqual(fingerprint(a));
    expect(fingerprint(daily('2026-12-15'))).not.toEqual(fingerprint(a));
  });

  it('5 questions, de la plus simple à la plus dure, pendant un an', () => {
    for (let d = 0; d < 365; d++) {
      const day = new Date(Date.UTC(2027, 0, 1 + d)).toISOString().slice(0, 10);
      const s = daily(day);
      expect(
        s.questions.map((q) => q.type),
        day,
      ).toEqual([
        'ligne-du-terminus',
        'lignes-de-station',
        'station-entre-lignes',
        'station-suivante',
        'intrus',
      ]);
    }
  });

  it('pas de record ; les réponses sont gardées pour revoir l’écran de fin', () => {
    let s = daily('2026-12-14');
    while (!isFinished(s)) s = answerCurrent(s, right(currentQuestion(s)!));
    const empty = {
      mastery: {},
      records: {},
      streak: { current: 0, best: 0, lastDay: '' },
      played: 0,
    };
    const { progress, newRecord } = recordFinishedGame(empty, s, '2026-12-14');
    expect(newRecord).toBe(false);
    expect(progress.records).toEqual({});
    expect(progress.played).toBe(1);
    expect(progress.daily).toEqual({
      day: '2026-12-14',
      keys: s.questions.map((q) => q.key),
      answers: s.results.map((r) => r.answer.ids),
      score: 5,
      done: true,
    });
    // On retire le même défi, on rejoue les réponses : même écran de fin.
    const again = replayAnswers(daily('2026-12-14'), progress.daily!)!;
    expect(sessionScore(again)).toBe(5);
    expect(again.results.map((r) => r.verdict)).toEqual(s.results.map((r) => r.verdict));
    // Un autre défi (données mises à jour dans la journée) : les réponses ne sont pas rejouées.
    expect(replayAnswers(daily('2026-12-15'), progress.daily!)).toBeNull();
    expect(replayAnswers(daily('2026-12-14'), { ...progress.daily!, keys: ['x'] })).toBeNull();
  });

  it('un défi quitté en cours reprend là où il en était', () => {
    let s = daily('2026-12-14');
    s = answerCurrent(s, right(currentQuestion(s)!));
    s = answerCurrent(s, { ids: [] });
    const partial = dailyResult(s, false);
    expect(partial).toMatchObject({ done: false, score: 1 });
    expect(partial.answers).toHaveLength(2);
    const resumed = replayAnswers(daily('2026-12-14'), partial)!;
    expect(resumed.results).toHaveLength(2);
    expect(currentQuestion(resumed)!.key).toBe(s.questions[2].key);
  });

  it('exige le jour', () => {
    expect(() =>
      createSession({ config, net, mode: 'choix', rng: createRng(1), mastery: {} }),
    ).toThrow();
  });
});
