// Parties simulées de bout en bout sur le vrai réseau (roadmap T2.3).
import { describe, expect, it } from 'vitest';
import type { Answer, Question } from '../domain/questions/types';
import { createRng } from '../domain/rng';
import { scopeNetwork } from '../domain/scope';
import {
  answerCurrent,
  createSession,
  currentQuestion,
  isFinished,
  sessionScore,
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

describe.each(gameIds)('jeu %s', (id) => {
  const config = games[id];

  it.each(config.modes)('partie complète en %s : 10 questions sans doublon', (mode) => {
    for (let seed = 0; seed < 100; seed++) {
      let s = createSession({ config, net, mode, rng: createRng(seed), mastery: {} });
      expect(s.questions).toHaveLength(10);
      expect(new Set(s.questions.map((q) => q.key)).size).toBe(10);
      while (!isFinished(s)) s = answerCurrent(s, right(currentQuestion(s)!));
      expect(s.results).toHaveLength(10);
      expect(sessionScore(s)).toBe(10);
    }
  });

  it.each(config.modes)('respecte 70 %% et 30 %% en %s', (mode) => {
    for (let seed = 0; seed < 20; seed++) {
      const s = createSession({ config, net, mode, rng: createRng(seed), mastery: {} });
      expect(s.questions.filter((q) => q.type === config.mix[0].type)).toHaveLength(7);
      expect(s.questions.filter((q) => q.type === config.mix[1].type)).toHaveLength(3);
    }
  });

  it.each(config.modes)('tout faux ou passé en %s : 0', (mode) => {
    let s = createSession({ config, net, mode, rng: createRng(9), mastery: {} });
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
