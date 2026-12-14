# Design

Référence visuelle : [maquette.html](maquette.html), qui est aussi publiée en artifact. Elle fait foi pour les proportions, les couleurs et les états. Ce document en donne les règles et décrit ce qu'elle ne montre pas.

## Intention

**La signalétique parisienne, dans un jeu.** On reprend ce qui la rend reconnaissable :

- les **pastilles de ligne** colorées et numérotées ;
- les **plaques de station** émaillées bleu profond, avec un filet blanc ;
- le **plan de ligne** au-dessus des portes des rames.

Le reste est blanc, bleu nuit et gris bleuté, pour que les couleurs des lignes soient les seules couleurs vives. C'est simple, lisible debout dans une rame, et agréable.

**À ne pas copier** : le logo RATP ou IDFM, la police Parisine (propriétaire), le plan officiel du métro. On s'en inspire avec nos propres dessins et une police libre.

## Thèmes : Jour et Nuit

- **Jour** (par défaut) : fond blanc, encre bleu nuit.
- **Nuit** (option) : fond bleu nuit profond, encre presque blanche.
- **Réglage** dans Réglages : `Jour` (par défaut) · `Nuit` · `Automatique` (suit le réglage du téléphone).
- **Pas de bascule sur l'accueil** : le thème se change seulement dans les Réglages (choix de Paul, 2026-12-13 : la place libérée en haut à droite de l'accueil va à la série). Le petit bouton lune/soleil (`ThemeToggle`) ne sert plus qu'à la page de démonstration `/dev/composants`.
- **Mise en œuvre** :
  - attribut `data-theme="jour|nuit"` sur `<html>`, qui fixe `color-scheme: light|dark` ;
  - tous les jetons de couleur sont définis une seule fois avec `light-dark()` ;
  - en mode `Automatique`, on ne pose pas d'attribut et `color-scheme: light dark` laisse le téléphone décider.
- La couleur de la barre du navigateur (`<meta name="theme-color">`) suit le thème : `#ffffff` le jour, `#0b1330` la nuit.
- Les couleurs des lignes et la plaque de station sont **identiques** dans les deux thèmes, comme des objets physiques.

## Jetons de couleur

| Jeton | Jour | Nuit | Usage |
|---|---|---|---|
| `--bg` | `#ffffff` | `#0b1330` | Fond des écrans |
| `--surface` | `#f0f2f8` | `#152049` | Cartes, panneau d'explication, cases vides |
| `--ink` | `#0d1430` | `#eef1fa` | Texte principal |
| `--muted` | `#566080` | `#a3acc9` | Texte secondaire |
| `--edge` | `#d3d8e6` | `#2b3768` | Filets, contours, points non maîtrisés |
| `--sel` / `--selink` | `#16245c` / `#ffffff` | `#e9edf9` / `#0b1330` | Option sélectionnée, bouton principal |
| `--ok` | `#11804a` | `#52d390` | Juste |
| `--ko` | `#c42034` | `#ff7480` | Faux, oublié |
| `--plate` | `#1a2b66` | identique | Plaque de station, bandeaux de marque |
| `--scrim` | `#0d1430` à 45 % | `#000000` à 60 % | Voile derrière une feuille (`Sheet`) |
| `--shadow` | `#0a1028` à 25 % | `#000000` à 40 % | Ombre courte de la plaque, segment choisi |

La plaque utilise un dégradé vertical très léger, de `#22377a` à `#16255a`, pour l'effet émaillé. Dans `tokens.css`, ces deux couleurs sont `--plate-top` et `--plate-bottom`, et le blanc du filet et des lettres est `--plate-ink`.

### Couleurs des lignes

Dans l'appli, les couleurs viennent **toujours** de `network.json`, jamais du code. Le tableau ci-dessous sert de référence (référentiel IDFM au 2026-12-02, texte noir ou blanc selon `textcolourweb_hexa`).

| Métro | Fond | Texte | | Métro | Fond | Texte |
|---|---|---|---|---|---|---|
| 1 | `#ffbe00` | noir | | 8 | `#d282be` | noir |
| 2 | `#0055c8` | blanc | | 9 | `#d2d200` | noir |
| 3 | `#6e6e00` | blanc | | 10 | `#dc9600` | noir |
| 3bis | `#82c8e6` | noir | | 11 | `#6e491e` | blanc |
| 4 | `#a0006e` | blanc | | 12 | `#00643c` | blanc |
| 5 | `#ff5a00` | noir | | 13 | `#82c8e6` | noir |
| 6 | `#82dc73` | noir | | 14 | `#640082` | blanc |
| 7 | `#ff82b4` | noir | | 18 | `#00a092` | blanc |
| 7bis | `#82dc73` | noir | | | | |

