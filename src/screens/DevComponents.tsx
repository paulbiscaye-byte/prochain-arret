import { useMemo, useRef, useState } from 'react';
import type { Line, NetworkIndex, Station } from '../domain/network';
import type { Outcome } from '../domain/questions/types';
import { linesPhrase, NBSP } from '../domain/questions/wording';
import { scopeNetwork } from '../domain/scope';
import { useNetwork } from '../state/network';
import { AnswerSlots } from '../ui/AnswerSlots';
import { AttemptNotice } from '../ui/AttemptNotice';
import { FeedbackPanel } from '../ui/FeedbackPanel';
import { feedbackTitle } from '../ui/labels';
import { GameCard } from '../ui/GameCard';
import { LineDiagram, type StopState } from '../ui/LineDiagram';
import { LinePill } from '../ui/LinePill';
import { OptionButton, type OptionState } from '../ui/OptionButton';
import { PillGrid, type PillState } from '../ui/PillGrid';
import { PrimaryButton } from '../ui/PrimaryButton';
import { QuizBar } from '../ui/QuizBar';
import { SegmentedControl } from '../ui/SegmentedControl';
import { Sheet } from '../ui/Sheet';
import { StationPlate } from '../ui/StationPlate';
import { TextAnswerField } from '../ui/TextAnswerField';
import { ThemeToggle } from '../ui/ThemeToggle';
import { UpdateBanner } from '../ui/UpdateBanner';
import './DevComponents.css';

/**
 * Page de démonstration des composants (/dev/composants) : chaque composant dans tous ses états.
 * Les exemples sont tirés de network.json, jamais écrits en dur.
 */
export function DevComponents() {
  const state = useNetwork();
  return (
    <main className="dev">
      <header className="dev__bar">
        <h1 className="dev__title">Composants</h1>
        <ThemeToggle />
      </header>
      {state.status === 'loading' && <p className="dev__note">Chargement du réseau…</p>}
      {state.status === 'error' && (
        <p className="dev__note" role="alert">
          Impossible de charger le réseau.
        </p>
      )}
      {state.status === 'ready' && <DevDemos network={state.network} />}
    </main>
  );
}

/** Exemples choisis dans les données : la ligne qui a le plus de terminus, etc. */
function useSamples(network: NetworkIndex) {
  return useMemo(() => {
    const net = scopeNetwork(network.network, 'base');
    const lines = net.lines;
    const forked = [...lines].sort((a, b) => b.terminus.length - a.terminus.length)[0];
    const stationsOf = (line: Line) => net.stationsOf(line.id);
    const hub = [...net.stations].sort((a, b) => b.lineIds.length - a.lineIds.length)[0];
    const longest = [...net.stations].sort((a, b) => b.name.length - a.name.length)[0];
    const name = (id: string) => net.station(id)?.name ?? id;
    const inner = stationsOf(forked).filter((s) => !forked.terminus.includes(s.id));
    // « + RER et tram » : toutes les lignes, pour les pastilles et les plans (T5.2).
    const extended = scopeNetwork(network.network, 'etendu');
    const allLines = extended.lines;
    const anyName = (id: string) => extended.station(id)?.name ?? id;
    return { net, lines, allLines, forked, hub, longest, name, anyName, inner };
  }, [network]);
}

type Samples = ReturnType<typeof useSamples>;

export function DevDemos({ network }: { network: NetworkIndex }) {
  const samples = useSamples(network);
  return (
    <>
      <PillsDemo lines={samples.allLines} />
      <PlateDemo hub={samples.hub} longest={samples.longest} />
      <OptionsDemo samples={samples} />
      <PillGridDemo samples={samples} />
      <SaisieDemo samples={samples} />
      <QuizBarDemo />
      <FeedbackDemo samples={samples} />
      <GameCardsDemo lines={samples.lines} forked={samples.forked} />
      <SegmentedDemo />
      <SheetDemo samples={samples} />
      <UpdateBannerDemo />
      <LineDiagramDemo samples={samples} />
    </>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="dev__section">
      <h2 className="dev__heading">{title}</h2>
      {children}
    </section>
  );
}

function Caption({ children }: { children: React.ReactNode }) {
  return <p className="dev__caption">{children}</p>;
}

