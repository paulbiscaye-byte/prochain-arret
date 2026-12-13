import { describe, expect, it } from 'vitest';
import type { Answer, AnswerMode, Question } from './questions/types';
import { createRng } from './rng';
import { scopeNetwork } from './scope';
import {
  answerCurrent,
  createSession,
  currentQuestion,
  isFinished,
  recordFinishedGame,
  sessionScore,
  typeQuotas,
  type GameConfig,
  type Progress,
  type Session,
} from './session';
import { NO_STREAK } from './streak';
import { realNetwork } from './testing/realNetwork';

const net = scopeNetwork(realNetwork, 'base');

const config: GameConfig = {
  id: 'essai',
  mix: [
    { type: 'terminus-de-ligne', share: 70 },
    { type: 'ligne-du-terminus', share: 30 },
  ],
  questionCount: 10,
  modes: ['choix', 'saisie'],
};

const emptyProgress: Progress = { mastery: {}, records: {}, streak: NO_STREAK, played: 0 };

/** La bonne réponse complète d'une question. */
function rightAnswer(q: Question): Answer {
  return { ids: q.input.kind === 'text' ? q.expected.slice(0, q.input.slots) : q.expected };
}

/** Une réponse fausse : une proposition fausse en Choix, rien en Saisie (« Passer »). */
function wrongAnswer(q: Question): Answer {
  if (q.input.kind === 'options') {
    return {
      ids: q.input.options
        .map((o) => o.id)
        .filter((id) => !q.expected.includes(id))
        .slice(0, 1),
    };
  }
  return { ids: [] };
}

function play(session: Session, answer: (q: Question, i: number) => Answer): Session {
  let s = session;
  while (!isFinished(s)) {
    s = answerCurrent(s, answer(currentQuestion(s)!, s.results.length));
  }
  return s;
}

function start(seed: number, mode: AnswerMode = 'choix', mastery = {}) {
  return createSession({ config, net, mode, rng: createRng(seed), mastery });
}

describe('typeQuotas', () => {
  it('70 % et 30 % de 10 donnent 7 et 3', () => {
    expect([...typeQuotas(config)]).toEqual([
      ['terminus-de-ligne', 7],
      ['ligne-du-terminus', 3],
    ]);
  });

  it('la somme fait toujours le nombre de questions', () => {
    const thirds: GameConfig = {
      ...config,
      mix: [
        { type: 'terminus-de-ligne', share: 1 },
        { type: 'ligne-du-terminus', share: 1 },
        { type: 'lignes-de-station', share: 1 },
      ],
    };
    expect([...typeQuotas(thirds).values()].reduce((a, b) => a + b)).toBe(10);
  });
});

describe('session', () => {
  it('10 questions toutes différentes, dans les proportions du jeu', () => {
    for (let seed = 0; seed < 50; seed++) {
      for (const mode of ['choix', 'saisie'] as const) {
        const s = start(seed, mode);
        expect(s.questions).toHaveLength(10);
        expect(new Set(s.questions.map((q) => q.key)).size).toBe(10);
        expect(s.questions.filter((q) => q.type === 'terminus-de-ligne')).toHaveLength(7);
      }
    }
  });

  it('même graine, même partie', () => {
    expect(start(7).questions.map((q) => q.key)).toEqual(start(7).questions.map((q) => q.key));
  });

  it('refuse un mode que le jeu ne permet pas', () => {
    expect(() =>
      createSession({
        config: { ...config, modes: ['choix'] },
        net,
        mode: 'saisie',
        rng: createRng(1),
        mastery: {},
      }),
    ).toThrow();
  });

  it('un type épuisé est remplacé par un autre type du jeu', () => {
    // 3bis seule : un seul Q1 possible, et ses 2 terminus pour Q2.
    const s = createSession({
      config,
      net,
      mode: 'choix',
      rng: createRng(3),
      mastery: {},
      line: 'M3bis',
    });
    expect(new Set(s.questions.map((q) => q.key)).size).toBe(s.questions.length);
    expect(s.questions.filter((q) => q.type === 'terminus-de-ligne')).toHaveLength(1);
    // Partie plus courte : seul Focus ligne (phase 4) impose une ligne.
    expect(s.questions.length).toBeLessThan(10);
  });

  it('partie parfaite : 10 / 10 ; tout faux : 0', () => {
    for (const mode of ['choix', 'saisie'] as const) {
      expect(sessionScore(play(start(11, mode), rightAnswer))).toBe(10);
      expect(sessionScore(play(start(11, mode), wrongAnswer))).toBe(0);
    }
  });

  it('les demi-points s’additionnent', () => {
    // Une erreur avant de tout trouver sur chaque Q1 en Saisie : presque (7 × 0,5).
    const s = play(start(5, 'saisie'), (q) =>
      q.input.kind === 'text'
        ? { ids: ['station-inexistante', ...rightAnswer(q).ids] }
        : rightAnswer(q),
    );
    expect(s.results.filter((r) => r.verdict.outcome === 'presque')).toHaveLength(7);
    expect(sessionScore(s)).toBe(6.5);
  });

  it('refuse une réponse après la fin', () => {
    const s = play(start(1), rightAnswer);
    expect(() => answerCurrent(s, { ids: [] })).toThrow();
  });
});

describe('fin de partie', () => {
  it('met à jour maîtrise, record, série et nombre de parties', () => {
    const s = play(start(2, 'saisie'), rightAnswer);
    const { progress, newRecord } = recordFinishedGame(emptyProgress, s, '2026-12-13');
    expect(newRecord).toBe(true);
    expect(progress.records.essai).toEqual({ score: 10, day: '2026-12-13' });
    expect(progress.streak).toEqual({ current: 1, best: 1, lastDay: '2026-12-13' });
    expect(progress.played).toBe(1);
    // Juste en Saisie : +2 pour chaque sujet.
    expect(Object.values(progress.mastery).every((level) => level === 2)).toBe(true);
  });

  it('un score égal n’est pas un nouveau record ; un score nul non plus la première fois', () => {
    const perfect = play(start(2), rightAnswer);
    const first = recordFinishedGame(emptyProgress, perfect, '2026-12-13').progress;
    expect(recordFinishedGame(first, perfect, '2026-12-14').newRecord).toBe(false);
    const zero = play(start(2), wrongAnswer);
    expect(recordFinishedGame(emptyProgress, zero, '2026-12-13').newRecord).toBe(false);
  });

  it('les sujets mal connus reviennent plus souvent', () => {
    // Toutes les lignes maîtrisées sauf la 7 : la 7 sort plus souvent qu'une autre en Q1.
    const mastery = Object.fromEntries(
      net.lines.map((l) => [`terminus:${l.id}`, l.id === 'M7' ? 0 : 3]),
    );
    let m7First = 0;
    for (let seed = 0; seed < 400; seed++) {
      const first = start(seed, 'choix', mastery).questions.find(
        (q) => q.type === 'terminus-de-ligne',
      );
      if (first?.key === 'terminus-de-ligne:M7') m7First++;
    }
    // Poids 4 contre 15 lignes de poids 1 : environ 4 / 19 ≈ 21 % des premières Q1.
    expect(m7First / 400).toBeGreaterThan(0.12);
  });

  it('refuse une partie non terminée, ou sans question', () => {
    expect(() => recordFinishedGame(emptyProgress, start(1), '2026-12-13')).toThrow();
    const empty: Session = {
      gameId: 'essai',
      mode: 'choix',
      recordKey: 'essai',
      questions: [],
      results: [],
    };
    expect(() => recordFinishedGame(emptyProgress, empty, '2026-12-13')).toThrow();
  });
});
