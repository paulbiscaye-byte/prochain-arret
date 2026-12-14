# Les données du réseau

Tout ce que le jeu sait du réseau vient d'**un seul fichier généré** : `public/data/network.json`. Il est produit par un script à partir des données ouvertes d'Île-de-France Mobilités (IDFM) et de quelques fichiers corrigés à la main. **On ne modifie jamais `network.json` à la main**, et aucun fait sur le réseau n'est écrit en dur dans le code.

Les constats de ce document ont été vérifiés sur les données IDFM le 2026-12-02.

## Sources

| Jeu de données (identifiant IDFM) | Ce qu'on y prend | Licence |
|---|---|---|
| `referentiel-des-lignes` | Liste des lignes, mode, statut (`active`, `prochainement active`), **couleurs officielles** (`colourweb_hexa`, `textcolourweb_hexa`), identifiant `id_line` (ex. `C01377` pour la 7) | ODbL |
| `emplacement-des-gares-idf` | Une ligne par couple station × ligne : nom (`nom_gares`), **zone de correspondance** (`id_ref_zdc`, `nom_zdc`), ligne (`idrefligc`, `indice_lig`, `mode`), coordonnées, exploitant, date de mise en service (`date_mise`) | Licence Ouverte 2.0 |
| `offre-horaires-tc-gtfs-idfm` (GTFS) | **Ordre des stations** et embranchements, à partir des séquences d'arrêts des trajets | Licence Mobilité |
| `traces-du-reseau-ferre-idf` | Tracé géographique des lignes, par tronçon entre deux stations (optionnel, pour une carte plus tard) | Licence Ouverte 2.0 |

API (sans clé) : `https://data.iledefrance-mobilites.fr/api/explore/v2.1/catalog/datasets/<identifiant>/`

- Échantillon : `.../records?limit=20&where=mode="METRO"`
- Export complet : `.../exports/json`. La réponse est compressée : utiliser `curl --compressed` ou l'équivalent.
- Le GTFS n'est pas servi par l'API `records` : on télécharge le zip depuis la page du jeu de données (sur le portail IDFM ou sur transport.data.gouv.fr). On note l'URL utilisée dans le script.

## Pièges constatés dans les données

Chaque piège doit être traité par le script **et** couvert par une vérification.

1. **Les indicateurs de terminus sont périmés.** Le champ `termetro` désigne encore Mairie de Montrouge pour la 4 et Olympiades pour la 14, alors que ces lignes ont été prolongées. → On **calcule** les terminus à partir de l'ordre des stations et on ignore ce champ.
2. **Il n'y a pas d'ordre** dans `emplacement-des-gares-idf`. → L'ordre vient du GTFS, ou à défaut d'un fichier manuel (voir plus bas).
3. **Les noms sont irréguliers.**
   - Espaces invisibles (U+200B) : « Aéroport d’Orly​ », « Hôpital Bicêtre​ ».
   - Apostrophes ’ et ' mélangées.
   - Séparateurs variés : « Villejuif - Louis Aragon », « Massy – Palaiseau », « Charenton-Écoles ».
   - Des fautes dans `nom_zdc` (« Pyrenées »), et des noms fusionnés (« Buzenval / Avron » désigne deux zones différentes, l'une pour la 2 et l'autre pour la 9).

   → On affiche `nom_gares` après normalisation, et on applique `data/overrides/noms.json` pour les noms d'affichage choisis.
4. **Les stations reliées par un couloir sont des zones distinctes.** Châtelet (zone 71264, métro) et Châtelet – Les Halles (zone 474151, RER) sont séparées. La proximité ne suffit pas à les rapprocher : beaucoup de stations à moins de 300 m ne sont **pas** reliées (Jaurès et Stalingrad, Pigalle et Abbesses…). → Liste manuelle `couloirs.json`.
5. **Des lignes ouvrent pendant la vie du projet.** La ligne 18 (Massy – Palaiseau ↔ Christ de Saclay, 4 stations) figure dans les gares avec une mise en service au 2026-12-01, mais avec le statut « prochainement active » dans le référentiel. → Inclusion pilotée par configuration (voir ci-dessous).
6. **Le RER A et le RER B sont exploités par la RATP et la SNCF.** Le référentiel les attribue à la SNCF. → Ne jamais filtrer par exploitant, toujours par mode.
7. **Tous les trajets du GTFS ne suivent pas la ligne entière.** Certains sont partiels, certains sautent des stations (travaux : la 2 ne s’arrête pas à Jaurès sur une partie des trajets), et certains partent du milieu de la ligne (un trajet de la 10 part de Porte d’Auteuil). → Voir l’étape 4.

