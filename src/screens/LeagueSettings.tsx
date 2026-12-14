// Réglages, section « Classement entre amis » (docs/design.md, Réglages et À propos ;
// docs/architecture.md, Classement entre amis) : pseudo, créer ou rejoindre un groupe, code à
// partager, scores en attente, quitter le groupe. Absente si le classement n'est pas branché.

import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import {
  cleanPseudo,
  isValidPseudo,
  normalizeGroupCode,
  PSEUDO_MAX_LENGTH,
} from '../domain/league';
import { NBSP } from '../domain/questions/wording';
import {
  createGroup,
  groupExists,
  leagueConfig,
  leaveGroup,
  setGroup,
  setPseudo,
  useLeague,
} from '../state/league';
import { announce } from '../ui/announce';

type Busy = 'create' | 'join' | null;

export function LeagueSettings() {
  const config = leagueConfig();
  const league = useLeague();
  const pseudoId = useId();
  const codeId = useId();
  const [pseudo, setPseudoText] = useState(league?.pseudo ?? '');
  const [joining, setJoining] = useState(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState<Busy>(null);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);
  const question = useRef<HTMLDivElement>(null);
  const leaveButton = useRef<HTMLButtonElement>(null);
  const title = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (confirmLeave) question.current?.focus();
  }, [confirmLeave]);

  if (!config) return null;
  const groupCode = league?.groupCode ?? '';
  const waiting = league?.queue.length ?? 0;

  function tell(text: string, error = false) {
    setMessage({ text, error });
    announce(text);
  }

  /** Garde le pseudo tapé ; `false` (avec un message) s'il n'est pas valable. */
  function keepPseudo(): boolean {
    if (!isValidPseudo(pseudo)) {
      tell(`Choisis d’abord un pseudo (${PSEUDO_MAX_LENGTH}${NBSP}caractères au plus).`, true);
      return false;
    }
    const clean = cleanPseudo(pseudo);
    setPseudoText(clean);
    if (clean !== league?.pseudo) setPseudo(clean);
    return true;
  }

  async function create() {
    if (busy || !config || !keepPseudo()) return;
    setBusy('create');
    try {
      const newCode = await createGroup(config);
      setGroup(newCode);
      tell(`Groupe créé. Envoie le code ${newCode} à tes amis.`);
    } catch {
      tell('Impossible de créer le groupe. Vérifie ta connexion, puis réessaie.', true);
    } finally {
      setBusy(null);
    }
  }

  async function join(event: FormEvent) {
    event.preventDefault();
    if (busy || !config || !keepPseudo()) return;
    const normalized = normalizeGroupCode(code);
    if (!normalized) {
      tell(`Le code a 6${NBSP}lettres ou chiffres, par exemple K7P2QX.`, true);
      return;
    }
    setBusy('join');
    try {
      if (await groupExists(config, normalized)) {
        setGroup(normalized);
        setJoining(false);
        setCode('');
        tell(`Tu es dans le groupe ${normalized}.`);
      } else {
        tell(`Aucun groupe n’a le code ${normalized}. Vérifie-le avec tes amis.`, true);
      }
    } catch {
      tell('Impossible de vérifier le code. Vérifie ta connexion, puis réessaie.', true);
    } finally {
      setBusy(null);
    }
  }

  async function shareCode() {
    const text = `Rejoins mon groupe sur Prochain arrêt avec le code ${groupCode}${NBSP}: ${window.location.origin}`;
    if (navigator.share) {
      try {
        await navigator.share({ text });
      } catch (error) {
        if ((error as Error).name !== 'AbortError') {
          tell(`Le partage n’a pas marché. Envoie ce code à tes amis${NBSP}: ${groupCode}.`, true);
        }
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      tell('Code copié. Colle-le dans un message.');
    } catch {
      tell(`Impossible de copier. Envoie ce code à tes amis${NBSP}: ${groupCode}.`, true);
    }
  }

  function leave() {
    leaveGroup();
    setConfirmLeave(false);
    tell('Tu as quitté le groupe.');
    // Le bouton « Quitter le groupe » disparaît : le focus va au titre de la section.
    title.current?.focus();
  }

  return (
    <section className="page__section" aria-labelledby="league-title">
      <h2 className="page__heading" id="league-title" ref={title} tabIndex={-1}>
        Classement entre amis
      </h2>

      {groupCode ? (
        <>
          <p className="page__caption">
            Ton groupe. Envoie ce code à tes amis pour qu’ils te rejoignent.
          </p>
          <p className="league__code">
            <span aria-hidden="true">{groupCode}</span>
            <span className="visually-hidden">{`Code du groupe : ${[...groupCode].join(' ')}`}</span>
          </p>
        </>
      ) : (
        <p className="page__caption">
          Compare tes scores avec tes amis : crée un groupe, puis envoie son code dans votre
          conversation.
        </p>
      )}

      <label className="league__label" htmlFor={pseudoId}>
        Ton pseudo
      </label>
      <input
        id={pseudoId}
        className="league__input"
        type="text"
        autoComplete="nickname"
        enterKeyHint="done"
        maxLength={PSEUDO_MAX_LENGTH}
        aria-describedby={`${pseudoId}-aide`}
        value={pseudo}
        onChange={(e) => setPseudoText(e.target.value)}
        onBlur={() => {
          if (isValidPseudo(pseudo)) keepPseudo();
        }}
      />
      <p className="page__caption" id={`${pseudoId}-aide`}>
        {`Ce que tes amis verront, ${PSEUDO_MAX_LENGTH}${NBSP}caractères au plus.`}
      </p>

      {groupCode ? (
        <div className="page__buttons">
          <button type="button" className="page__button" onClick={() => void shareCode()}>
            Partager le code
          </button>
          <button
            ref={leaveButton}
            type="button"
            className="page__button page__button--danger"
            onClick={() => {
              setMessage(null);
              setConfirmLeave(true);
            }}
          >
            Quitter le groupe
          </button>
        </div>
      ) : (
        <div className="page__buttons">
          <button
            type="button"
            className="page__button"
            aria-disabled={busy !== null}
            onClick={() => void create()}
          >
            {busy === 'create' ? 'Création…' : 'Créer un groupe'}
          </button>
          {joining ? (
            <form className="league__join" onSubmit={(e) => void join(e)}>
              <label className="league__label" htmlFor={codeId}>
                Code du groupe
              </label>
              <div className="league__join-row">
                <input
                  id={codeId}
                  className="league__input league__input--code"
                  type="text"
                  autoCapitalize="characters"
                  autoComplete="off"
                  autoCorrect="off"
                  spellCheck={false}
                  enterKeyHint="go"
                  maxLength={12}
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  autoFocus
                />
                <button
                  type="submit"
                  className="page__button league__submit"
                  aria-disabled={busy !== null}
                >
                  {busy === 'join' ? 'Vérification…' : 'Rejoindre'}
                </button>
              </div>
              <button
                type="button"
                className="page__button league__cancel"
                onClick={() => {
                  setJoining(false);
                  setCode('');
                  setMessage(null);
                }}
              >
                Annuler
              </button>
            </form>
          ) : (
            <button
              type="button"
              className="page__button"
              onClick={() => {
                setMessage(null);
                setJoining(true);
              }}
            >
              Rejoindre un groupe
            </button>
          )}
        </div>
      )}

      {confirmLeave && (
        <div
          ref={question}
          className="page__confirm"
          role="alertdialog"
          aria-labelledby="league-confirm"
          tabIndex={-1}
        >
          <p id="league-confirm">
            {`Quitter le groupe ${groupCode}${NBSP}? Note son code si tu veux y revenir.`}
          </p>
          <div className="page__confirm-buttons">
            <button
              type="button"
              className="page__button"
              onClick={() => {
                setConfirmLeave(false);
                leaveButton.current?.focus();
              }}
            >
              Annuler
            </button>
            <button
              type="button"
              className="page__button page__button--danger-filled"
              onClick={leave}
            >
              Quitter
            </button>
          </div>
        </div>
      )}

      {message && (
        <p className={message.error ? 'page__message is-error' : 'page__message'}>{message.text}</p>
      )}

      {waiting > 0 && (
        <p className="page__caption">
          {waiting >= 2
            ? `${waiting}${NBSP}scores attendent d’être envoyés : ils partiront dès que possible.`
            : `1${NBSP}score attend d’être envoyé : il partira dès que possible.`}
        </p>
      )}

      <p className="page__caption">
        Seuls ton pseudo, tes scores et un numéro tiré au hasard pour ce téléphone sont envoyés.
        Seuls ceux qui ont le code du groupe voient ton pseudo et tes scores.
      </p>
    </section>
  );
}
