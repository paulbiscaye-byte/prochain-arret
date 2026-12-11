# Vision

> Nom provisoire : **Prochain arrêt**. On pourra le changer, mais il ne contiendra jamais « RATP ».

## En une phrase

Un petit jeu web, pensé pour le téléphone, pour **apprendre et tester sa connaissance du réseau de transport parisien** : stations, lignes, terminus, correspondances. On y joue dans la rame, d'une main, pendant quelques minutes.

## Pour qui

- Paul et ses amis, puis quelques dizaines de joueurs au plus : des Parisiens curieux de leur réseau.
- C'est un projet perso pour s'amuser : pas de monétisation, pas d'objectif d'audience.
- Le joueur type prend le métro tous les jours, connaît sa ligne et veut connaître le reste.

## Contexte d'usage

- **Dans la rame** : debout, une main sur la barre, l'autre sur le téléphone.
- **Sessions courtes** : 1 à 3 minutes pour une partie de quiz, 5 à 10 minutes pour « La ligne ».
- **Réseau intermittent** : tunnels, changements de station. Le jeu doit marcher hors ligne.

## Principes produit

Ils servent à trancher quand une décision n'est pas couverte par les autres documents.

1. **On apprend en jouant.** Chaque réponse est suivie de l'explication complète. Une erreur doit apprendre quelque chose.
2. **Une main par défaut.** Les jeux se jouent en touchant l'écran. Taper est un mode optionnel plus exigeant (« Saisie »), et le principe même de « La ligne ». Dans les deux cas, la saisie est très tolérante.
3. **Hors ligne d'abord.** Après le premier chargement, tout marche sans réseau. La progression est sur le téléphone.
4. **Parties courtes.** Une partie de quiz dure moins de 2 minutes. On peut quitter à tout moment.
5. **Juste et sans ambiguïté.** Une question n'est posée que si sa réponse est certaine. Les données viennent d'Île-de-France Mobilités, jamais de mémoire.
6. **Beau et sobre.** On reprend les codes de la signalétique parisienne. Les seules couleurs vives sont celles des lignes.
7. **Zéro friction.** Pas de compte, pas de publicité, pas de fenêtre surgissante. On ouvre et on joue.

## Ce qui nous distingue

| Référence | Ce qu'on en retient | En quoi on est différent |
|---|---|---|
| WikiMasters (wiki-masters.com) | Un site web suffit pour être joué sur mobile et devenir viral, sans store. | Pas de comptes, de marché ni de serveur lourd : leurs problèmes venaient de là. |
| Metrodoku (metrodoku.fr) | Le public des jeux sur le métro existe et revient chaque jour. | Metrodoku vise ceux qui savent déjà. Nous, on aide à apprendre et on montre la progression. |

## Hors périmètre de la V1

- Monétisation, publicité, application sur les stores.
- Comptes avec mot de passe.
- Bus, Transilien, horaires et trafic en temps réel.
- Multijoueur en temps réel.
- Classement : prévu plus tard (phase 6 de la [roadmap](roadmap.md)).
- Puzzle unique du jour imposé. Un « défi du jour » optionnel pourra venir plus tard.
- Langues autres que le français.

## Cadre juridique (projet perso)

- **Interdit** : le logo RATP ou IDFM, le mot « RATP » dans le nom ou l'icône, la police Parisine (propriétaire), le plan officiel du métro (œuvre protégée).
- **Autorisé** : les noms de stations et de lignes, et les couleurs des lignes, issus des données ouvertes d'Île-de-France Mobilités. On dessine nos propres plans à partir de ces données.
- Une page « À propos » cite les sources et leurs licences (voir [donnees.md](donnees.md#licences-et-crédits)).

## Décisions prises

| Date | Décision |
|---|---|
| 2026-12-02 | Application web mobile (PWA), pas d'application sur les stores. |
| 2026-12-02 | Nom provisoire « Prochain arrêt ». |
| 2026-12-02 | Le métro par défaut. Le RER et le tram dans un réglage « + RER et tram ». |
| 2026-12-02 | Cinq jeux, construits sur deux mécaniques : un moteur de questions commun (Terminus, Correspondances, Focus ligne, Quiz express) et la saisie libre (La ligne). |
| 2026-12-02 | Correspondances : la réponse attendue est l'ensemble des lignes qui s'arrêtent à la station. Les lignes accessibles par un couloir ne sont ni exigées ni comptées fausses (voir [jeux.md](jeux.md#règle-des-correspondances)). |
| 2026-12-02 | Technique : Vite, React et TypeScript, en PWA. |
| 2026-12-11 | Hébergement : Vercel (offre gratuite Hobby), relié à un dépôt GitHub privé. Mise en ligne automatique à chaque push. |
| 2026-12-02 | Le classement entre amis vient après la V1, avec un pseudo et sans mot de passe (Supabase). |
| 2026-12-02 | Français uniquement. |
| 2026-12-02 | Thème : mode **Jour** (fond blanc) par défaut. Mode **Nuit** en option. Réglage Jour / Nuit / Automatique. |
| 2026-12-02 | Plaque de station inspirée des plaques émaillées des quais (bleu profond, filet blanc intérieur). |
| 2026-12-02 | Réponses : réglage **Choix** (par défaut) ou **Saisie**, au lancement de chaque jeu de quiz. |
| 2026-12-02 | Processus : Opus rédige la conception, Sonnet implémente tâche par tâche à partir de [roadmap.md](roadmap.md). |

## Comment savoir si c'est réussi

- Les amis y reviennent plusieurs fois par semaine sans qu'on les relance.
- Personne ne signale d'erreur sur le réseau (terminus, correspondances, ordre des stations).
- Une partie démarre en moins de 2 secondes, même en 4G faible ou hors ligne.
