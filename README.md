# Prochain arrêt

Jeu web mobile (PWA) pour apprendre le réseau de transport parisien : stations, lignes, terminus, correspondances. Projet personnel, sans publicité ni monétisation.

En ligne : https://prochain-arret-theta.vercel.app

La conception est dans [`docs/`](docs/) et fait foi. L'avancement est dans [`docs/roadmap.md`](docs/roadmap.md).

## Démarrer

Il faut Node.js (version indiquée dans `.nvmrc`), installé par exemple avec [nvm](https://github.com/nvm-sh/nvm).

```bash
nvm use
```

```bash
npm install
```

```bash
npm run dev
```

Puis ouvrir http://localhost:5173.

## Commandes

| Commande              | Rôle                                                    |
| --------------------- | ------------------------------------------------------- |
| `npm run dev`         | serveur de développement                                |
| `npm test`            | tests unitaires (Vitest)                                |
| `npm run test:e2e`    | tests de bout en bout (Playwright, Chrome du Mac)       |
| `npm run lint`        | vérifie le code (ESLint) et sa mise en forme (Prettier) |
| `npm run format`      | remet le code en forme (Prettier)                       |
| `npm run build`       | vérifie les types, construit `dist/` et les budgets     |
| `npm run preview`     | sert le contenu de `dist/` en local                     |
| `npm run icons:build` | redessine les icônes dans `public/icons/`               |
| `npm run data:build`  | régénère les données du réseau                          |
| `npm run data:check`  | vérifiera les données du réseau (à partir de T1.3)      |

## Licences et crédits

- **Données** : Île-de-France Mobilités (référentiel des lignes sous licence ODbL, gares et tracés sous Licence Ouverte 2.0, horaires GTFS sous Licence Mobilité). La base `public/data/network.json`, dérivée du référentiel, est elle aussi sous **ODbL**.
- **Polices** : Barlow et Barlow Semi Condensed, sous [SIL Open Font License 1.1](https://openfontlicense.org), distribuées par [Fontsource](https://fontsource.org).
- **Code** : aucune licence de réutilisation n'est accordée pour l'instant.

Ce jeu n'est ni affilié ni approuvé par Île-de-France Mobilités ou la RATP.