RER :
- A `#ff1400` (noir) · B `#3c91dc` (noir) · C `#ffbe00` (noir) · D `#00643c` (blanc) · E `#a0006e` (blanc).

Tram :
- T1 `#0055c8` · T2 `#a0006e` · T3a `#ff5a00` · T3b `#00643c` · T4 `#dc9600` · T5 `#640082` · T6 `#ff1400` · T7 `#6e491e`
- T8 `#6e6e00` · T9 `#3c91dc` · T10 `#6e6e00` · T11 `#ff5a00` · T12 `#a50034` · T13 `#8d653d` · T14 `#00a092`

Le texte des pastilles vient des données IDFM, sauf s'il contraste moins de 4,5 avec le fond : le script de données prend alors le noir (RER A et B, T6, T9 et T14 : IDFM les écrit en blanc). Voir donnees.md, étape 2.

**Attention** : plusieurs lignes partagent une couleur (3bis et 13, 6 et 7bis, RER C et métro 1…). La couleur ne suffit jamais : le numéro est **toujours** écrit.

## Typographie

Deux familles libres (Google Fonts), **hébergées avec l'appli** via `@fontsource` pour marcher hors ligne :

- **Barlow Semi Condensed** (500, 600, 700) : titres, questions, noms de station, boutons, pastilles. Étroite, elle fait tenir les noms longs.
- **Barlow** (400, 500, 600) : texte courant, explications, légendes.

| Rôle | Police | Taille / interligne |
|---|---|---|
| Chiffre clé (« 48 % ») | Semi Condensed 700, −0,02em | 44 / 1 |
| Plaque de station | Semi Condensed 500, +0,01em | 32 / 1,05 |
| Question | Semi Condensed 700 | 28 / 1,1 |
| Titre de l'appli, titre d'écran | Semi Condensed 700 | 24 / 1 |
| Titre de section, nom de ligne | Semi Condensed 700 | 22 / 1,1 |
| Nom de jeu, bouton principal | Semi Condensed 700 | 18 |
| Option de réponse | Semi Condensed 600 | 17 / 1,15 |
| Texte courant | Barlow 400 à 500 | 16 / 1,5 |
| Texte secondaire, explication | Barlow 400 | 15 / 1,4 |
| Légende, minimum absolu | Barlow 500 à 600 | 13 |

Rien en dessous de 13 px, sauf le « bis » des pastilles, qui fait partie du symbole.

## Formes et espacements

- Grille de 4 px. Marge latérale des écrans : 16 px. Espacement vertical entre blocs : 14 px. Entre options : 8 px.
- Rayons : 12 px pour les options, boutons, plaques et champs ; 14 px pour les cartes de jeu ; 16 à 18 px pour les panneaux ; arrondi complet pour les étiquettes.
- Zones tactiles d'au moins 44 × 44 px. Les options font 48 px de haut et le bouton principal 52 px.
- Ombres : presque aucune. La plaque a une ombre courte, celle d'un objet posé ; le segment choisi d'un `SegmentedControl` a une ombre d'un pixel, comme dans la maquette.

## Composants

