// Classement entre amis (docs/architecture.md, Classement entre amis) : pseudo, groupe, file
// d'envoi des scores et appels à l'API REST de Supabase, par `fetch`, sans bibliothèque.
// Sans configuration (VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY), rien n'est envoyé.

import { useStore } from 'zustand';
import {
  enqueueScore,
  removeFromQueue,
  sendOutcome,
  splitQueue,
  toRow,
  type FinishedGame,
  type League,
} from '../domain/league';
import { appStore, type AppStore } from './store';

export interface LeagueConfig {
  url: string;
  anonKey: string;
}

/** La configuration posée au build, ou `null` si le classement n'est pas branché. */
export function leagueConfig(): LeagueConfig | null {
  const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? '';
  const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? '';
  // https, ou http sur le Mac (Supabase lancé en local).
  const ok = /^(https:\/\/[^/]+|http:\/\/(localhost|127\.0\.0\.1)(:\d+)?)$/;
  if (!ok.test(url.replace(/\/$/, '')) || !anonKey) return null;
  return { url: url.replace(/\/$/, ''), anonKey };
}

export function useLeague(): League | undefined {
  return useStore(appStore, (s) => s.league);
}

/** L'état du classement, créé au premier besoin (avec un identifiant tiré au hasard). */
function current(store: AppStore): League {
  return (
    store.getState().league ?? {
      deviceId: crypto.randomUUID(),
      pseudo: '',
      groupCode: '',
      queue: [],
    }
  );
}

function save(store: AppStore, league: League): void {
  store.setState({ league });
}

export function setPseudo(pseudo: string, store: AppStore = appStore): void {
  save(store, { ...current(store), pseudo });
}

/** Entre dans un groupe (code déjà vérifié). */
export function setGroup(groupCode: string, store: AppStore = appStore): void {
  save(store, { ...current(store), groupCode });
}

/** Quitte le groupe : les scores pas encore envoyés partent quand même vers ce groupe. */
export function leaveGroup(store: AppStore = appStore): void {
  save(store, { ...current(store), groupCode: '' });
}

type Fetch = typeof fetch;

function headers(config: LeagueConfig): Record<string, string> {
  return {
    apikey: config.anonKey,
    Authorization: `Bearer ${config.anonKey}`,
    'Content-Type': 'application/json',
  };
}

async function rpc(
  config: LeagueConfig,
  name: string,
  body: Record<string, unknown>,
  fetchFn: Fetch,
): Promise<unknown> {
  const response = await fetchFn(`${config.url}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: headers(config),
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`Supabase ${name} : ${response.status}`);
  return response.json();
}

/** Crée un groupe et rend son code. Lève une erreur si le serveur ne répond pas. */
export async function createGroup(config: LeagueConfig, fetchFn: Fetch = fetch): Promise<string> {
  const code = await rpc(config, 'create_group', {}, fetchFn);
  if (typeof code !== 'string') throw new Error('Supabase create_group : réponse inattendue');
  return code;
}

/** Le groupe existe-t-il ? Lève une erreur si le serveur ne répond pas. */
export async function groupExists(
  config: LeagueConfig,
  code: string,
  fetchFn: Fetch = fetch,
): Promise<boolean> {
  return (await rpc(config, 'group_exists', { p_code: code }, fetchFn)) === true;
}

/**
 * Met le score d'une partie finie dans la file, si le joueur est dans un groupe, puis tente
 * l'envoi. Ne fait rien si le classement n'est pas branché.
 */
export function queueFinishedGame(
  params: { game: FinishedGame; score: number; durationMs: number },
  store: AppStore = appStore,
): void {
  const config = leagueConfig();
  const league = store.getState().league;
  if (!config || !league?.groupCode) return;
  const now = Date.now();
  save(store, enqueueScore(league, { ...params, id: crypto.randomUUID(), now }));
  void flushScores(config, store);
}

let flushing: Promise<void> | null = null;
/** Un score ajouté pendant un envoi : l'envoi en cours refait un tour à la fin. */
let again = false;
/** Délai maximal d'un envoi : sur un réseau faible, une requête peut ne jamais répondre. */
const SEND_TIMEOUT_MS = 10_000;

/** Code d'erreur Postgres du corps d'une réponse en erreur (`23514`…), s'il y en a un. */
async function errorCode(response: Response): Promise<string | undefined> {
  try {
    const body = (await response.json()) as { code?: unknown };
    return typeof body.code === 'string' ? body.code : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Envoie la file, un score à la fois. Un seul envoi en cours à la fois (un score ajouté pendant
 * ce temps part au tour suivant du même envoi) ; un score refusé pour de bon est retiré ; un
 * score refusé par la règle du groupe reste et on passe au suivant ; une coupure ou une panne
 * du serveur arrête l'envoi, le reste attend.
 */
export function flushScores(
  config: LeagueConfig | null = leagueConfig(),
  store: AppStore = appStore,
  fetchFn: Fetch = fetch,
): Promise<void> {
  if (!config) return Promise.resolve();
  if (flushing) {
    again = true;
    return flushing;
  }
  flushing = (async () => {
    try {
      do {
        again = false;
        if (!(await sendQueue(config, store, fetchFn))) return;
      } while (again);
    } finally {
      flushing = null;
      again = false;
    }
  })();
  return flushing;
}

/** Un tour d'envoi de la file. `false` si l'envoi doit s'arrêter (coupure, panne). */
async function sendQueue(config: LeagueConfig, store: AppStore, fetchFn: Fetch): Promise<boolean> {
  const league = store.getState().league;
  if (!league || league.queue.length === 0) return true;
  const { send, drop } = splitQueue(league.queue, Date.now());
  if (drop.length > 0) {
    save(
      store,
      removeFromQueue(
        current(store),
        drop.map((s) => s.id),
      ),
    );
  }
  for (const score of send) {
    let outcome: ReturnType<typeof sendOutcome>;
    try {
      const response = await fetchFn(`${config.url}/rest/v1/scores`, {
        method: 'POST',
        headers: { ...headers(config), Prefer: 'return=minimal' },
        body: JSON.stringify(toRow(score, league.deviceId)),
        signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
      });
      outcome = sendOutcome(response.status, response.ok ? undefined : await errorCode(response));
    } catch {
      outcome = sendOutcome('network');
    }
    if (outcome === 'stop') return false;
    if (outcome === 'skip') continue;
    save(store, removeFromQueue(current(store), [score.id]));
  }
  return true;
}

/**
 * Envoie la file au lancement, au retour du réseau et au retour de l'appli au premier plan.
 * Rend la fonction qui arrête l'écoute.
 */
export function startScoreSync(): () => void {
  const config = leagueConfig();
  if (!config) return () => {};
  const flush = () => {
    if (navigator.onLine && document.visibilityState === 'visible') void flushScores(config);
  };
  flush();
  window.addEventListener('online', flush);
  document.addEventListener('visibilitychange', flush);
  return () => {
    window.removeEventListener('online', flush);
    document.removeEventListener('visibilitychange', flush);
  };
}