function PillsDemo({ lines }: { lines: Line[] }) {
  const sample = lines.find((l) => l.label.endsWith('bis')) ?? lines[0];
  return (
    <Section title="LinePill">
      <div className="dev__row">
        {lines.map((line) => (
          <LinePill key={line.id} {...line} size={34} />
        ))}
      </div>
      <Caption>
        Disque pour le métro, carré arrondi pour le RER, pilule pour le tram. Tailles de 16 à 96 px.
      </Caption>
      <div className="dev__row dev__row--baseline">
        {[16, 24, 34, 54, 76, 96].map((size) => (
          <LinePill key={size} {...sample} size={size} />
        ))}
      </div>
    </Section>
  );
}

function PlateDemo({ hub, longest }: { hub: Station; longest: Station }) {
  return (
    <Section title="StationPlate">
      <StationPlate name={hub.name} />
      <Caption>Le nom le plus long du réseau passe sur deux lignes, sans être coupé.</Caption>
      <StationPlate name={longest.name} />
    </Section>
  );
}

function OptionsDemo({ samples }: { samples: Samples }) {
  const { forked, name, inner } = samples;
  const [picked, setPicked] = useState<string[]>([]);
  // Comme Q1 : tous les terminus de la ligne, plus des stations de la même ligne, 6 au plus.
  const options = [...forked.terminus, ...inner.map((s) => s.id)].slice(0, 6);
  const need = forked.terminus.length;
  const toggle = (id: string) =>
    setPicked((p) =>
      p.includes(id) ? p.filter((x) => x !== id) : p.length < need ? [...p, id] : p,
    );
  const states: [OptionState, string][] = [
    ['found', 'juste'],
    ['wrong', 'en trop'],
    ['missed', 'oubliée'],
    ['off', 'hors sujet'],
    ['disabled', 'désactivée'],
  ];
  return (
    <Section title="OptionButton">
      <Caption>À toucher&nbsp;: {need} propositions au plus.</Caption>
      <div className="dev__stack">
        {options.map((id) => (
          <OptionButton
            key={id}
            state={picked.includes(id) ? 'selected' : 'idle'}
            onClick={() => toggle(id)}
          >
            {name(id)}
          </OptionButton>
        ))}
        <PrimaryButton disabled={picked.length < need}>
          Valider · {picked.length} sur {need}
        </PrimaryButton>
      </div>
      <Caption>Après validation, et désactivée. Le texte passe sur deux lignes si besoin.</Caption>
      <div className="dev__stack">
        {states.map(([state, label], i) => (
          <OptionButton key={state} state={state}>
            {name(inner[(i + 3) % inner.length].id)} ({label})
          </OptionButton>
        ))}
        <OptionButton state="idle">{samples.longest.name}</OptionButton>
        <OptionButton state="selected">
          <LinePill {...forked} size={30} />
        </OptionButton>
      </div>
    </Section>
  );
}

function PillGridDemo({ samples }: { samples: Samples }) {
  const { lines, hub } = samples;
  const [picked, setPicked] = useState<string[]>([]);
  const expected = hub.lineIds;
  // Après validation : toutes trouvées sauf la dernière, et une ligne en trop.
  const wrong = lines.find((l) => !expected.includes(l.id))?.id;
  const after: Record<string, PillState> = {};
  for (const line of lines) after[line.id] = 'off';
  expected.forEach((id, i) => (after[id] = i < expected.length - 1 ? 'found' : 'missed'));
  if (wrong) after[wrong] = 'wrong';
  const before: Record<string, PillState> = Object.fromEntries(
    picked.map((id) => [id, 'selected']),
  );
  return (
    <Section title="PillGrid">
      <StationPlate name={hub.name} />
      <Caption>À toucher.</Caption>
      <PillGrid
        label="Lignes à choisir"
        lines={lines}
        states={before}
        onToggle={(id) =>
          setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))
        }
      />
      <Caption>Après validation&nbsp;: trouvée ✓, oubliée&nbsp;!, en trop ✕, hors sujet.</Caption>
      <PillGrid label="Correction" lines={lines} states={after} />
    </Section>
  );
}

