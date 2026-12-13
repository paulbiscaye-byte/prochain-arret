import { describe, expect, it } from 'vitest';
import type { StateStorage } from 'zustand/middleware';
import { createRng } from '../domain/rng';
import { scopeNetwork } from '../domain/scope';
import { answerCurrent, createSession, currentQuestion, isFinished } from '../domain/session';
import { realNetwork } from '../domain/testing/realNetwork';
import { games } from '../games';
import {
  PERSIST_VERSION,
  STORAGE_KEY,
  cleanPersisted,
  defaultSettings,
  exportProgress,
  importProgress,
  migratePersisted,
} from './persisted';
import { resetProgress, saveFinishedGame } from './progress';
import { setGameLine, setGameMode, setScope, setTheme, setVibrations } from './settings';
import { createAppStore } from './store';

/** Un `localStorage` en mémoire, partagé entre deux « chargements » de l'appli. */
function memoryStorage(): StateStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

function finishedGame(seed: number) {
  const net = scopeNetwork(realNetwork, 'base');
  let s = createSession({
    config: games.terminus,
    net,
    mode: 'choix',
    rng: createRng(seed),
    mastery: {},
  });
  while (!isFinished(s)) s = answerCurrent(s, { ids: currentQuestion(s)!.expected });
  return s;
}

describe('état enregistré', () => {
  it('par défaut : Métro, Jour, vibrations, Choix pour chaque jeu', () => {
    const store = createAppStore(memoryStorage);
    expect(store.getState().settings).toEqual({
      scope: 'base',
      theme: 'jour',
      vibrations: true,
      games: {
        terminus: { mode: 'choix' },
        correspondances: { mode: 'choix' },
        'focus-ligne': { mode: 'choix' },
        'quiz-express': { mode: 'choix' },
        'defi-du-jour': { mode: 'choix' },
        'la-ligne': { mode: 'choix' },
      },
    });
    expect(store.getState().progress.played).toBe(0);
  });

  it('les réglages survivent à un rechargement, dans une seule clé versionnée', () => {
    const storage = memoryStorage();
    const first = createAppStore(() => storage);
    setScope('etendu', first);
    setTheme('nuit', first);
    setVibrations(false, first);
    setGameMode('correspondances', 'saisie', first);
    // « Ma ligne » de Focus ligne est mémorisée (roadmap T4.1).
    setGameLine('focus-ligne', 'M7', first);
    setGameLine('la-ligne', 'M10', first);
    expect([...storage.data.keys()]).toEqual([STORAGE_KEY]);
    expect(JSON.parse(storage.data.get(STORAGE_KEY)!).version).toBe(PERSIST_VERSION);

    const reloaded = createAppStore(() => storage);
    expect(reloaded.getState().settings).toEqual({
      scope: 'etendu',
      theme: 'nuit',
      vibrations: false,
      games: {
        terminus: { mode: 'choix' },
        correspondances: { mode: 'saisie' },
        'focus-ligne': { mode: 'choix', line: 'M7' },
        'quiz-express': { mode: 'choix' },
        'defi-du-jour': { mode: 'choix' },
        'la-ligne': { mode: 'choix', line: 'M10' },
      },
    });
  });

  it('La ligne : le temps du record est gardé seulement s’il est valide', () => {
    const { progress } = cleanPersisted({
      progress: {
        records: {
          'ligne:M7': { score: 21, timeMs: 372_000, day: '2026-12-14' },
          'ligne:M1': { score: 3, timeMs: 'vite', day: '2026-12-14' },
          'ligne:M2': { score: 3, timeMs: -5, day: '2026-12-14' },
        },
      },
    });
    expect(progress.records).toEqual({
      'ligne:M7': { score: 21, timeMs: 372_000, day: '2026-12-14' },
      'ligne:M1': { score: 3, day: '2026-12-14' },
      'ligne:M2': { score: 3, day: '2026-12-14' },
    });
  });

  it('la progression est enregistrée en fin de partie, et la série change à minuit à Paris', () => {
    const storage = memoryStorage();
    const store = createAppStore(() => storage);
    // 23 h 30 à Paris le 13, puis 0 h 30 à Paris le 14 : deux jours.
    expect(saveFinishedGame(finishedGame(1), new Date('2026-12-13T22:30:00Z'), store)).toBe(true);
    saveFinishedGame(finishedGame(2), new Date('2026-12-13T23:30:00Z'), store);
    const reloaded = createAppStore(() => storage).getState().progress;
    expect(reloaded.streak).toEqual({ current: 2, best: 2, lastDay: '2026-12-14' });
    expect(reloaded.played).toBe(2);
    expect(reloaded.records.terminus).toEqual({ score: 10, day: '2026-12-13' });

    resetProgress(store);
    expect(createAppStore(() => storage).getState().progress.played).toBe(0);
    // La réinitialisation ne touche pas aux réglages.
    expect(store.getState().settings).toEqual(defaultSettings());
  });

  it('un fichier abîmé reprend les valeurs par défaut, sans erreur', () => {
    const storage = memoryStorage();
    storage.data.set(STORAGE_KEY, '{pas du json');
    expect(createAppStore(() => storage).getState().settings.theme).toBe('jour');

    storage.data.set(
      STORAGE_KEY,
      JSON.stringify({
        version: 1,
        state: {
          settings: {
            scope: 'tout',
            theme: 'nuit',
            vibrations: 'oui',
            games: { terminus: { mode: 'dessin' } },
          },
          progress: {
            mastery: {
              'station:chatelet': 2,
              'station:x': 9,
              'station:y': -1,
              'station:disparue': 3,
            },
            records: { terminus: { score: 8.5, day: '2026-12-01' }, faux: { score: 'dix' } },
            streak: { current: 3, best: 2, lastDay: 'hier' },
            played: -4,
          },
        },
      }),
    );
    const { settings, progress } = createAppStore(() => storage).getState();
    expect(settings).toEqual({ ...defaultSettings(), theme: 'nuit' });
    // Les stations inconnues restent, ignorées à l'affichage.
    expect(progress.mastery).toEqual({ 'station:chatelet': 2, 'station:disparue': 3 });
    expect(progress.records).toEqual({ terminus: { score: 8.5, day: '2026-12-01' } });
    expect(progress.streak).toEqual({ current: 3, best: 3, lastDay: '' });
    expect(progress.played).toBe(0);
  });

  it('migration : un état d’une version antérieure est remis au format v1', () => {
    expect(migratePersisted(undefined, 0)).toEqual(cleanPersisted({}));
    expect(migratePersisted({ settings: { theme: 'auto' } }, 0).settings.theme).toBe('auto');
    // Par le magasin, comme au chargement de l'appli.
    const storage = memoryStorage();
    storage.data.set(
      STORAGE_KEY,
      JSON.stringify({ version: 0, state: { settings: { theme: 'auto' } } }),
    );
    const store = createAppStore(() => storage);
    expect(store.getState().settings.theme).toBe('auto');
    expect(store.getState().progress.played).toBe(0);
  });
});

