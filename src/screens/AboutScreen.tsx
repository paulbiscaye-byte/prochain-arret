import { useNetwork } from '../state/network';
import { PageHeader } from '../ui/PageHeader';
import './SettingsScreen.css';

const dayFormat = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

/** « 2026-12-12 » → « 12 décembre 2026 ». */
function frenchDay(day: string): string {
  const date = new Date(`${day}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? day : dayFormat.format(date);
}

/** À propos : crédits et licences (docs/donnees.md), versions de l'appli et des données. */
export function AboutScreen() {
  const network = useNetwork();
  const dataVersion =
    network.status === 'ready' ? `du ${frenchDay(network.network.network.version)}` : '…';

  return (
    <main className="page">
      <PageHeader title="À propos" back="/reglages" backLabel="Réglages" />

      <p className="page__text">
        Prochain arrêt est un jeu pour apprendre le réseau de transport parisien&nbsp;: stations,
        lignes, terminus et correspondances. C’est un projet personnel, sans publicité.
      </p>

      <section className="page__section">
        <h2 className="page__heading">Crédits</h2>
        <p className="page__text">
          Données&nbsp;: Île-de-France Mobilités (référentiel des lignes sous licence ODbL, gares et
          tracés sous Licence Ouverte 2.0, horaires GTFS sous Licence Mobilité). Ce jeu n’est ni
          affilié ni approuvé par Île-de-France Mobilités ou la RATP.
        </p>
        <p className="page__text">
          La base du réseau utilisée par le jeu est dérivée du référentiel des lignes&nbsp;: elle
          est elle aussi sous licence ODbL.
        </p>
        <p className="page__text">
          Polices&nbsp;: Barlow et Barlow Semi Condensed, sous{' '}
          <a href="https://openfontlicense.org" target="_blank" rel="noreferrer">
            SIL Open Font License 1.1
          </a>
          .
        </p>
      </section>

      <section className="page__section">
        <h2 className="page__heading">Versions</h2>
        <ul className="page__list">
          <li>
            <span>Appli</span>
            <span>
              {__APP_VERSION__} ({__APP_BUILD__})
            </span>
          </li>
          <li>
            <span>Données du réseau</span>
            <span>{dataVersion}</span>
          </li>
        </ul>
      </section>
    </main>
  );
}