function SaisieDemo({ samples }: { samples: Samples }) {
  const { forked, name, inner } = samples;
  const [value, setValue] = useState('');
  const [typed, setTyped] = useState<string[]>([]);
  const [errors, setErrors] = useState(1);
  const input = useRef<HTMLInputElement>(null);
  const slots = forked.terminus.map((_, i) => ({
    value: i === 0 ? name(forked.terminus[0]) : typed[i - 1],
    placeholder: `Terminus ${i + 1}`,
  }));
  return (
    <Section title="AnswerSlots, AttemptNotice, TextAnswerField">
      <AnswerSlots slots={slots} />
      {errors > 0 && (
        <AttemptNotice
          key={errors}
          id="dev-notice"
          reason={`Pas un terminus${NBSP}:`}
          detail={`${name(inner[inner.length - 1].id)} est bien sur la ${forked.label}, mais pas au bout.`}
          errors={errors}
          maxErrors={2}
          onSkip={() => setErrors(0)}
        />
      )}
      <Caption>
        Tape un texte puis OK&nbsp;: il remplit la case suivante. «&nbsp;Passer&nbsp;» retire le
        bandeau.
      </Caption>
      <TextAnswerField
        ref={input}
        label="Ta réponse"
        placeholder="Nom de la station"
        value={value}
        onChange={setValue}
        describedBy={errors > 0 ? 'dev-notice' : undefined}
        onSubmit={(v) => {
          setTyped((t) => [...t, v.trim()]);
          setValue('');
          input.current?.focus();
        }}
      />
      <TextAnswerField
        label="Champ désactivé"
        value=""
        onChange={() => {}}
        onSubmit={() => {}}
        disabled
      />
    </Section>
  );
}

function QuizBarDemo() {
  const results: Outcome[] = ['juste', 'juste', 'faux', 'presque'];
  return (
    <Section title="QuizBar">
      <QuizBar results={[]} total={10} points={0} onQuit={() => {}} />
      <QuizBar results={results} total={10} points={2.5} onQuit={() => {}} />
      <Caption>Quiz express, avec la barre de temps.</Caption>
      <QuizBar
        results={results.slice(0, 2)}
        total={10}
        points={2}
        onQuit={() => {}}
        timeLeft={0.6}
      />
    </Section>
  );
}

function FeedbackDemo({ samples }: { samples: Samples }) {
  const { hub, net } = samples;
  const explanation = `${hub.name}${NBSP}: ${linesPhrase(net.linesOf(hub.id))}.`;
  const total = hub.lineIds.length;
  return (
    <Section title="FeedbackPanel">
      <FeedbackPanel
        outcome="juste"
        title={feedbackTitle('juste', total, total)}
        explanation={explanation}
        onNext={() => {}}
      />
      <FeedbackPanel
        outcome="presque"
        title={feedbackTitle('presque', total - 1, total)}
        explanation={explanation}
        onNext={() => {}}
      />
      <FeedbackPanel
        outcome="faux"
        title={feedbackTitle('faux', 0, total)}
        explanation={explanation}
        onNext={() => {}}
        nextLabel="Voir le résultat"
      />
    </Section>
  );
}

function GameCardsDemo({ lines, forked }: { lines: Line[]; forked: Line }) {
  // Trois couleurs prises dans les données, quelles qu'elles soient.
  const pick = (i: number) => lines[i % lines.length];
  const [b, c, d] = [pick(2), pick(5), pick(10)];
  return (
    <Section title="GameCard">
      <div className="dev__stack">
        <GameCard
          name="Terminus"
          description="Les deux bouts de chaque ligne"
          level="Débutant"
          onClick={() => {}}
          icon={
            <svg width="30" height="30" viewBox="0 0 30 30" className="dev__icon">
              <path d="M6 15h18" stroke={forked.color} strokeWidth="6" strokeLinecap="round" />
              <circle cx="6" cy="15" r="4.5" />
              <circle cx="24" cy="15" r="4.5" />
            </svg>
          }
        />
        <GameCard
          name="Correspondances"
          description="Quelles lignes à quelle station"
          level="Moyen"
          onClick={() => {}}
          icon={
            <svg width="30" height="30" viewBox="0 0 30 30">
              <circle cx="11" cy="11" r="7.5" fill={b.color} />
              <circle cx="19" cy="11" r="7.5" fill={c.color} />
              <circle cx="15" cy="19" r="7.5" fill={d.color} />
            </svg>
          }
        />
      </div>
    </Section>
  );
}

function SegmentedDemo() {
  const [scope, setScope] = useState<'base' | 'etendu'>('base');
  const [mode, setMode] = useState<'choix' | 'saisie'>('choix');
  const [theme, setTheme] = useState<'jour' | 'nuit' | 'auto'>('jour');
  return (
    <Section title="SegmentedControl">
      <SegmentedControl
        label="Réseau"
        value={scope}
        onChange={setScope}
        options={[
          { value: 'base', label: 'Métro' },
          { value: 'etendu', label: '+ RER et tram' },
        ]}
      />
      <SegmentedControl
        label="Réponses"
        value={mode}
        onChange={setMode}
        options={[
          { value: 'choix', label: 'Choix' },
          { value: 'saisie', label: 'Saisie' },
        ]}
      />
      <Caption>
        Ce sélecteur de thème ne fait que changer d’état&nbsp;: le vrai réglage est dans les
        Réglages.
      </Caption>
      <SegmentedControl
        label="Thème"
        value={theme}
        onChange={setTheme}
        options={[
          { value: 'jour', label: 'Jour' },
          { value: 'nuit', label: 'Nuit' },
          { value: 'auto', label: 'Automatique' },
        ]}
      />
    </Section>
  );
}

