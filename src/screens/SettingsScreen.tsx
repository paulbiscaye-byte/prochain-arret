import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import { NBSP } from '../domain/questions/wording';
import { Link } from 'react-router';
import type { Progress } from '../domain/session';
import { hasExtendedLines } from '../domain/scope';
import { parisDay } from '../domain/streak';
import { useNetwork } from '../state/network';
import { exportProgress, importProgress } from '../state/persisted';
import { replaceProgress, resetProgress, useProgress } from '../state/progress';
import { setScope, setTheme, setVibrations, useSettings } from '../state/settings';
import { announce } from '../ui/announce';
import { PageHeader } from '../ui/PageHeader';
import { SegmentedControl } from '../ui/SegmentedControl';
import { LeagueSettings } from './LeagueSettings';
import './SettingsScreen.css';

/**
 * Réglages (docs/jeux.md, Écrans et navigation) : réseau, thème, vibrations, classement entre
 * amis, progression.
 */
export function SettingsScreen() {
  const settings = useSettings();
  const network = useNetwork();
  const extended = network.status === 'ready' && hasExtendedLines(network.network.network);

  return (
    <main className="page">
      <PageHeader title="Réglages" back="/" backLabel="Accueil" />

      <Setting title="Réseau">
        <SegmentedControl
          label="Réseau"
          value={settings.scope}
          onChange={setScope}
          options={[
            { value: 'base', label: 'Métro' },
            { value: 'etendu', label: '+ RER et tram', disabled: !extended },
          ]}
        />
        <p className="page__caption">
          {extended
            ? 'Le choix s’applique à tous les jeux.'
            : 'Le choix s’applique à tous les jeux. Le RER et le tram arrivent plus tard.'}
        </p>
      </Setting>

      <Setting title="Thème">
        <SegmentedControl
          label="Thème"
          value={settings.theme}
          onChange={setTheme}
          options={[
            { value: 'jour', label: 'Jour' },
            { value: 'nuit', label: 'Nuit' },
            { value: 'auto', label: 'Automatique' },
          ]}
        />
        <p className="page__caption">Automatique suit le réglage de ton téléphone.</p>
      </Setting>

      <Setting title="Vibrations">
        <SegmentedControl
          label="Vibrations"
          value={settings.vibrations ? 'on' : 'off'}
          onChange={(v) => setVibrations(v === 'on')}
          options={[
            { value: 'on', label: 'Activées' },
            { value: 'off', label: 'Coupées' },
          ]}
        />
        <p className="page__caption">
          Une petite vibration à chaque réponse, sur Android seulement.
        </p>
      </Setting>

      <LeagueSettings />

      <ProgressSettings />

      <Link to="/a-propos" className="page__row">
        À propos
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M9 5l7 7-7 7" />
        </svg>
      </Link>
    </main>
  );
}

function Setting({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="page__section">
      <h2 className="page__heading">{title}</h2>
      {children}
    </section>
  );
}

type Pending = { kind: 'reset' } | { kind: 'import'; progress: Progress } | null;

/** Sauvegarde, import et remise à zéro de la progression, avec confirmation dans la page. */
function ProgressSettings() {
  const progress = useProgress();
  const file = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<Pending>(null);
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);
  const returnFocus = useRef<HTMLButtonElement | null>(null);
  const question = useRef<HTMLDivElement>(null);

  // La question de confirmation prend le focus : elle est lue, et Annuler est tout près.
  useEffect(() => {
    if (pending) question.current?.focus();
  }, [pending]);

  function tell(text: string, error = false) {
    setMessage({ text, error });
    announce(text);
  }

  async function download() {
    const day = parisDay(new Date());
    const name = `prochain-arret-${day}.json`;
    const file = new File([exportProgress(progress, day)], name, { type: 'application/json' });
    // Sur téléphone, le menu de partage permet de l'enregistrer dans Fichiers ou de l'envoyer :
    // un téléchargement direct échoue souvent dans une appli installée sur iPhone.
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: 'Ma progression' });
        tell('Fichier prêt. Garde-le pour le jour où tu changes de téléphone.');
      } catch (error) {
        if ((error as Error).name !== 'AbortError') tell('Le partage n’a pas marché.', true);
      }
      return;
    }
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    tell(
      `Fichier «${NBSP}${name}${NBSP}» téléchargé. Garde-le pour le jour où tu changes de téléphone.`,
    );
  }

  async function readFile(event: ChangeEvent<HTMLInputElement>) {
    const chosen = event.target.files?.[0];
    event.target.value = '';
    if (!chosen) return;
    let text = '';
    try {
      // Une vraie sauvegarde fait quelques dizaines de Ko : au-delà d'1 Mo, ce n'en est pas une.
      if (chosen.size <= 1_000_000) text = await chosen.text();
    } catch {
      text = '';
    }
    const imported = importProgress(text);
    if (!imported) {
      tell('Ce fichier n’est pas une sauvegarde de Prochain arrêt.', true);
      return;
    }
    setMessage(null);
    setPending({ kind: 'import', progress: imported });
  }

  function close() {
    setPending(null);
    // Le focus revient sur le bouton qui a ouvert la question.
    returnFocus.current?.focus();
  }

  function confirm() {
    if (pending?.kind === 'reset') {
      resetProgress();
      tell('Ta progression est remise à zéro.');
    } else if (pending?.kind === 'import') {
      replaceProgress(pending.progress);
      tell('Ta progression est chargée.');
    }
    close();
  }

  return (
    <Setting title="Ta progression">
      <p className="page__caption">
        Elle reste sur ce téléphone. Pour en changer, exporte-la, puis importe le fichier sur le
        nouveau.
      </p>
      <div className="page__buttons">
        <button type="button" className="page__button" onClick={() => void download()}>
          Exporter ma progression
        </button>
        <button
          type="button"
          className="page__button"
          onClick={(event) => {
            returnFocus.current = event.currentTarget;
            file.current?.click();
          }}
        >
          Importer une progression
        </button>
        <input
          ref={file}
          type="file"
          accept="application/json,.json"
          className="visually-hidden"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(event) => void readFile(event)}
        />
        <button
          type="button"
          className="page__button page__button--danger"
          onClick={(event) => {
            returnFocus.current = event.currentTarget;
            setMessage(null);
            setPending({ kind: 'reset' });
          }}
        >
          Réinitialiser la progression
        </button>
      </div>

      {pending && (
        <div
          ref={question}
          className="page__confirm"
          role="alertdialog"
          aria-labelledby="confirm-text"
          tabIndex={-1}
        >
          <p id="confirm-text">
            {pending.kind === 'reset'
              ? `Tout effacer${NBSP}? Ta maîtrise, tes records et ta série seront perdus.`
              : `Remplacer ta progression par celle du fichier (${pending.progress.played}${NBSP}${
                  pending.progress.played >= 2 ? 'parties jouées' : 'partie jouée'
                })${NBSP}? Celle de ce téléphone sera perdue.`}
          </p>
          <div className="page__confirm-buttons">
            <button type="button" className="page__button" onClick={close}>
              Annuler
            </button>
            <button
              type="button"
              className="page__button page__button--danger-filled"
              onClick={confirm}
            >
              {pending.kind === 'reset' ? 'Effacer' : 'Remplacer'}
            </button>
          </div>
        </div>
      )}

      {message && (
        <p className={message.error ? 'page__message is-error' : 'page__message'}>{message.text}</p>
      )}
    </Setting>
  );
}