## Lignes incluses

Configuration dans `data/overrides/config.json` :

```json
{
  "modes": { "metro": "base", "rer": "etendu", "tram": "etendu" },
  "inclureProchainementActives": false,
  "lignesForcees": [],
  "lignesExclues": []
}
```

Depuis T5.1 (2026-12-14), `network.json` contient le métro, le RER et le tram. Le choix « + RER et tram » reste grisé dans l'appli jusqu'à T5.2, qui adapte les écrans.

- **Base (réglage « Métro »)** : les lignes de métro au statut `active`. Le 2026-12-02, cela donne 1 à 14, 3bis et 7bis.
- **Étendu (réglage « + RER et tram »)** : on ajoute le RER A à E et les trams T1 à T14.
- On exclut l'Orlyval, le CDG VAL, le câble C1, les Transilien et les TER.
- Une nouvelle ligne entre avec `lignesForcees` (exemple : `"18"` dès que son ouverture est confirmée), puis automatiquement quand le référentiel la passe en `active`.

## Modèle de données (`network.json`)

```ts
type Mode = 'metro' | 'rer' | 'tram';
type Scope = 'base' | 'etendu';

interface Network {
  version: string;        // date de génération, ex. "2026-12-02"
  sources: { id: string; licence: string; modifie: string }[];
  lines: Line[];
  stations: Station[];
}

interface Line {
  id: string;             // identifiant stable : "M7", "M3bis", "RA", "T3a"
  mode: Mode;
  scope: Scope;
  label: string;          // affiché dans la pastille : "7", "3bis", "A", "T3a"
  color: string;          // "#ff82b4" (colourweb_hexa)
  textColor: string;      // "#000000" (textcolourweb_hexa)
  idfmId: string;         // "C01377"
  stationIds: string[];   // stations distinctes, dans l'ordre de la première branche puis des suivantes
  terminus: string[];     // calculés, jamais repris de termetro
  paths: string[][];      // un chemin par paire de terminus, dans un sens de référence
  oneWay?: { stationIds: string[]; towards: string }[]; // stations desservies dans un seul sens
  formerTerminus?: { stationId: string; until: number }[]; // anciens-terminus.json (leurres de Q1)
}

interface Station {
  id: string;             // slug stable : "chatelet", "villejuif-louis-aragon"
  name: string;           // affichage : "Villejuif – Louis Aragon"
  aliases: string[];      // entrées acceptées, déjà normalisées
  lineIds: string[];      // lignes qui s'arrêtent ici (même zone de correspondance)
  walkLinks: string[];    // stations reliées par un couloir (couloirs.json)
  lat: number; lon: number;
  zdc: number;            // id_ref_zdc d'origine
}
```

**Embranchements avec `paths`.** La 7 a deux chemins : La Courneuve → Villejuif – Louis Aragon et La Courneuve → Mairie d'Ivry. Le plan de ligne trouve le **préfixe commun** (jusqu'à Maison Blanche) et dessine la fourche après. Même principe pour la 13 (fourche à La Fourche) et plus tard pour les RER.

**Boucles avec `oneWay`.**
- 7bis : Place des Fêtes n'est desservie que vers Pré-Saint-Gervais, et Danube que vers Louis Blanc.
- 10 (boucle d'Auteuil) : Église d'Auteuil, Michel-Ange – Auteuil et Porte d'Auteuil vers Boulogne ; Michel-Ange – Molitor, Chardon-Lagache et Mirabeau vers Gare d'Austerlitz.

**Identifiants stables.** Le slug d'une station est dérivé du nom normalisé, **avant** `noms.json` (corriger un nom d'affichage ne change donc pas le slug), et ne doit plus changer, car la progression des joueurs y est attachée. En cas de renommage, on ajoute l'ancien slug dans `data/overrides/slugs.json` pour migrer la progression.

## Le script de construction

`npm run data:build` exécute `scripts/build-network.ts` (Node, TypeScript) :

