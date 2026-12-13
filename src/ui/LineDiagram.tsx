import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { layoutStations, lineLayout, type LayoutBlock } from '../domain/lineLayout';
import type { Line } from '../domain/network';
import { NBSP } from '../domain/questions/wording';
import { lineName } from './labels';
import './LineDiagram.css';

/** Une station du plan : trouvée (son nom), à trouver (case vide), ou révélée par « Je sèche ». */
export type StopState = 'found' | 'hidden' | 'missed';

/** Durée de la surbrillance d'une station qui vient d'être trouvée (docs/design.md). */
const GLOW_MS = 1500;

interface LineDiagramProps {
  line: Line;
  /** Nom affiché d'une station. */
  stationName: (id: string) => string;
  stateOf: (id: string) => StopState;
  /**
   * Station qui vient d'être trouvée : surbrillance, « tapé « … » ✓ » si l'entrée a été
   * corrigée, et défilement jusqu'à elle. `key` change à chaque nouvelle station.
   */
  highlight?: { id: string; typed?: string; key: number };
  /** Station vers laquelle défiler sans surbrillance (« Déjà trouvée »). */
  scrollTo?: { id: string; key: number };
}

/** Largeur d'une case vide : de 55 à 85 % selon la longueur du vrai nom, un indice discret. */
function gapWidth(name: string): string {
  const t = Math.min(1, Math.max(0, (name.length - 4) / 26));
  return `${Math.round(55 + 30 * t)}%`;
}

/**
 * Plan de ligne vertical (docs/design.md, Plan de ligne) : tronc commun, fourche, boucle à
 * sens unique, cases vides, surbrillance, défilement automatique et rappel des stations
 * cachées plus haut. Le plan défile dans sa propre boîte : son parent lui donne sa hauteur.
 */
