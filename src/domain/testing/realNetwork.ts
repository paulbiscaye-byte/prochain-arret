// Le vrai public/data/network.json, pour les tests seulement (jamais importé par l'appli).
import data from '../../../public/data/network.json';
import { parseNetwork } from '../network';

export const realNetwork = parseNetwork(data);