| Composant | Règles |
|---|---|
| **LinePill** (pastille) | Disque pour le métro, carré à coins arrondis (24 %) pour le RER, pilule pour le tram (au moins 1,3 fois plus large que haute). Tailles de 16 à 96 px. Texte à 52 % de la taille. « bis » en exposant à 55 %. `aria-label="Ligne 7"`. |
| **StationPlate** (plaque) | Fond `--plate` dégradé, filet blanc de 2,5 px à 7 px du bord (`outline` + `outline-offset` négatif), lettres blanches Semi Condensed 500. Pleine largeur dans un écran de question. Noms longs sur 2 lignes, jamais tronqués. |
| **OptionButton** | États : repos (contour `--edge`), sélectionné (fond `--sel`, ✓), juste, faux, oublié, désactivé. Le texte peut passer sur 2 lignes. |
| **PillGrid** | Grille de 4 colonnes. En mode « + RER et tram », une section par mode (Métro, RER, Tram), chacune sous un titre en Barlow 600 de 13 px `--muted`, 16 px entre sections. Pastille choisie avant validation : anneau plein `--sel` et pastille ✓ `--sel`. États après validation : trouvée (couleur pleine, pastille verte ✓), oubliée (pointillés `--ko`, pastille « ! »), en trop (opacité 40 %, pastille ✕), hors sujet (opacité 20 %, désaturée). Feuille de lancement de La ligne : le record de la ligne sous la pastille (« 21/38 »), en Semi Condensed 600 de 13 px `--muted`. |
| **AnswerSlots** (mode Saisie) | Une case par réponse attendue : pointillés et libellé gris « Terminus 2 » tant qu'elle est vide, contour et fond verts avec ✓ une fois trouvée. |
| **TextAnswerField** | Champ de 48 px, contour `--sel` de 2 px. `autocapitalize="none"`, `autocorrect="off"`, `spellcheck="false"`, `autocomplete="off"`, `enterkeyhint="go"`. Toujours visible au-dessus du clavier (voir plus bas). |
| **AttemptNotice** | Bandeau `--ko` à 10 % : raison de l'erreur, nombre d'erreurs, lien « Passer ». |
| **LineDiagram** (plan de ligne) | Voir ci-dessous. |
| **ProgressMap** | Une rangée par ligne de 38 colonnes de points (le maximum du métro) et 3 px entre rangées ; une ligne plus longue (RER) passe sur plusieurs rangées de 38. Point coloré si la station est maîtrisée, `--edge` sinon. |
| **QuizBar** | ✕ pour quitter, 10 segments (vert juste, rouge faux, moitié vert moitié rouge presque, encre pour la question en cours, `--edge` à venir), points. Pour Quiz express, une barre de temps de 6 px qui se vide à la place des segments, et les secondes restantes (« 42 s », `--muted`) avant les points. |
| **FeedbackPanel** | Fond `--surface` collé en bas, titre (« Juste ! », « Presque : 4 sur 5 », « Raté »), phrase d'explication, bouton « Question suivante ». |
| **GameCard** | Tuile d'icône de 44 px (petit dessin aux couleurs des lignes), nom, une ligne de description, étiquette de niveau. |
| **SegmentedControl** | Réseau (« Métro » / « + RER et tram »), Réponses (« Choix » / « Saisie »), Thème. |
| **UpdateBanner** | Bandeau `--sel` collé en bas, au-dessus du contenu : « Nouvelle version disponible », bouton « Recharger » (fond `--selink`) et ✕ « Plus tard ». Il laisse de la place sous le contenu et s'annonce par `Announcer`. Jamais pendant une partie ni sur son écran de fin (choix fait en T3.4, faute de règle). |

### Plan de ligne

- **Trait** : vertical de 6 px, couleur de la ligne, à 11 px du bord gauche.
- **Stations** : cercle blanc (`--bg`) de 14 px avec un contour de 3 px de la couleur de la ligne. Les terminus ont un cercle de 18 px contourné d'encre, et le trait s'arrête au centre.
- **Nom** : à 34 px du bord, Semi Condensed 500 en 15 px (14 px dans les colonnes d'embranchement).
- **Station pas encore trouvée** : barre `--surface` de 12 px de haut, en pointillés `--edge`. Sa largeur varie de 55 à 85 % selon la longueur du vrai nom, ce qui donne un indice discret.
- **Station qui vient d'être trouvée** : fond de la couleur de la ligne à 24 % pendant 1,5 s. À droite, « tapé « … » ✓ » si l'entrée a été corrigée.
- **Embranchement** : le trait part à angle droit avec un coin arrondi de 14 px, puis deux colonnes de même largeur.
- **Boucle (7bis, 10)** : les stations à sens unique sont sur une petite boucle à droite du trait, avec une flèche de sens. Dessin (T4.3) : le trait se sépare comme pour une fourche ; à gauche, sur le trait, le côté décrit par `paths` ; à droite, l'autre côté (`oneWay`), dans l'ordre de l'écran ; une flèche ↓ ou ↑ en haut de chaque colonne, lue « Sens unique vers … » ; puis les deux colonnes se rejoignent, avec le même coin arrondi, à l'envers.
- **Arborescence (RER A à D, T5.2)** : plus de deux branches, ou des chemins qui se séparent puis se retrouvent, ne tiennent pas en colonnes sur 360 px. Le plan suit alors le plus long chemin de haut en bas ; chaque autre branche est dessinée **en retrait de 24 px, juste sous sa gare d'embranchement**, reliée au trait par le même coude arrondi de 14 px, et le trait principal continue à gauche. Une branche qui retrouve la ligne (RER D par Évry, ou vers Melun) finit par « ↳ rejoint Corbeil-Essonnes » en `--muted` 13 px (« ↳ rejoint la ligne plus loin » tant que cette gare n'est pas trouvée, dans La ligne). Au RER, un terminus peut être une gare de passage (Juvisy, Gare de Lyon) : son cercle est celui d'un terminus, mais le trait continue.
- **Mise en page** : calculée par `src/domain/lineLayout.ts` (testée) : tronc commun puis fourche, branches qui se rejoignent, boucle, ou arborescence. Le plan défile dans sa propre boîte ; la ligne « ↑ … plus haut » est posée par-dessus, en haut, et n'apparaît que si des stations sont cachées au-dessus.
- **Hors écran** : une ligne en pointillés « ↑ 24 stations plus haut, 14 trouvées ». Le plan défile pour montrer la dernière station trouvée.

