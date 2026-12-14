/** Corrigé pédagogique : résultat, meilleurs coups (survol = aperçu sur le plateau), pourquoi le top, fiche mot. */
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { moveCells, moveCoord, moveKey, placedTiles, type Move } from '../engine/board';
import { describeMove } from '../engine/analysis';
import { getLexicon } from '../lib/dictionary';
import { RACK_SIZE } from '../engine/letters';
import { Badge, Button, Feedback, ProgressBar } from './ui';
import { Definition, ReviewToggle, WordFacts } from './WordInfo';
import type { NoteContext, NoteSource } from '../store/notebook';
import type { OverlayTile } from './Board';
import { isBlankTile } from '../engine/board';

export function moveOverlay(board: string, move: Move | null): { ghost: Map<number, OverlayTile>; outline: Set<number> } | null {
  if (!move) return null;
  const ghost = new Map<number, OverlayTile>();
  for (const t of placedTiles(board, move)) ghost.set(t.r * 15 + t.c, { letter: t.letter, blank: t.blank });
  return { ghost, outline: new Set(moveCells(move)) };
}

export function MoveNotation({ move }: { move: Move }) {
  return (
    <span className="mdl-notation">
      <span className="mdl-notation__coord">{moveCoord(move)}</span>{' '}
      {[...move.word].map((ch, i) => (
        <span key={i} className={isBlankTile(ch) ? 'mdl-joker-letter' : undefined}>
          {isBlankTile(ch) ? ch : ch}
        </span>
      ))}
    </span>
  );
}

export interface CorrectionProps {
  board: string;
  moves: Move[];
  played: Move | null;
  playedScore: number;
  invalidWord?: string;
  revealed?: boolean;
  hints?: number;
  lateTimer?: boolean;
  onShow: (move: Move | null) => void;
  compact?: boolean;
  source: NoteSource;
  context?: NoteContext;
  actions?: ReactNode;
  comment?: ReactNode;
}