describe('sauvegarde de la progression', () => {
  it('un fichier exporté se relit à l’identique', () => {
    const storage = memoryStorage();
    const store = createAppStore(() => storage);
    saveFinishedGame(finishedGame(3), new Date('2026-12-13T10:00:00Z'), store);
    const progress = store.getState().progress;
    const file = exportProgress(progress, '2026-12-13');
    expect(JSON.parse(file)).toMatchObject({ app: 'prochain-arret', version: PERSIST_VERSION });
    expect(importProgress(file)).toEqual(progress);
  });

  it('refuse ce qui n’est pas une sauvegarde de l’appli', () => {
    expect(importProgress('pas du json')).toBeNull();
    expect(importProgress('{}')).toBeNull();
    expect(importProgress(JSON.stringify({ app: 'autre', version: 1, progress: {} }))).toBeNull();
    expect(importProgress(JSON.stringify({ app: 'prochain-arret', version: 1 }))).toBeNull();
    // Une version plus récente que l'appli : on ne sait pas la lire.
    expect(
      importProgress(
        JSON.stringify({ app: 'prochain-arret', version: PERSIST_VERSION + 1, progress: {} }),
      ),
    ).toBeNull();
  });

  it('remet en ordre un fichier abîmé', () => {
    const file = JSON.stringify({
      app: 'prochain-arret',
      version: 1,
      progress: { mastery: { 'station:chatelet': 2, 'station:x': 7 }, played: 'trois' },
    });
    expect(importProgress(file)).toEqual({
      mastery: { 'station:chatelet': 2 },
      records: {},
      streak: { current: 0, best: 0, lastDay: '' },
      played: 0,
    });
  });
});

describe('défi du jour enregistré', () => {
  it('garde un défi bien formé, écarte un défi abîmé', () => {
    const daily = {
      day: '2026-12-14',
      keys: ['a', 'b', 'c', 'd', 'e'],
      answers: [['M2'], [], ['nation']],
      score: 2.5,
      done: false,
    };
    expect(cleanPersisted({ progress: { daily } }).progress.daily).toEqual(daily);
    for (const bad of [
      { day: 'hier', answers: [], score: 1 },
      { day: '2026-12-14', answers: [[3]], score: 1 },
      { day: '2026-12-14', keys: [], answers: [], score: -1, done: true },
      { day: '2026-12-14', answers: [], score: 1, done: true },
      'abc',
    ]) {
      expect(cleanPersisted({ progress: { daily: bad } }).progress.daily).toBeUndefined();
    }
  });
});
