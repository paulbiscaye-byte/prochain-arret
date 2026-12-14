import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { scopeNetwork } from '../domain/scope';
import type { Progress } from '../domain/session';
import { realNetwork } from '../domain/testing/realNetwork';
import { defaultProgress } from '../state/persisted';
import { dailySession } from '../games/defiDuJour';
import { HomeView } from './Home';

const net = scopeNetwork(realNetwork, 'base');

function render(progress: Progress = defaultProgress(), failed = false) {
  return renderToStaticMarkup(
    <MemoryRouter>
      <HomeView
        net={failed ? null : net}
        failed={failed}
        progress={progress}
        today="2026-12-13"
        scope="base"
        extendedAvailable={false}
        onScope={() => {}}
        onOpenGame={() => {}}
        now={new Date('2026-12-13T12:00:00Z')}
      />
    </MemoryRouter>,
  );
}

describe('Accueil', () => {
  it('affiche le titre et la série, sans bouton de thème', () => {
    const html = render();
    expect(html).toContain('Prochain arrêt');
    expect(html).toContain('Série : 0 jour');
    expect(html).not.toContain('Passer en mode');
  });

  it('la carte de progression : une rangée par ligne, un point par station', () => {
    const html = render();
    expect(html).toContain('0 %');
    expect(html).toContain('du métro maîtrisé');
    expect(html.match(/class="progress-map__row"/g)).toHaveLength(net.lines.length);
    const dots = net.lines.reduce((n, l) => n + l.stationIds.length, 0);
    expect(html.match(/class="progress-map__dot"/g)).toHaveLength(dots);
  });

  it('une station maîtrisée colore ses points et compte dans le pourcentage', () => {
    const chatelet = net.station('chatelet')!;
    const html = render({ ...defaultProgress(), mastery: { 'station:chatelet': 3 } });
    expect(html.match(/progress-map__dot is-on/g)).toHaveLength(chatelet.lineIds.length);
    expect(html).toContain(`1 station maîtrisée sur ${net.stations.length}`);
  });

  it('la série affichée retombe à 0 après un jour sans partie', () => {
    const streak = { current: 5, best: 5, lastDay: '2026-12-12' };
    expect(render({ ...defaultProgress(), streak })).toContain('Série : 5 jours');
    const old = { ...streak, lastDay: '2026-12-10' };
    expect(render({ ...defaultProgress(), streak: old })).toContain('Série : 0 jour');
  });

  it('le sélecteur de réseau, avec « + RER et tram » indisponible tant qu’il n’y a que le métro', () => {
    const html = render();
    expect(html).toMatch(/aria-pressed="true"[^>]*>Métro</);
    expect(html).toMatch(/aria-disabled="true"[^>]*>\+ RER et tram</);
  });

  it('seulement les jeux construits, rangés du plus facile au plus dur', () => {
    const html = render();
    const names = [...html.matchAll(/class="game-card__name">([^<]+)/g)].map((m) => m[1]);
    // Le Défi du jour a sa plaque en haut, hors de la liste.
    expect(names).toEqual([
      'Terminus',
      'Correspondances',
      'Focus ligne',
      'Quiz express',
      'La ligne',
    ]);
    expect(html).toContain('Expert');
    expect(html).toContain('Débutant');
    expect(html).toContain('Moyen');
  });

  it('les dessins des jeux prennent leurs couleurs dans network.json', () => {
    const html = render();
    const forked = [...net.lines].sort((a, b) => b.terminus.length - a.terminus.length)[0];
    expect(html).toContain(`stroke="${forked.color}"`);
  });

  it('mène aux réglages', () => {
    expect(render()).toContain('href="/reglages"');
  });

  it('prévient si le réseau ne se charge pas', () => {
    const html = render(defaultProgress(), true);
    expect(html).toContain('Impossible de charger le réseau');
    expect(html).not.toContain('game-card');
  });

  describe('plaque du Défi du jour', () => {
    const daily = (answers: string[][], done: boolean): Progress => {
      const s = dailySession(net, '2026-12-13');
      const keys = s.questions.map((q) => q.key);
      return { ...defaultProgress(), daily: { day: '2026-12-13', keys, answers, score: 1, done } };
    };

    it('à jouer : en haut, avant la carte de progression', () => {
      const html = render();
      expect(html).toContain('Défi du 13\u00a0décembre');
      expect(html).toContain('Jouer le défi');
      expect(html.indexOf('daily-plate')).toBeLessThan(html.indexOf('Ta progression'));
    });

    it('en cours : reprendre', () => {
      const html = render(daily([['x'], ['y']], false));
      expect(html).toContain('· en cours');
      expect(html).toContain('2 réponses sur 5');
      expect(html).toContain('Reprendre le défi');
    });

    it('fait : score, carrés, Partager, Revoir et compte à rebours', () => {
      const s = dailySession(net, '2026-12-13');
      const answers = s.questions.map((q) => q.expected);
      const html = render(daily(answers, true));
      expect(html).toContain('· fait');
      expect(html).toContain('5\u00a0/\u00a05');
      expect(html.match(/daily-plate__square--juste/g)).toHaveLength(5);
      expect(html).toContain('5 justes.');
      // 13 h à Paris : 11 h avant le prochain défi.
      expect(html).toContain('Nouveau défi dans 11\u00a0h\u00a000');
      expect(html).toContain('Partager');
      expect(html).toContain('Revoir');
      expect(html).toMatch(/Nouveau défi dans \d/);
    });

    it('un défi d’un autre jour ne compte pas', () => {
      const old = { ...daily([], true), daily: { ...daily([], true).daily!, day: '2026-12-12' } };
      expect(render(old)).toContain('Jouer le défi');
    });
  });
});
