import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { indexNetwork } from '../domain/network';
import { realNetwork } from '../domain/testing/realNetwork';
import { DevDemos } from '../screens/DevComponents';
import { announce, subscribe } from './announce';
import { AnswerSlots } from './AnswerSlots';
import { AttemptNotice } from './AttemptNotice';
import { FeedbackPanel } from './FeedbackPanel';
import { feedbackTitle, lineName, lineTag, pointsLabel } from './labels';
import { LinePill } from './LinePill';
import { OptionButton } from './OptionButton';
import { PillGrid } from './PillGrid';
import { QuizBar } from './QuizBar';
import { SegmentedControl } from './SegmentedControl';
import { StationPlate } from './StationPlate';
import { TextAnswerField } from './TextAnswerField';

const html = (node: React.ReactNode) => renderToStaticMarkup(node);
const noop = () => {};
const net = indexNetwork(realNetwork);
const metro = net.lines.filter((l) => l.mode === 'metro');

describe('textes communs', () => {
  it('nomme les lignes selon leur mode', () => {
    expect(lineName('7')).toBe('Ligne 7');
    expect(lineName('A', 'rer')).toBe('RER A');
    expect(lineName('T3a', 'tram')).toBe('Tram T3a');
    // Dans le nom d'un jeu : « La ligne 7 », « La ligne RER A », « La ligne T3a ».
    expect(lineTag('7')).toBe('7');
    expect(lineTag('A', 'rer')).toBe('RER A');
    expect(lineTag('T3a', 'tram')).toBe('T3a');
  });

  it('écrit les points avec une virgule et une espace insécable', () => {
    expect(pointsLabel(0)).toBe('0 pt');
    expect(pointsLabel(1.5)).toBe('1,5 pt');
    expect(pointsLabel(2.5)).toBe('2,5 pts');
  });

  it('donne les titres du panneau de réponse', () => {
    expect(feedbackTitle('juste', 3, 3)).toBe('Juste !');
    expect(feedbackTitle('presque', 4, 5)).toBe('Presque : 4 sur 5');
    expect(feedbackTitle('faux', 0, 5)).toBe('Raté');
  });
});

describe('annonces', () => {
  it('passent par une seule région, vidée avant chaque message', async () => {
    const seen: string[] = [];
    const stop = subscribe((m) => seen.push(m));
    announce('Juste !');
    await new Promise((r) => setTimeout(r, 80));
    stop();
    announce('ignoré');
    expect(seen).toEqual(['', 'Juste !']);
  });
});