export function Correction({
  board,
  moves,
  played,
  playedScore,
  invalidWord,
  revealed,
  hints,
  lateTimer,
  onShow,
  compact,
  source,
  context,
  actions,
  comment,
}: CorrectionProps) {
  const top = moves[0];
  const [expanded, setExpanded] = useState(false);
  const [pinned, setPinned] = useState<Move | null>(null);
  const [hover, setHover] = useState<Move | null>(null);
  const pct = top ? Math.round((playedScore / top.score) * 100) : 0;
  const foundTop = !!played && top && playedScore >= top.score;

  const list = useMemo(() => {
    const visible = moves.slice(0, expanded ? 10 : 6);
    if (played && !visible.some((m) => moveKey(m) === moveKey(played) || (m.word.toUpperCase() === played.word.toUpperCase() && m.row === played.row && m.col === played.col && m.dir === played.dir))) {
      return [...visible, played].sort((a, b) => b.score - a.score);
    }
    return visible;
  }, [moves, expanded, played]);

  const focus = hover ?? pinned ?? top;
  useEffect(() => {
    onShow(hover ?? pinned ?? null);
  }, [hover, pinned, onShow]);

  const info = useMemo(() => (top ? describeMove(getLexicon().dawg, board, top) : null), [board, top]);
  const playedInfo = useMemo(() => (played && top && !foundTop ? describeMove(getLexicon().dawg, board, played) : null), [played, top, foundTop, board]);

  if (!top) return <Feedback kind="info" title="Aucun coup possible avec ce tirage." />;

  const isPlayed = (m: Move) => !!played && m.word.toUpperCase() === played.word.toUpperCase() && m.row === played.row && m.col === played.col && m.dir === played.dir;
  const placementTip = (() => {
    if (!played || foundTop) return null;
    const same = moves.find((m) => m.word.toUpperCase() === played.word.toUpperCase() && m.score > playedScore);
    if (same && !isPlayed(same)) return `Votre mot était bon, mais à une autre place : en ${moveCoord(same)}, il valait ${same.score - playedScore} points de plus.`;
    return null;
  })();

  return (
    <div className={`mdl-correction ${compact ? 'is-compact' : ''}`}>
      <div className="mdl-correction__result">
        {revealed ? (
          <Feedback kind="info" title="Solution révélée." />
        ) : invalidWord ? (
          <Feedback kind="error" title="Pas tout à fait.">
            Ce coup n’était pas valide : « {invalidWord} » n’est pas dans l’ODS. Il compte 0.
          </Feedback>
        ) : !played ? (
          <Feedback kind="info" title="Coup passé : 0 point." />
        ) : foundTop ? (
          <Feedback kind="success" title="Juste.">
            {played.word.toUpperCase() === top.word.toUpperCase() ? 'Vous avez trouvé le top !' : 'Votre coup vaut autant que le top.'}
          </Feedback>
        ) : (
          <div className="mdl-correction__yours">
            Votre coup : <MoveNotation move={played} /> · <strong>{playedScore} points</strong>
          </div>
        )}
        <ProgressBar value={pct} label={`${pct} % du top`} />
        <div className="mdl-correction__tags">
          {hints ? <Badge>avec {hints} indice{hints > 1 ? 's' : ''}</Badge> : null}
          {lateTimer && <Badge>hors temps</Badge>}
        </div>
      </div>

      <section className="mdl-correction__best" aria-label="Les meilleurs coups">
      <h3 className="mdl-correction__h">Les meilleurs coups</h3>
      <ol className="mdl-movelist" onMouseLeave={() => setHover(null)}>
        {list.map((m, i) => {
          const gap = m.score - top.score;
          const bingo = placedTiles(board, m).length === RACK_SIZE;
          const active = focus && moveKey(focus) === moveKey(m);
          return (
            <li key={moveKey(m) + i}>
              <button
                type="button"
                className={`mdl-movelist__row ${active ? 'is-active' : ''} ${pinned && moveKey(pinned) === moveKey(m) ? 'is-pinned' : ''}`}
                onMouseEnter={() => setHover(m)}
                onFocus={() => setHover(m)}
                onBlur={() => setHover(null)}
                onClick={() => setPinned((p) => (p && moveKey(p) === moveKey(m) ? null : m))}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                    e.preventDefault();
                    const li = (e.currentTarget.parentElement as HTMLElement)[e.key === 'ArrowDown' ? 'nextElementSibling' : 'previousElementSibling'];
                    (li?.querySelector('button') as HTMLButtonElement | null)?.focus();
                  }
                }}
              >
                <span className="mdl-movelist__rank">{moves.indexOf(m) >= 0 ? moves.indexOf(m) + 1 : '–'}</span>
                <MoveNotation move={m} />
                <span className="mdl-movelist__tags">
                  {i === 0 && m.score === top.score && <Badge variant="info">★ top</Badge>}
                  {isPlayed(m) && <Badge>vous</Badge>}
                  {bingo && <Badge>scrabble</Badge>}
                  {pinned && moveKey(pinned) === moveKey(m) && <Badge variant="success">sur le plateau</Badge>}
                </span>
                <span className="mdl-movelist__score">{m.score}</span>
                <span className="mdl-movelist__gap">{gap === 0 ? '—' : `−${-gap}`}</span>
              </button>
            </li>
          );
        })}
      </ol>
      {moves.length > 6 && (
        <Button variant="ghost" onClick={() => setExpanded((e) => !e)}>
          {expanded ? 'Voir moins ▴' : 'Voir les 10 coups ▾'}
        </Button>
      )}
      <p className="mdl-hint">Survolez ou cliquez un coup pour le voir sur le plateau.</p>
      </section>

      {info && (
        <>
          <h3 className="mdl-correction__h">Pourquoi {top.word.toUpperCase()} est le top</h3>
          <ul className="mdl-why">
            {info.reasons.map((r, i) => (
              <li key={i}>{r}</li>
            ))}
            {placementTip && <li>{placementTip}</li>}
            {playedInfo && !placementTip && played && (
              <li>
                Votre coup {played.word.toUpperCase()} rapporte {playedScore} points
                {playedInfo.wordMultipliers.length === 0 && info.wordMultipliers.length > 0 ? ', sans case mot compte double ou triple' : ''}.
              </li>
            )}
          </ul>
        </>
      )}
      {comment}

      <div className="mdl-wordcard">
        <h3 className="mdl-wordcard__word">{focus.word.toUpperCase()}</h3>
        <Definition word={focus.word.toUpperCase()} collapsed={compact} />
        <WordFacts word={focus.word.toUpperCase()} />
        <ReviewToggle word={top.word.toUpperCase()} source={source} context={context} defaultChecked={!foundTop} />
      </div>
      {actions && <div className="mdl-correction__actions">{actions}</div>}
    </div>
  );
}
