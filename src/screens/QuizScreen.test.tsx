import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { generators } from '../domain/questions/registry';
import type { AnswerMode, Question, QuestionTypeId } from '../domain/questions/types';
import { createRng } from '../domain/rng';
import { judge } from '../domain/scoring';
import { scopeNetwork } from '../domain/scope';
import { answerCurrent, createSession } from '../domain/session';
import { realNetwork } from '../domain/testing/realNetwork';
import { games } from '../games';
import { QuestionView } from './QuizScreen';
import { ResultsScreen } from './ResultsScreen';

const net = scopeNetwork(realNetwork, 'base');

function make(type: QuestionTypeId, mode: AnswerMode, line?: string): Question {
  return generators[type]({
    net,
    rng: createRng(3),
    mode,
    line,
    weights: () => 1,
    exclude: new Set(),
  })!;
}

function view(q: Question, selected: string[] = [], answered = false, typedIds: string[] = []) {
  return renderToStaticMarkup(
    <QuestionView
      question={q}
      net={net}
      selected={selected}
      typedIds={typedIds}
      verdict={answered ? judge(q, { ids: selected }) : undefined}
      onTouch={() => {}}
    />,
  );
}

describe('QuestionView', () => {
  it('Q1 en Choix : pastille, intitulé, indice et 6 propositions', () => {
    const q = make('terminus-de-ligne', 'choix', 'M7');
    const html = view(q);
    expect(html).toContain('aria-label="Ligne 7"');
    expect(html).toContain('Quels sont les terminus de la ligne 7');
    expect(html).toContain('la ligne se sépare en deux');
    expect(html.match(/class="option-button /g)).toHaveLength(6);
  });

  it('Q1 en Saisie : une case par terminus, la trouvée remplie', () => {
    const q = make('terminus-de-ligne', 'saisie', 'M7');
    const html = view(q, [], false, ['mairie-d-ivry', 'nation']);
    expect(html).toContain('Mairie d’Ivry');
    expect(html).toContain('Terminus 2');
    expect(html).toContain('Terminus 3');
    expect(html).not.toContain('Nation');
  });

  it('Q3 : plaque et grille ; après validation, les états des pastilles', () => {
    const q = make('lignes-de-station', 'choix');
    expect(view(q)).toContain('class="station-plate"');
    const html = view(q, [q.expected[0]], true);
    expect(html).toContain('pill-grid__cell--found');
    if (q.expected.length > 1) expect(html).toContain('pill-grid__cell--missed');
    expect(html).toContain('pill-grid__cell--off');
  });

  it('Q2 en Choix : les propositions sont des pastilles', () => {
    const q = make('ligne-du-terminus', 'choix');
    const html = view(q);
    expect(html).toContain('quiz__options--lines');
    expect(html.match(/role="img"/g)!.length).toBeGreaterThanOrEqual(4);
  });
});

describe('ResultsScreen', () => {
  it('score, record, série, questions à revoir', () => {
    let session = createSession({
      config: games.terminus,
      net,
      mode: 'choix',
      rng: createRng(5),
      mastery: {},
    });
    session.questions.forEach((q, i) => {
      session = answerCurrent(session, { ids: i === 0 ? [] : q.expected });
    });
    const html = renderToStaticMarkup(
      <ResultsScreen
        gameName="Terminus"
        session={session}
        newRecord
        streak={3}
        net={net}
        onReplay={() => {}}
        onHome={() => {}}
      />,
    );
    expect(html).toContain('9 / 10');
    expect(html).toContain('Nouveau record');
    expect(html).toContain('Série : 3 jours');
    expect(html).toContain('À revoir');
    expect(html.match(/class="results__item"/g)).toHaveLength(1);
    expect(html).toContain(session.questions[0].explain(session.results[0].verdict));
    for (const label of ['Rejouer', 'Partager', 'Accueil']) expect(html).toContain(label);
  });
});
