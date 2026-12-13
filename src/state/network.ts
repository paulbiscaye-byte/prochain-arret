// Chargement du réseau dans l'appli : un seul téléchargement, partagé par tous les écrans.
import { useEffect, useState } from 'react';
import { loadNetwork, type NetworkIndex } from '../domain/network';

let pending: Promise<NetworkIndex> | null = null;

async function downloadJson(url: string): Promise<unknown> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} : erreur ${response.status}`);
  return response.json();
}

/** Lance le téléchargement une seule fois ; un échec permet de réessayer plus tard. */
export function fetchNetwork(): Promise<NetworkIndex> {
  if (!pending) {
    pending = loadNetwork(downloadJson);
    pending.catch(() => {
      pending = null;
    });
  }
  return pending;
}

export type NetworkState =
  { status: 'loading' } | { status: 'ready'; network: NetworkIndex } | { status: 'error' };

export function useNetwork(): NetworkState {
  const [state, setState] = useState<NetworkState>({ status: 'loading' });
  useEffect(() => {
    let active = true;
    fetchNetwork().then(
      (network) => active && setState({ status: 'ready', network }),
      () => active && setState({ status: 'error' }),
    );
    return () => {
      active = false;
    };
  }, []);
  return state;
}