### Champ de saisie et clavier

La maquette dessine un clavier pour montrer la place qu'il prend. Dans l'appli, c'est le clavier du téléphone.

- On suit `window.visualViewport` (événement `resize`) pour garder le champ et la question visibles au-dessus du clavier, surtout sur iOS.
- Le champ garde le focus entre deux réponses : le clavier ne se ferme pas.

## Écrans

| Écran | Référence |
|---|---|
| Accueil | Maquette 1, plus la plaque du Défi du jour (ci-dessous) |
| Partie, mode Choix | Maquettes 2 (en cours) et 3 (après validation) |
| Partie, mode Saisie | Maquette 2 bis |
| La ligne | Maquette 4 |
| Lancement d'un jeu | À dessiner. Feuille qui monte du bas : nom, description, record, réglages du jeu (Réponses Choix ou Saisie ; choix de la ligne pour Focus ligne et La ligne), bouton « Jouer ». Les réglages sont mémorisés par jeu. |
| Fin de partie | Dessinée en T3.3 (`ResultsScreen`, même adresse que la partie) : nom du jeu, score en très grand (« 7,5 / 10 »), badge « Nouveau record » (fond `--ok`), série, puis « À revoir » : chaque question ratée ou « presque », avec sa pastille ou sa plaque, son intitulé et la phrase d'explication complète (« Aucune erreur » sinon). Boutons « Rejouer » (principal), « Partager » et « Accueil » ; pour le Défi du jour, pas de « Rejouer » et « Partager » devient le bouton principal ; Quiz express : le score est « 12 » en grand avec « bonnes réponses » dessous, et « Tes réponses » liste toutes les questions avec leur résultat écrit. Après une copie : « Résultat copié. Colle-le dans un message. » |
| Réglages et À propos | Liste simple (`/reglages`) : Réseau, Thème (Jour, Nuit, Automatique), Vibrations (Activées, Coupées), Classement entre amis (seulement si Supabase est configuré, voir architecture.md : pseudo, puis « Créer un groupe » ou « Rejoindre un groupe » avec un code ; dans un groupe, le code en grand, « Partager le code », le nombre de scores en attente d'envoi et « Quitter le groupe » avec confirmation dans la page), Ta progression (Exporter, Importer, Réinitialiser, avec confirmation dans la page), lien vers À propos (`/a-propos` : crédits, licences, versions de l'appli et des données). On y va par le lien « Réglages et À propos » en bas de l'accueil. |