describe('composants', () => {
  it('LinePill : forme selon le mode, « bis » en exposant, numéro toujours lu', () => {
    expect(html(<LinePill label="3bis" color="#000" textColor="#fff" size={34} />)).toMatch(
      /line-pill--metro.*aria-label="Ligne 3bis".*3<small>bis<\/small>/,
    );
    expect(
      html(<LinePill label="A" color="#000" textColor="#fff" size={34} mode="rer" />),
    ).toContain('line-pill--rer');
  });

  it('StationPlate affiche le nom en entier', () => {
    expect(html(<StationPlate name="Asnières – Gennevilliers – Les Courtilles" />)).toContain(
      'Asnières – Gennevilliers – Les Courtilles',
    );
  });

  it('OptionButton : touchable avant validation, état écrit après', () => {
    expect(html(<OptionButton state="selected">X</OptionButton>)).toContain('aria-pressed="true"');
    const found = html(<OptionButton state="found">X</OptionButton>);
    expect(found).toContain('aria-disabled="true"');
    expect(found).toContain('✓');
    expect(found).toContain(', juste');
    expect(html(<OptionButton state="missed">X</OptionButton>)).toContain('!');
    expect(html(<OptionButton state="wrong">X</OptionButton>)).toContain('✕');
  });

  it('PillGrid : une pastille par ligne, et un signe pour chaque état', () => {
    const [a, b, c, d] = metro;
    const out = html(
      <PillGrid
        label="Correction"
        lines={metro}
        states={{ [a.id]: 'found', [b.id]: 'missed', [c.id]: 'wrong', [d.id]: 'off' }}
      />,
    );
    expect(out.match(/<li/g)).toHaveLength(metro.length);
    expect(out).toContain(`aria-label="Ligne ${a.label}, trouvée"`);
    expect(out).toContain(`aria-label="Ligne ${b.label}, oubliée"`);
    expect(out).toContain(`aria-label="Ligne ${c.label}, en trop"`);
    expect(out).toContain(`--pill-color:${a.color}`);
  });

  it('PillGrid : une section par mode, avec son titre, en mode « + RER et tram »', () => {
    const rer = realNetwork.lines.filter((l) => l.mode === 'rer');
    const tram = realNetwork.lines.filter((l) => l.mode === 'tram');
    const out = html(<PillGrid label="Lignes" lines={[...metro, ...rer, ...tram]} states={{}} />);
    expect(out.match(/<li/g)).toHaveLength(metro.length + rer.length + tram.length);
    expect(out).toContain('aria-label="Lignes"');
    for (const title of ['Métro', 'RER', 'Tram']) {
      expect(out).toContain(`<ul class="pill-grid" aria-label="${title}">`);
    }
    expect(out.indexOf('aria-label="RER"')).toBeLessThan(out.indexOf('aria-label="Tram"'));
    // Métro seul : pas de titre.
    expect(html(<PillGrid label="Lignes" lines={metro} states={{}} />)).not.toContain(
      'pill-grid__title',
    );
  });

  it('AnswerSlots : case vide grise, case trouvée avec ✓', () => {
    const out = html(
      <AnswerSlots
        slots={[{ value: 'A', placeholder: 'Terminus 1' }, { placeholder: 'Terminus 2' }]}
      />,
    );
    expect(out).toContain('answer-slots__slot--found');
    expect(out).toContain('Terminus 2');
  });

  it('TextAnswerField désactive la correction et la majuscule automatiques', () => {
    const out = html(
      <TextAnswerField label="Ta réponse" value="" onChange={noop} onSubmit={noop} />,
    );
    for (const attr of [
      'autoCapitalize="none"',
      'autoCorrect="off"',
      'autoComplete="off"',
      'spellCheck="false"',
      'enterKeyHint="go"',
    ]) {
      expect(out.toLowerCase()).toContain(attr.toLowerCase());
    }
  });

  it('AttemptNotice : nombre d’erreurs et lien « Passer »', () => {
    const out = html(
      <AttemptNotice
        reason="Pas un terminus :"
        detail="…"
        errors={1}
        maxErrors={2}
        onSkip={noop}
      />,
    );
    expect(out).toContain('1 erreur ·');
    expect(out).toContain('à la deuxième, la question s’arrête');
    expect(out).toContain('Passer');
  });

  it('QuizBar : 10 segments, la question en cours, les points', () => {
    const out = html(
      <QuizBar results={['juste', 'faux', 'presque']} total={10} points={1.5} onQuit={noop} />,
    );
    expect(out.match(/quiz-bar__step /g)).toHaveLength(10);
    expect(out).toContain('quiz-bar__step--current');
    expect(out).toContain('Question 4 sur 10\u00a0: 1 juste, 1 presque, 1 raté.');
    expect(out).toContain('1,5 pt');
    expect(out).toContain('aria-label="Quitter la partie"');
  });

  it('FeedbackPanel : titre, explication, bouton', () => {
    const out = html(
      <FeedbackPanel outcome="juste" title="Juste !" explanation="…" onNext={noop} />,
    );
    expect(out).toContain('Juste !');
    expect(out).toContain('Question suivante');
  });

  it('SegmentedControl marque le segment choisi', () => {
    const out = html(
      <SegmentedControl
        label="Réponses"
        value="saisie"
        onChange={noop}
        options={[
          { value: 'choix', label: 'Choix' },
          { value: 'saisie', label: 'Saisie' },
        ]}
      />,
    );
    expect(out).toMatch(/aria-pressed="false"[^>]*>Choix/);
    expect(out).toMatch(/aria-pressed="true"[^>]*>Saisie/);
  });

  it('la page de démonstration se construit à partir de network.json', () => {
    const out = html(<DevDemos network={net} />);
    for (const name of [
      'LinePill',
      'StationPlate',
      'OptionButton',
      'PillGrid',
      'QuizBar',
      'FeedbackPanel',
      'GameCard',
      'AnswerSlots',
      'AttemptNotice',
      'TextAnswerField',
      'SegmentedControl',
      'Sheet',
    ]) {
      expect(out).toContain(name);
    }
  });
});
