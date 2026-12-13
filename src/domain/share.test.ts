import { describe, expect, it } from 'vitest';
import { shareText } from './share';

describe('shareText', () => {
  it('suit le format de jeux.md', () => {
    expect(
      shareText({
        gameName: 'Terminus',
        score: 8.5,
        total: 10,
        streak: 5,
        outcomes: [
          'juste',
          'juste',
          'presque',
          'juste',
          'faux',
          'juste',
          'juste',
          'juste',
          'juste',
          'juste',
        ],
        url: 'https://prochain-arret.example',
      }),
    ).toBe(
      'Prochain arrêt · Terminus\n8,5/10 · série de 5 jours\n🟩🟩🟨🟩🟥🟩🟩🟩🟩🟩\nhttps://prochain-arret.example',
    );
  });

  it('un seul jour, score entier', () => {
    const text = shareText({
      gameName: 'Correspondances',
      score: 10,
      total: 10,
      streak: 1,
      outcomes: ['juste'],
      url: 'https://x',
    });
    expect(text.split('\n')[1]).toBe('10/10 · série de 1 jour');
  });
});