export function LineDiagram({ line, stationName, stateOf, highlight, scrollTo }: LineDiagramProps) {
  const box = useRef<HTMLDivElement>(null);
  const stops = useRef(new Map<string, HTMLLIElement>());
  // La surbrillance dure GLOW_MS : on retient la dernière qui est éteinte.
  const [doneKey, setDoneKey] = useState<number>();
  const glow = highlight && highlight.key !== doneKey ? highlight : undefined;
  const [above, setAbove] = useState({ count: 0, found: 0 });
  const blocks = lineLayout(line);
  const order = layoutStations(blocks);
  const first = order[0];

  // Les stations entièrement au-dessus de la partie visible.
  const measure = () => {
    const el = box.current;
    if (!el) return;
    const top = el.scrollTop;
    let count = 0;
    let found = 0;
    for (const [id, li] of stops.current) {
      if (li.offsetTop + li.offsetHeight <= top + 24) {
        count++;
        if (stateOf(id) === 'found') found++;
      }
    }
    setAbove((a) => (a.count === count && a.found === found ? a : { count, found }));
  };

  // Recalculée après chaque affichage (état des stations, clavier qui s'ouvre) : `measure` ne
  // change l'état que si le compte change.
  useEffect(measure);

  const scrollToStop = useEffectEvent((id: string) => {
    const el = box.current;
    const li = stops.current.get(id);
    if (!el || !li) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    el.scrollTo({
      top: li.offsetTop - el.clientHeight / 2 + li.offsetHeight / 2,
      behavior: reduce ? 'auto' : 'smooth',
    });
  });

  // Un nouveau `key` relance la surbrillance et le défilement.
  const highlightKey = highlight?.key;
  const highlightId = highlight?.id;
  useEffect(() => {
    if (highlightKey === undefined || highlightId === undefined) return;
    scrollToStop(highlightId);
    const timer = window.setTimeout(() => setDoneKey(highlightKey), GLOW_MS);
    return () => window.clearTimeout(timer);
  }, [highlightKey, highlightId]);

  const scrollKey = scrollTo?.key;
  const scrollId = scrollTo?.id;
  useEffect(() => {
    if (scrollKey !== undefined && scrollId !== undefined) scrollToStop(scrollId);
  }, [scrollKey, scrollId]);

  const stop = (id: string, terminusAt: 'top' | 'bottom') => {
    const state = stateOf(id);
    const name = stationName(id);
    const terminus = line.terminus.includes(id);
    const glowing = glow?.id === id;
    const classes = [
      'line-diagram__stop',
      terminus ? `line-diagram__stop--terminus-${terminusAt}` : '',
      state === 'missed' ? 'line-diagram__stop--missed' : '',
      glowing ? 'is-new' : '',
    ].filter(Boolean);
    return (
      <li
        key={id}
        className={classes.join(' ')}
        ref={(el) => {
          if (el) stops.current.set(id, el);
          else stops.current.delete(id);
        }}
      >
        {state === 'hidden' ? (
          <>
            <span className="line-diagram__gap" style={{ width: gapWidth(name) }} />
            <span className="visually-hidden">Station à trouver</span>
          </>
        ) : (
          <span className="line-diagram__name">{name}</span>
        )}
        {glowing && glow.typed && (
          <em className="line-diagram__typed">
            tapé «{NBSP}
            {glow.typed}
            {NBSP}» ✓
          </em>
        )}
      </li>
    );
  };

  /** Une liste de stations. `joinedTop` : la liste part d'un terminus en haut (branche qui rejoint). */
  const list = (ids: string[], joinedTop = false): ReactNode => (
    <ol className="line-diagram__list">
      {ids.map((id, i) => stop(id, (i === 0 && joinedTop) || id === first ? 'top' : 'bottom'))}
    </ol>
  );

  const arms = (n: number, kind: 'fork' | 'join') => (
    <div
      className={`line-diagram__${kind}`}
      style={{ '--branches': n } as CSSProperties}
      aria-hidden="true"
    >
      {Array.from({ length: n - 1 }, (_, k) => (
        <span key={k} className="line-diagram__arm" style={{ '--arm': k + 1 } as CSSProperties} />
      ))}
    </div>
  );

  const block = (b: LayoutBlock, i: number): ReactNode => {
    switch (b.kind) {
      case 'stations':
        return <div key={i}>{list(b.ids)}</div>;
      case 'fork':
        return (
          <div key={i}>
            {i > 0 && arms(b.branches.length, 'fork')}
            <div
              className="line-diagram__columns"
              style={{ '--branches': b.branches.length } as CSSProperties}
            >
              {/* Sans tronc commun (RER, T5.2), chaque colonne part d'un terminus en haut. */}
              {b.branches.map((ids, k) => (
                <div key={k}>{list(ids, i === 0)}</div>
              ))}
            </div>
          </div>
        );
      case 'join':
        return (
          <div key={i}>
            <div
              className="line-diagram__columns"
              style={{ '--branches': b.branches.length } as CSSProperties}
            >
              {b.branches.map((ids, k) => (
                <div key={k}>{list(ids, true)}</div>
              ))}
            </div>
            {arms(b.branches.length, 'join')}
          </div>
        );
      case 'loop':
        return (
          <div key={i}>
            {arms(2, 'fork')}
            <div className="line-diagram__columns" style={{ '--branches': 2 } as CSSProperties}>
              {b.columns.map((c) => (
                <div key={c.towards}>
                  <p className="line-diagram__oneway">
                    <span aria-hidden="true">{c.arrow === 'down' ? '↓' : '↑'}</span>
                    <span className="visually-hidden">
                      Sens unique vers {stationName(c.towards)}
                    </span>
                  </p>
                  {list(c.ids)}
                </div>
              ))}
            </div>
            {arms(2, 'join')}
          </div>
        );
    }
  };

  return (
    <div
      className="line-diagram"
      ref={box}
      onScroll={measure}
      style={{ '--line-color': line.color } as CSSProperties}
      role="region"
      aria-label={`Plan de ligne${NBSP}: ${lineName(line.label, line.mode)}`}
      tabIndex={0}
    >
      {/* Toujours présent (posé par-dessus le plan) : le faire apparaître ne décale rien. */}
      <p className={`line-diagram__more ${above.count > 0 ? '' : 'is-empty'}`} aria-hidden="true">
        ↑ {above.count} {above.count >= 2 ? 'stations' : 'station'} plus haut, {above.found}{' '}
        {above.found >= 2 ? 'trouvées' : 'trouvée'}
      </p>
      {blocks.map(block)}
    </div>
  );
}
