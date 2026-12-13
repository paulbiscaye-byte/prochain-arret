import { describe, expect, it } from 'vitest';
import type { Question } from '../domain/questions/types';
import { judge } from '../domain/scoring';
import {
  answersOnTouch,
  answersToFind,
  choiceState,
  toggleChoice,
  validateButton,
} from './quizStates';

function question(input: Question['input'], expected: string[], tolerated?: string[]): Question {
  return {
    key: 'k',
    type: 'lignes-de-station',
    subject: { kind: 'station', id: 's' },
    prompt: { text: 't' },
    input,
    expected,
    tolerated,
    explain: () => '',
  };
}

const q3 = question(
  { kind: 'pills', lineIds: ['1', '2', '3', '4'], select: 'any' },
  ['1', '2'],
  ['3'],
);
const q1 = question(
  {
    kind: 'options',
    options: ['a', 'b', 'c', 'd'].map((id) => ({ id, label: id })),
    select: { exactly: 2 },
  },
  ['a', 'b'],
);
const q2 = question(
  { kind: 'options', options: ['a', 'b'].map((id) => ({ id, label: id })), select: 'one' },
  ['a'],
);

describe('choiceState', () => {
  it('avant validation : choisie ou au repos', () => {
    expect(choiceState(q3, '1', ['1'])).toBe('selected');
    expect(choiceState(q3, '2', ['1'])).toBe('idle');
  });

  it('après validation : trouvée, oubliée, en trop, hors sujet ; couloir coché = trouvée', () => {
    const selected = ['1', '3', '4'];
    const v = judge(q3, { ids: selected });
    expect(choiceState(q3, '1', selected, v)).toBe('found');
    expect(choiceState(q3, '2', selected, v)).toBe('missed');
    expect(choiceState(q3, '3', selected, v)).toBe('found');
    expect(choiceState(q3, '4', selected, v)).toBe('wrong');
    expect(choiceState(q3, '3', [], judge(q3, { ids: [] }))).toBe('off');
  });
});

describe('toggleChoice et validateButton', () => {
  it('exactement n : pas plus de n, on décoche en touchant', () => {
    let s = toggleChoice(q1, [], 'a');
    s = toggleChoice(q1, s, 'c');
    expect(s).toEqual(['a', 'c']);
    expect(toggleChoice(q1, s, 'b')).toEqual(['a', 'c']);
    expect(toggleChoice(q1, s, 'a')).toEqual(['c']);
    expect(validateButton(q1, ['a'])).toEqual({ label: 'Valider · 1 sur 2', enabled: false });
    expect(validateButton(q1, s)).toEqual({ label: 'Valider · 2 sur 2', enabled: true });
  });

  it('autant qu’on veut : au moins une pour valider', () => {
    expect(validateButton(q3, [])).toEqual({ label: 'Valider', enabled: false });
    expect(validateButton(q3, toggleChoice(q3, [], '4')).enabled).toBe(true);
  });

  it('une seule : la réponse part au toucher', () => {
    expect(answersOnTouch(q2)).toBe(true);
    expect(answersOnTouch(q1)).toBe(false);
    expect(toggleChoice(q2, ['a'], 'b')).toEqual(['b']);
  });

  it('réponses à trouver', () => {
    expect(answersToFind(q3)).toBe(2);
    expect(answersToFind(question({ kind: 'text', slots: 1, candidates: [] }, ['a', 'b']))).toBe(1);
  });
});