**Plaque du Défi du jour** (accueil, variante A choisie par Paul) : sous l'en-tête, avant la carte de progression. Même dessin que la `StationPlate` (fond `--plate`, filet blanc de 2,5 px à 7 px du bord), coins de 18 px, texte `--plate-ink`. En haut, en 13 px : « Défi du 14 décembre » (puis « · en cours » ou « · fait »). Au milieu, en Semi Condensed 600 de 20 px : « 5 questions, les mêmes pour tout le monde », ou le score en 36 px avec ses 5 carrés : blancs, de 22 px, avec un signe (✓ en `--plate-ok`, ½ en `--plate`, ✕ en `--plate-ko`, couleurs fixes comme la plaque), et pour les lecteurs d'écran « 3 justes, 1 presque, 1 ratée ». En bas, des boutons de 44 px : principal à fond `--plate-ink` et texte `--plate` (« Jouer le défi », « Reprendre le défi », « Partager »), secondaire à contour blanc (« Revoir »). Une fois fait : « Nouveau défi dans 9 h 12 » en 13 px, recalculé au début de chaque minute (juste aussi les jours de changement d'heure). La plaque a sa propre horloge : restée ouverte après minuit, elle passe au nouveau défi. Le titre est un `h2`. Contour du bouton choisi au clavier : blanc (`--sel` ne se verrait pas sur le bleu). La plaque garde ses couleurs en Jour comme en Nuit.

**Partie de quiz** (choix faits en T3.3, faute de règle, à valider par Paul) :

- une proposition **unique** à toucher (Q2, Q4 en Choix, Q2 en Saisie) : la réponse part au toucher, sans « Valider » ; quand il en faut plusieurs, « Valider · 2 sur 3 » (ou « Valider » pour Q3) ;
- en Saisie, un lien « Passer » reste sous le champ tant qu'aucun bandeau n'est affiché (le bandeau a le sien) ; les entrées inconnues, ambiguës (« Plusieurs stations : … Précise ta réponse. ») ou déjà données s'affichent dans le même bandeau, sans compter comme une erreur ;
- ✕ (ou le bouton retour du téléphone) ouvre une feuille « Quitter ? Cette partie ne sera pas comptée. » avec « Continuer la partie » et « Quitter » ;
- la dernière question se termine par « Voir le résultat » : c'est là que la partie est enregistrée ;
- en Saisie, le champ reste sous le panneau d'explication (« OK pour continuer ») : il garde le focus, le clavier ne se ferme pas, et « OK » passe à la question suivante ;
- pas de vibration pour « presque ».

Les écrans « à dessiner » suivent les mêmes composants. Pas besoin de nouvelle maquette : on valide sur téléphone pendant la phase 3.

## Mouvement

- Durées de 150 à 200 ms, courbe `ease-out`.
- **Juste** : la pastille ou l'option fait une pulsation (1 → 1,06 → 1).
- **Faux** : petit tremblement horizontal (200 ms).
- **La ligne** : le cercle se remplit, puis le nom apparaît en fondu.
- **Vibration** (`navigator.vibrate`, Android seulement) : 15 ms si juste, 2 × 30 ms si faux. Désactivable dans les Réglages.
- Si `prefers-reduced-motion` est activé : aucune animation, et le curseur du champ ne clignote pas (`caret-animation: manual` : Chrome le fait, Safari garde pour l'instant son curseur clignotant, qu'aucune règle CSS ne peut arrêter). L'absence d'animation est vérifiée par le test de bout en bout ; le curseur, à l'œil.

## Accessibilité

- Contraste AA minimum pour tout texte. Sur les pastilles, la couleur du texte vient des données IDFM (remplacée par le noir ou le blanc si elle contraste moins de 4,5, voir plus haut). `src/styles/contrast.test.ts` vérifie les paires texte-fond listées dans le test (à compléter à chaque nouvelle paire), en Jour et en Nuit, et les pastilles de `network.json` ; un signe seul (le ✓ vert d'une proposition trouvée) doit atteindre 3:1.
- Le numéro de ligne est toujours écrit, et les états ne reposent jamais sur la couleur seule (✓, ✕, !, pointillés).
- Annonces pour lecteur d'écran : le panneau d'explication et les retours de saisie sont lus par une région `aria-live="polite"` unique, présente dès le démarrage (`Announcer`), car une région créée déjà remplie n'est presque jamais lue.
- L'appli reste utilisable avec la taille de texte du système agrandie (unités en `rem` pour le texte).

## Rédaction

- On tutoie. Phrases courtes. Pas d'emoji dans l'interface (seulement dans le texte partagé).
- Typographie française :
  - espace insécable avant « ; : ! ? % » et à l'intérieur des guillemets « » ;
  - apostrophe typographique ’ à l'affichage ;
  - nombres décimaux avec une virgule : « 7,5 / 10 ».
- Noms de stations :
  - les parties d'un nom composé sont séparées par « – » entouré d'espaces : « Villejuif – Louis Aragon », « Montparnasse – Bienvenüe » ;
  - le trait d'union reste à l'intérieur d'un nom : « Saint-Lazare », « Pré-Saint-Gervais ».
- Ton des retours :
  - juste : « Juste ! » ;
  - presque : « Presque : 4 sur 5 » ;
  - faux : « Raté ». On ne dit jamais « Mauvaise réponse ».

## Icône et manifeste

- **Icône** : disque bleu plaque avec un filet blanc intérieur et une flèche blanche vers la droite (voir le logo de l'accueil dans la maquette). Variantes 192, 512 et *maskable*.
- **Manifeste** : `name` « Prochain arrêt », `short_name` « Prochain arrêt », `display` « standalone », `orientation` « portrait », `background_color` `#ffffff`, `theme_color` `#1a2b66`.
