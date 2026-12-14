import { describe, expect, it, vi } from 'vitest';
import { enqueueScore, type League } from '../domain/league';
import { createGroup, flushScores, groupExists } from './league';
import { createAppStore } from './store';

const config = { url: 'https://exemple.supabase.co', anonKey: 'cle-publique' };
const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

function memoryStore() {
  const data = new Map<string, string>();
  return createAppStore(() => ({
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  }));
}

function withQueue(n: number) {
  const store = memoryStore();
  let league: League = { deviceId: uuid(999), pseudo: 'Paul', groupCode: 'K7P2QX', queue: [] };
  for (let i = 1; i <= n; i++) {
    league = enqueueScore(league, {
      id: uuid(i),
      game: { game: 'terminus', mode: 'choix', scope: 'base' },
      score: i,
      durationMs: 1000,
      now: Date.now(),
    });
  }
  store.setState({ league });
  return store;
}

const reply = (status: number, body: unknown = null) =>
  new Response(body === null ? null : JSON.stringify(body), { status });

describe('envoi de la file', () => {
  it('envoie chaque score avec la clé publique, puis vide la file', async () => {
    const store = withQueue(2);
    const fetchFn = vi.fn(async () => reply(201));
    await flushScores(config, store, fetchFn);
    expect(fetchFn).toHaveBeenCalledTimes(2);
    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://exemple.supabase.co/rest/v1/scores');
    expect(init.headers).toMatchObject({ apikey: 'cle-publique', Prefer: 'return=minimal' });
    expect(JSON.parse(init.body as string)).toMatchObject({ id: uuid(1), device_id: uuid(999) });
    expect(store.getState().league?.queue).toEqual([]);
  });

  it('s’arrête à la première panne et garde le reste', async () => {
    const store = withQueue(3);
    const fetchFn = vi
      .fn()
      .mockResolvedValueOnce(reply(201))
      .mockRejectedValueOnce(new TypeError('hors ligne'));
    await flushScores(config, store, fetchFn);
    expect(store.getState().league?.queue.map((s) => s.id)).toEqual([uuid(2), uuid(3)]);
  });

  it('retire un score déjà enregistré (409) ou refusé par une contrainte (400)', async () => {
    const store = withQueue(2);
    const fetchFn = vi
      .fn()
      .mockResolvedValueOnce(reply(409))
      .mockResolvedValueOnce(reply(400, { code: '23514' }));
    await flushScores(config, store, fetchFn);
    expect(store.getState().league?.queue).toEqual([]);
  });

  it('garde un score refusé par la règle du groupe (401) et passe au suivant', async () => {
    const store = withQueue(2);
    const fetchFn = vi.fn().mockResolvedValueOnce(reply(401)).mockResolvedValueOnce(reply(201));
    await flushScores(config, store, fetchFn);
    expect(store.getState().league?.queue.map((s) => s.id)).toEqual([uuid(1)]);
  });

  it('envoie aussi un score ajouté pendant l’envoi', async () => {
    const store = withQueue(1);
    let release: () => void = () => {};
    const fetchFn = vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          release = () => resolve(reply(201));
        }),
    );
    const first = flushScores(config, store, fetchFn);
    const league = store.getState().league!;
    store.setState({
      league: enqueueScore(league, {
        id: uuid(2),
        game: { game: 'terminus', mode: 'choix', scope: 'base' },
        score: 1,
        durationMs: 1000,
        now: Date.now(),
      }),
    });
    void flushScores(config, store, fetchFn);
    release();
    await new Promise((r) => setTimeout(r, 0));
    release();
    await first;
    expect(fetchFn).toHaveBeenCalledTimes(2);
    expect(store.getState().league?.queue).toEqual([]);
  });

  it('garde un score refusé pour une autre raison (400 sans code)', async () => {
    const store = withQueue(1);
    await flushScores(
      config,
      store,
      vi.fn(async () => reply(400)),
    );
    expect(store.getState().league?.queue).toHaveLength(1);
  });

  it('ne fait rien sans configuration', async () => {
    const store = withQueue(1);
    const fetchFn = vi.fn();
    await flushScores(null, store, fetchFn);
    expect(fetchFn).not.toHaveBeenCalled();
  });
});

describe('groupes', () => {
  it('crée un groupe et vérifie un code', async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValueOnce(reply(200, 'K7P2QX'))
      .mockResolvedValueOnce(reply(200, true));
    expect(await createGroup(config, fetchFn)).toBe('K7P2QX');
    expect(await groupExists(config, 'K7P2QX', fetchFn)).toBe(true);
    const [url, init] = fetchFn.mock.calls[1] as [string, RequestInit];
    expect(url).toBe('https://exemple.supabase.co/rest/v1/rpc/group_exists');
    expect(JSON.parse(init.body as string)).toEqual({ p_code: 'K7P2QX' });
  });

  it('lève une erreur si le serveur répond mal', async () => {
    await expect(
      createGroup(
        config,
        vi.fn(async () => reply(500)),
      ),
    ).rejects.toThrow();
  });
});