function SheetDemo({ samples }: { samples: Samples }) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<'choix' | 'saisie'>('choix');
  return (
    <Section title="Sheet">
      <PrimaryButton onClick={() => setOpen(true)}>Ouvrir la feuille</PrimaryButton>
      <Sheet open={open} onClose={() => setOpen(false)} title="Terminus">
        <p className="dev__sheet-text">
          Les deux bouts de chaque ligne. {samples.lines.length}&nbsp;lignes, 10&nbsp;questions.
        </p>
        <SegmentedControl
          label="Réponses"
          value={mode}
          onChange={setMode}
          options={[
            { value: 'choix', label: 'Choix' },
            { value: 'saisie', label: 'Saisie' },
          ]}
        />
        <PrimaryButton onClick={() => setOpen(false)}>Jouer</PrimaryButton>
      </Sheet>
    </Section>
  );
}

function UpdateBannerDemo() {
  const [shown, setShown] = useState(false);
  return (
    <Section title="UpdateBanner">
      <Caption>
        Collé en bas de l’écran quand une nouvelle version est prête, jamais pendant une partie.
      </Caption>
      <PrimaryButton onClick={() => setShown(true)}>Montrer le bandeau</PrimaryButton>
      {shown && <UpdateBanner onReload={() => setShown(false)} onLater={() => setShown(false)} />}
    </Section>
  );
}

type DiagramMode = 'tout' | 'partie' | 'seche';

/**
 * Plan de ligne (roadmap T4.3) : chaque ligne du réseau, tout affiché, en cours de partie
 * (une station sur deux trouvée, puis « Trouver une station » pour la surbrillance et le
 * défilement), ou après « Je sèche ».
 */
function LineDiagramDemo({ samples }: { samples: Samples }) {
  const { allLines: lines, forked, anyName: name } = samples;
  const [lineId, setLineId] = useState(forked.id);
  const [mode, setMode] = useState<DiagramMode>('partie');
  const [found, setFound] = useState<string[]>([]);
  const [highlight, setHighlight] = useState<{ id: string; typed?: string; key: number }>();
  const line = lines.find((l) => l.id === lineId) ?? forked;
  // En partie : une station sur deux, dans l'ordre de la ligne, est déjà trouvée.
  const half = line.stationIds.filter((_, i) => i % 2 === 0);
  const stateOf = (id: string): StopState =>
    mode === 'tout' || half.includes(id) || found.includes(id)
      ? 'found'
      : mode === 'seche'
        ? 'missed'
        : 'hidden';
  const findOne = () => {
    const next = line.stationIds.find((id) => stateOf(id) === 'hidden');
    if (!next) return;
    setFound([...found, next]);
    // Une fois sur deux, l'entrée a été « corrigée » : on montre ce qui a été tapé.
    const typed = found.length % 2 === 0 ? name(next).toLowerCase().slice(0, -1) : undefined;
    setHighlight({ id: next, typed, key: (highlight?.key ?? 0) + 1 });
  };

  return (
    <Section title="LineDiagram">
      <PillGrid
        label="Ligne du plan"
        lines={lines}
        states={{ [line.id]: 'selected' }}
        onToggle={(id) => {
          setLineId(id);
          setFound([]);
          setHighlight(undefined);
        }}
        size={44}
      />
      <SegmentedControl
        label="État du plan"
        value={mode}
        onChange={(m) => {
          setMode(m);
          setFound([]);
          setHighlight(undefined);
        }}
        options={[
          { value: 'tout', label: 'Tout' },
          { value: 'partie', label: 'En partie' },
          { value: 'seche', label: 'Je sèche' },
        ]}
      />
      {mode === 'partie' && <PrimaryButton onClick={findOne}>Trouver une station</PrimaryButton>}
      <div className="dev__diagram">
        <LineDiagram
          key={line.id}
          line={line}
          stationName={name}
          stateOf={stateOf}
          highlight={highlight}
        />
      </div>
    </Section>
  );
}