1. **Télécharger** les sources dans `data/raw/` (ignoré par git), avec un cache : on ne retélécharge que si on passe `--refresh`.
2. **Lignes** : filtrer le référentiel selon `config.json` et lire les couleurs. Si le texte de la pastille (`textcolourweb_hexa`) a un contraste inférieur à 4,5 avec le fond (AA, design.md), le script prend le noir ou le blanc, celui qui contraste le mieux, et le signale dans les avertissements du rapport (T5.2 : le blanc officiel est trop pâle sur le RER A et le T6 `#ff1400`, le RER B et le T9 `#3c91dc`, le T14 `#00a092`).
3. **Stations** :
   - regrouper les lignes de `emplacement-des-gares-idf` par `id_ref_zdc`, pour les modes retenus ;
   - une zone = une station, avec `lineIds` = ses lignes ;
   - normaliser les noms (NFC, caractères invisibles retirés, apostrophe ’, « - » et « – » espacés écrits « – ») et appliquer `noms.json` ;
   - si les lignes d’une zone n’écrivent pas le nom pareil, garder le plus fréquent, en lisant d’abord celles du métro (ajouter le RER ne renomme donc aucune station) ;
   - la position est la moyenne des quais du premier mode présent (métro, puis RER, puis tram) : ajouter le RER et le tram ne déplace aucune station du métro ;
   - **deux zones au même nom** (même slug) : à moins de 500 m l'une de l'autre, elles forment **une seule station** (Aéroport d'Orly : la 14 et le T7 sont deux zones à 450 m) ; plus loin, ce sont deux gares différentes et le build échoue tant que `homonymes.json` ne leur donne pas des noms distincts (Malesherbes et Saint-Fargeau, gares du RER D homonymes de stations du métro).
4. **Ordre et embranchements** :
   - **Méthode principale (GTFS)** : pour chaque ligne (route GTFS `IDFM:<id_line>`), extraire les séquences de stations distinctes de tous les trajets.
     - Rattacher chaque arrêt GTFS à une zone par identifiant si possible (son arrêt parent porte le numéro de la zone, `IDFM:71264`), sinon par nom normalisé et distance inférieure à 300 m.
     - Au RER et au tram, un trajet qui dessert un arrêt non rattaché, ou une station qui n'est pas de sa ligne, est un trajet **dévié** (travaux : des RER E passent par Vaires – Torcy) : il est écarté, et le rapport le signale dans ses avertissements. Au métro, un tel arrêt fait **échouer** le build. Une station que plus aucun trajet ne dessert fait toujours échouer le build (dernière règle de cette étape).
     - Garder les séquences maximales : une séquence est écartée si ses stations se retrouvent toutes, dans le même ordre, dans une autre (même avec des trous).
     - Écarter aussi celles qui commencent ou finissent au milieu d’une autre : ce ne sont pas des terminus. Exception : si une station n'est plus desservie par aucune séquence gardée, on reprend la plus longue séquence qui la dessert (RER C : la branche par Ablon finit à Juvisy, gare traversée par d'autres trains).
     - Les terminus sont les extrémités des séquences restantes, et `paths` contient un chemin par paire de terminus reliée. Au métro et au tram, il faut exactement une séquence par sens, sinon le build échoue ; les deux sens donnent un chemin et les tronçons à sens unique.
     - **RER** (trains directs, réseau maillé) : on remet d'abord dans chaque séquence les gares qu'un train direct saute. Deux arrêts consécutifs d'un trajet sont un « saut » si un autre trajet dessert des gares entre les deux par un chemin au plus 1,5 fois plus long (pas par une autre branche) ; chaque saut est remplacé par le plus court chemin sans saut. Puis un chemin contenu dans un autre (un omnibus qui s'arrête avant le bout) est écarté. Au RER, chaque séquence distincte est un chemin et il n'y a jamais de sens unique. Les terminus ainsi trouvés (8 pour le RER D) sont relus par Paul dans `data/rapport.md`.
     - **Sens de référence** : avec une fourche, les chemins partent du terminus commun (La Courneuve sur la 7). Sinon, de l’ouest vers l’est, ou du nord vers le sud si la ligne est plutôt nord-sud. Les branches sont rangées d’ouest en est, comme les colonnes du plan de ligne.
     - **`oneWay`** : les suites de stations que l’autre sens ne dessert pas, écrites dans l’ordre de passage ; `towards` est le terminus vers lequel on roule.
     - **`stationIds`** : le premier chemin, puis les stations nouvelles des suivants. Dans une boucle, entre deux stations communes, celles du sens de référence viennent avant celles du retour (7bis : … Botzaris, Place des Fêtes, Danube, Pré-Saint-Gervais).
     - L’ensemble obtenu doit être égal à l’ensemble des stations de la ligne (étape 3), sinon le build échoue.
   - **Méthode de secours** (si le GTFS résiste plus d'une session) : un fichier manuel `data/overrides/ordre.json` avec, par ligne, la liste ordonnée des stations de chaque chemin. Pour un projet perso, c'est acceptable : le métro change peu. Les vérifications ci-dessous garantissent qu'il ne manque ni ne déborde aucune station.
5. **Couloirs** : appliquer `couloirs.json`, qui remplit `walkLinks` dans les deux sens. Ranger aussi `anciens-terminus.json` dans `formerTerminus` de chaque ligne.
6. **Alias** : générer les parties de noms composés, normalisées, et ajouter `alias.json` (règle dans [jeux.md](jeux.md#5-la-ligne-phase-4), Alias). La normalisation est celle du jeu, `src/domain/normalize.ts`, partagée par le script. Une partie n'est gardée que si **aucune autre station du réseau** ne la contient dans son nom : le jeu reconnaît une saisie parmi tout le périmètre (Terminus en Saisie), et « auteuil » ne doit pas désigner Michel-Ange – Auteuil alors qu'il existe Porte d'Auteuil.
7. **Écrire** `public/data/network.json`, sans indentation, plus un rapport lisible `data/rapport.md` : nombre de stations par ligne, terminus, embranchements, avertissements.

`npm run data:check` exécute `scripts/check-network.ts` et **échoue** à la moindre erreur. Il est lancé automatiquement à la fin de `data:build` et dans les tests.

## Vérifications

### Vérités sur le réseau (métro, au 2026-12-02)

| Vérification | Attendu |
|---|---|
| Lignes en périmètre de base | 16 : 1 à 14, 3bis, 7bis |
| Ligne 7 | 38 stations. Terminus : La Courneuve – 8 Mai 1945, Villejuif – Louis Aragon, Mairie d'Ivry. Fourche après Maison Blanche. |
| Ligne 13 | 32 stations. Terminus : Châtillon – Montrouge, Saint-Denis – Université, Asnières – Gennevilliers – Les Courtilles. Fourche après La Fourche. |
| Ligne 4 | Terminus : Porte de Clignancourt, Bagneux – Lucie Aubrac. **Pas** Mairie de Montrouge. |
| Ligne 14 | 21 stations. Terminus : Saint-Denis Pleyel, Aéroport d'Orly. **Pas** Olympiades. |
| Ligne 11 | 19 stations. Terminus : Châtelet, Rosny – Bois-Perrier. |
| Ligne 3bis | 4 stations : Gambetta ↔ Porte des Lilas. |
| Sens unique | Seulement la 7bis et la 10 (voir Boucles) |
| Châtelet | Lignes 1, 4, 7, 11, 14 |
| République | Lignes 3, 5, 8, 9, 11 |
| Montparnasse – Bienvenüe | Lignes 4, 6, 12, 13 |
| Saint-Lazare | Lignes 3, 12, 13, 14 |
| Nation | Lignes 1, 2, 6, 9. Terminus de la 2 et de la 6. |
| Lignes 4 et 12 | Se croisent à Marcadet – Poissonniers et à Montparnasse – Bienvenüe |

Vérités ajoutées en T5.1 (RER et tram, au 2026-12-14) :

| Vérification | Attendu |
|---|---|
| Lignes du périmètre étendu | 20 : RER A à E, T1, T2, T3a, T3b, T4 à T14 |
| RER A | Terminus : Poissy, Cergy Le Haut, Saint-Germain-en-Laye, Boissy-Saint-Léger, Marne-la-Vallée – Chessy |
| RER B | Terminus : Aéroport Charles de Gaulle 2 TGV, Mitry – Claye, Robinson, Saint-Rémy-lès-Chevreuse |
| RER E | Terminus : Nanterre – La Folie, Chelles – Gournay, Tournan. Fourche après Noisy-le-Sec. |
| RER C | Fourche après Brétigny (Dourdan – La Forêt et Saint-Martin-d'Étampes) |
| T3a, T3b | Pont du Garigliano ↔ Porte de Vincennes, Porte Dauphine ↔ Porte de Vincennes |
| T4, T8 | Fourche après Gargan, après Delaunay-Belleville |
| Nation | Lignes 1, 2, 6, 9 et RER A |
| Châtelet – Les Halles | RER A, B et D |
| Gare du Nord | Lignes 4, 5, RER B et D |
| La Défense | Ligne 1, RER A et E, T2 |
| Aéroport d'Orly | Ligne 14 et T7 (deux zones réunies) |

Nombre de stations par ligne dans `emplacement-des-gares-idf` (2026-10) : 1 : 25 · 2 : 25 · 3 : 25 · 3bis : 4 · 4 : 29 · 5 : 22 · 6 : 28 · 7 : 38 · 7bis : 8 · 8 : 38 · 9 : 37 · 10 : 23 · 11 : 19 · 12 : 31 · 13 : 32 · 14 : 21.

Ces vérités sont écrites dans `scripts/check-network.ts` : c'est là qu'on les complète.

### Vérifications de structure

- Chaque station a au moins une ligne, et chaque ligne au moins 2 terminus.
- Pour chaque ligne, l'ensemble des stations ordonnées est **égal** à l'ensemble des stations de cette ligne dans `emplacement-des-gares-idf` : aucune ne manque, aucune n'est en trop. Le build le vérifie sur les sources ; `data:check`, qui n'a que `network.json`, vérifie que `stationIds`, les stations qui citent la ligne et les chemins (plus les stations de `oneWay`, absentes du sens de référence) donnent le même ensemble.
- Deux stations consécutives d'un chemin sont à moins de 6 km l'une de l'autre (12 km au RER : Creil → Chantilly – Gouvieux fait 8,6 km). Ça détecte les erreurs d'ordre grossières.
- Les chemins d'une même ligne sont connexes.
- Aucun nom ne contient de caractère invisible, et tous sont en Unicode NFC.
- Les slugs sont uniques, et aucun slug présent dans la version précédente (celle du dernier commit, lue avec git) ne disparaît sans entrée dans `slugs.json`.
- Les alias sont uniques au sein d'une ligne (et même sur tout le réseau, noms compris).
- Tous les identifiants de `couloirs.json`, `alias.json`, `noms.json` et `anciens-terminus.json` existent dans le réseau.
- Un ancien terminus est encore une station de sa ligne, mais plus un terminus. Les couloirs vont dans les deux sens.
- `network.json` fait moins de 60 Ko compressé (gzip).

## Fichiers corrigés à la main (`data/overrides/`)

| Fichier | Contenu |
|---|---|
| `config.json` | Lignes incluses (voir plus haut) |
| `noms.json` | `{ "slug": "Nom d'affichage" }` quand le nom normalisé ne convient pas. Sert surtout aux noms composés qu'IDFM écrit avec un trait d'union collé ou sans séparateur (« Marcadet-Poissonniers » donne « Marcadet – Poissonniers ») |
| `alias.json` | `{ "slug": ["alias", …] }` : surnoms courants (« montparnasse », « cdg etoile ») |
| `couloirs.json` | Paires de stations reliées par un couloir : `[["gare-du-nord", "la-chapelle"], …]` |
| `anciens-terminus.json` | `{ "M11": [{ "station": "mairie-des-lilas", "jusqua": 2024 }] }` : leurres et anecdotes de Q1 |
| `slugs.json` | Anciens slugs → nouveaux slugs |
| `homonymes.json` | `{ "id_ref_zdc": "Nom" }` : nom d'origine (donc slug) d'une gare qui porte le nom d'une autre, loin d'elle. Le département est ajouté entre parenthèses : « Malesherbes (Loiret) ». |
| `ordre.json` | Seulement si on utilise la méthode de secours |

### Correspondances et couloirs

Liste de départ, **à confirmer** avec le fichier `transfers.txt` du GTFS ou le plan officiel avant d'être ajoutée :

- Châtelet ↔ Châtelet – Les Halles ↔ Les Halles (vérifié : zones distinctes)
- Opéra ↔ Auber ↔ Havre-Caumartin ↔ Haussmann – Saint-Lazare ↔ Saint-Lazare ↔ Saint-Augustin
- Gare du Nord ↔ Magenta ↔ La Chapelle
- Cluny – La Sorbonne ↔ Saint-Michel Notre-Dame
- Saint-Denis Pleyel ↔ Stade de France – Saint-Denis
- Bir-Hakeim ↔ Champ de Mars – Tour Eiffel
- Javel – André Citroën ↔ Javel
- Nanterre Préfecture ↔ Nanterre – La Folie

Vérification faite en T1.3 (2026-12-12), avec les correspondances du GTFS entre quais de métro et de RER :

- `transfers.txt` liste aussi de simples trajets à pied dans la rue (Jaurès ↔ Stalingrad, Pigalle ↔ Abbesses). Il **confirme** une entrée de la liste, mais n'en ajoute pas. Seuls les couloirs directs entre deux stations du réseau sont retenus : Havre – Caumartin ↔ Saint-Lazare l'est (`transfers.txt` le donne), Opéra ↔ Havre – Caumartin et Châtelet ↔ Les Halles ne le sont pas (ils passent par Auber et par Châtelet – Les Halles, ajoutées en T5.1).
- Saint-Michel Notre-Dame (RER B et C) est dans la même zone que Saint-Michel (ligne 4), et Javel (RER C) dans celle de Javel – André Citroën : il n'y faut pas de couloir.
- Retenues pour le métro : Gare du Nord ↔ La Chapelle, Havre – Caumartin ↔ Saint-Lazare, Saint-Augustin ↔ Saint-Lazare, Cluny – La Sorbonne ↔ Saint-Michel.
- Les entrées qui passent par une gare du RER seulement (Châtelet – Les Halles, Auber, Haussmann – Saint-Lazare, Magenta, Stade de France – Saint-Denis, Champ de Mars – Tour Eiffel, Nanterre) attendent T5.1 : leurs stations n'existent pas encore dans le réseau. Toutes sont confirmées par `transfers.txt`, sauf Magenta ↔ La Chapelle, qui passe par Gare du Nord.

Ajoutées en T5.1, toutes confirmées par `transfers.txt` : Châtelet ↔ Châtelet – Les Halles ↔ Les Halles, Opéra ↔ Auber, Auber ↔ Havre – Caumartin, Auber ↔ Haussmann – Saint-Lazare, Haussmann – Saint-Lazare ↔ Havre – Caumartin, Haussmann – Saint-Lazare ↔ Saint-Lazare, Gare du Nord ↔ Magenta, Bir-Hakeim ↔ Champ de Mars, Nanterre – Préfecture ↔ Nanterre – La Folie, Saint-Denis Pleyel ↔ Stade de France – Saint-Denis. Écartées, car elles passent par une autre gare : Opéra ↔ Havre – Caumartin et Auber ↔ Saint-Lazare.

Rappel de la règle de jeu : un couloir rend une ligne **acceptée** mais jamais **exigée** (voir [jeux.md](jeux.md#règle-des-correspondances)).

### Anciens terminus (leurres de Q1)

Liste de départ, **chaque entrée est à vérifier** (année comprise) avant d'être ajoutée. Les 13 entrées ci-dessous sont dans `anciens-terminus.json` depuis T1.3 (dates des prolongements connues, stations toutes présentes sur leur ligne) :

| Ligne | Ancien terminus | Jusqu'en |
|---|---|---|
| 1 | Pont de Neuilly | 1992 |
| 4 | Porte d'Orléans | 2013 |
| 4 | Mairie de Montrouge | 2022 |
| 5 | Église de Pantin | 1985 |
| 7 | Fort d'Aubervilliers | 1987 |
| 8 | Créteil – Préfecture | 2011 |
| 11 | Mairie des Lilas | 2024 |
| 12 | Porte de la Chapelle | 2012 |
| 12 | Front Populaire | 2022 |
| 13 | Gabriel Péri | 2008 |
| 14 | Saint-Lazare | 2020 |
| 14 | Mairie de Saint-Ouen | 2024 |
| 14 | Olympiades | 2024 |

## Mise à jour

- Relancer `npm run data:build -- --refresh` quand une ligne ouvre ou est prolongée : la ligne 18 en ce moment, puis les lignes 15, 16 et 17 du Grand Paris Express. Le GTFS pèse environ 170 Mo ; le script le lit avec la commande `unzip`.
- Le GTFS couvre les semaines à venir : des travaux peuvent le déformer. Une station fermée pendant toute la période fait échouer le build ; fermée dans un seul sens, elle apparaît à tort en sens unique. Le script affiche les lignes concernées : seules la 7bis et la 10 doivent porter la mention.
- Lire `data/rapport.md`, compléter les vérités du tableau, puis valider (commit) le nouveau `network.json`.
- La version des données s'affiche dans « À propos ».

## Licences et crédits

La page « À propos » affiche :

> Données : Île-de-France Mobilités (référentiel des lignes sous licence ODbL, gares et tracés sous Licence Ouverte 2.0, horaires GTFS sous Licence Mobilité). Ce jeu n'est ni affilié ni approuvé par Île-de-France Mobilités ou la RATP.

`network.json` est une base dérivée du référentiel ODbL : elle est donc elle-même sous **ODbL**. On le mentionne dans le README et dans « À propos ».
