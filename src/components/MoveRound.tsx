/** Phase de recherche d'un coup sur le plateau (puzzle, duplicate, dimanche, révision sur grille). */
import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react';
import { evaluatePlacement } from '../engine/validate';
import { getLexicon } from '../lib/dictionary';
import type { PlacedTile } from '../engine/board';
import { Board, Rack } from './Board';
import { ExerciseShell, ConfidenceToggle } from './ExerciseShell';
import { Button, Confirm, Feedback, Modal } from './ui';
import { Timer, useCountdown } from './Timer';
import { useMoveInput } from './useMoveInput';
import { moveCells, placedTiles, ROW_LABELS, coordLabel, type Move } from '../engine/board';
import { RACK_SIZE } from '../engine/letters';
import { useSettings } from '../store/settings';

export interface RoundResult {
  move: Move | null;
  score: number;
  invalidWord?: string;
  revealed: boolean;
  hints: number;
  late: boolean;
  sure: boolean | null;
}

export interface MoveRoundProps {
  board: string;
  rack: string;
  moves: Move[];
  lastMove?: Move;
  title: string;
  level?: string;
  prompt?: ReactNode;
  progress?: ReactNode;
  timerSeconds: number;
  allowHints: boolean;
  /** Nombre de corrections autorisées après un mot invalide. */
  corrections: number;
  showTop?: boolean;
  allowReveal?: boolean;
  allowPass?: boolean;
  passLabel?: string;
  extra?: ReactNode;
  guard?: boolean;
  quitTo?: string;
  onQuit?: () => void;
  onResult: (r: RoundResult) => void;
  footnote?: ReactNode;
}

export function MoveRound(props: MoveRoundProps) {
  const { board, rack, moves, lastMove, timerSeconds, allowHints, corrections, onResult } = props;
  const showScore = useSettings((s) => s.showProvisionalScore);
  const notationOpenDefault = useSettings((s) => s.notationOpen);
  const setSettings = useSettings((s) => s.set);
  const [hints, setHints] = useState(0);
  const [confirmHint, setConfirmHint] = useState(false);
  const [confirmReveal, setConfirmReveal] = useState(false);
  const [confirmPass, setConfirmPass] = useState(false);
  const [invalid, setInvalid] = useState<{ words: string[]; correctionsLeft: number } | null>(null);
  const [correctionsLeft, setCorrectionsLeft] = useState(corrections);
  const [sure, setSure] = useState<boolean | null>(null);
  const [notationOpen, setNotationOpen] = useState(notationOpenDefault);
  const timer = useCountdown(timerSeconds, true, `${board}|${rack}`);
  const top = moves[0];

  const finish = useCallback(
    (r: Omit<RoundResult, 'hints' | 'late' | 'sure'>) => onResult({ ...r, hints, late: timer.expired, sure }),
    [onResult, hints, timer.expired, sure],
  );

  const evaluateTiles = useEvaluate(board);
  const submitRef = useRef<() => void>(() => {});
  const input = useMoveInput({
    board,
    rack,
    enabled: !timer.paused && !invalid,
    onSubmit: () => submitRef.current(),
    onPause: timer.enabled ? timer.togglePause : undefined,
  });

  submitRef.current = () => {
    const tiles = input.pendingTiles();
    if (!tiles.length) return;
    const final = evaluateTiles(tiles);
    if (!final || final.error) return;
    const bad = final.words.filter((w) => !w.valid).map((w) => w.word.toUpperCase());
    if (bad.length) {
      if (correctionsLeft > 0) {
        setInvalid({ words: bad, correctionsLeft });
        return;
      }
      finish({ move: final.move ?? null, score: 0, invalidWord: bad.join(', '), revealed: false });
      return;
    }
    finish({ move: final.move!, score: final.score, revealed: false });
  };

  const geometryError = useMemo(() => {
    if (input.notation.trim()) return input.notationError;
    if (!input.result) return null;
    return input.result.error ?? null;
  }, [input.notation, input.notationError, input.result]);

  const provisional = useMemo(() => {
    if (input.notation.trim()) {
      const t = input.pendingTiles();
      if (!t.length || input.notationError) return null;
      const r = evaluateTiles(t);
      return r && !r.error ? r.score : null;
    }
    return input.result && !input.result.error ? input.result.score : null;
  }, [input, evaluateTiles]);

  const hintText = useMemo(() => {
    if (!top) return [];
    const isBingo = placedTiles(board, top).length === RACK_SIZE;
    const out = [isBingo ? 'Le top est un scrabble.' : 'Le top n’est pas un scrabble.'];
    out.push(top.dir === 'H' ? `Le top passe par la ligne ${ROW_LABELS[top.row]}.` : `Le top passe par la colonne ${top.col + 1}.`);
    out.push(`Le top commence en ${coordLabel(top.row, top.col, top.dir)} (${top.dir === 'H' ? 'horizontal' : 'vertical'}).`);
    return out;
  }, [top, board]);

  const lastSet = useMemo(() => (lastMove ? new Set(moveCells(lastMove).filter((i) => board[i] !== '.')) : undefined), [lastMove, board]);

  const canSubmit = (input.hasTiles || (!!input.notation.trim() && !input.notationError)) && !geometryError;

  return (
    <ExerciseShell
      layout="board"
      title={props.title}
      level={props.level}
      prompt={props.prompt}
      progress={props.progress}
      guardQuit={props.guard}
      quitTo={props.quitTo}
      onQuit={props.onQuit}
      board={
        <Board
          board={board}
          lastMove={lastSet}
          blurred={timer.paused}
          label="Plateau de jeu"
          {...input.boardProps}
        />
      }
      actions={
        <>
          <ConfidenceToggle value={sure} onChange={setSure} />
          {geometryError && <p className="mdl-status mdl-status--info">ⓘ {geometryError}</p>}
          <Button variant="primary" size="lg" kbd="Entrée" disabled={!canSubmit} onClick={() => submitRef.current()}>
            Valider le coup
          </Button>
          {!canSubmit && !geometryError && <p className="mdl-hint">Posez au moins une lettre pour valider.</p>}
          <div className="mdl-ex__secondary">
            {allowHints && hints < 3 && (
              <Button variant="secondary" onClick={() => setConfirmHint(true)}>
                Indice {hints > 0 ? `(${hints}/3)` : ''}
              </Button>
            )}
            {props.allowReveal && (
              <Button variant="ghost" onClick={() => setConfirmReveal(true)}>
                Voir la solution
              </Button>
            )}
            {props.allowPass && (
              <Button variant="ghost" onClick={() => setConfirmPass(true)}>
                {props.passLabel ?? 'Passer ce coup'}
              </Button>
            )}
          </div>
          {props.footnote && <p className="mdl-hint">{props.footnote}</p>}
        </>
      }
    >
      {props.showTop && top && <p className="mdl-ex__topvalue">Le top vaut {top.score} points.</p>}
      {timer.enabled && <Timer remaining={timer.remaining} total={timer.total} paused={timer.paused} onPause={timer.togglePause} />}
      {timer.paused && <Feedback kind="info" title="En pause.">Appuyez sur « Reprendre » ou sur la touche 3.</Feedback>}
      <div style={timer.paused ? { filter: 'blur(8px)', pointerEvents: 'none' } : undefined}>
        <Rack {...input.rackProps} />
      </div>
      <p className="mdl-status" aria-live="polite">
        {input.message ??
          (showScore ? (provisional !== null ? `Score provisoire : ${provisional} points` : 'Score provisoire : —') : ' ')}
      </p>
      {hints > 0 && (
        <ul className="mdl-hints">
          {hintText.slice(0, hints).map((h, i) => (
            <li key={i}>
              Indice {i + 1} : {h}
            </li>
          ))}
        </ul>
      )}
      <details
        className="mdl-notationbox"
        open={notationOpen}
        onToggle={(e) => {
          const o = (e.target as HTMLDetailsElement).open;
          setNotationOpen(o);
          setSettings({ notationOpen: o });
        }}
      >
        <summary>Saisir en notation</summary>
        <label className="mdl-field">
          <span className="mdl-field__label">Notation (ex. : H4 RAVIER horizontal, ou 4H RAVIER vertical ; minuscule = joker)</span>
          <input
            className="mdl-input mdl-mono"
            placeholder="H4 RAVIER"
            value={input.notation}
            disabled={timer.paused}
            spellCheck={false}
            autoComplete="off"
            onChange={(e) => input.setNotation(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                submitRef.current();
              }
            }}
          />
        </label>
      </details>
      <p className="mdl-hint mdl-shortcuts">
        Cliquez une case puis tapez vos lettres · Espace : changer de sens · Maj + lettre : joker · Retour arrière : reprendre · Échap : tout reprendre
      </p>
      {props.extra}
      {input.jokerModal}
      <Confirm
        open={confirmHint}
        title={`Prendre l’indice ${hints + 1} ?`}
        confirmLabel="Voir l’indice"
        cancelLabel="Continuer à chercher"
        onCancel={() => setConfirmHint(false)}
        onConfirm={() => {
          setHints((h) => h + 1);
          setConfirmHint(false);
        }}
      >
        L’indice sera noté dans le corrigé.
      </Confirm>
      <Confirm
        open={confirmReveal}
        title="Voir la solution ?"
        confirmLabel="Voir la solution"
        cancelLabel="Continuer à chercher"
        onCancel={() => setConfirmReveal(false)}
        onConfirm={() => {
          setConfirmReveal(false);
          finish({ move: null, score: 0, revealed: true });
        }}
      >
        Ce coup sera compté comme révélé (0 %).
      </Confirm>
      <Confirm
        open={confirmPass}
        title="Passer ce coup ?"
        confirmLabel="Passer"
        cancelLabel="Continuer à chercher"
        onCancel={() => setConfirmPass(false)}
        onConfirm={() => {
          setConfirmPass(false);
          finish({ move: null, score: 0, revealed: false });
        }}
      >
        Il comptera 0 point.
      </Confirm>
      <Modal
        open={!!invalid}
        title="Ce mot n’est pas dans l’ODS"
        onClose={() => setInvalid(null)}
        actions={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                const words = invalid!.words;
                const t = input.pendingTiles();
                const r = evaluateTiles(t);
                setInvalid(null);
                finish({ move: r?.move ?? null, score: 0, invalidWord: words.join(', '), revealed: false });
              }}
            >
              Le maintenir (0 point)
            </Button>
            <Button
              variant="primary"
              data-autofocus
              onClick={() => {
                setCorrectionsLeft((c) => c - 1);
                setInvalid(null);
              }}
            >
              Corriger mon coup
            </Button>
          </>
        }
      >
        <p>
          Ce coup forme {invalid && invalid.words.length > 1 ? 'des mots qui ne sont' : 'un mot qui n’est'} pas dans l’ODS : « {invalid?.words.join(' », « ')} ».
        </p>
        <p>Vous pouvez le corriger {invalid?.correctionsLeft === 1 ? 'une fois' : `${invalid?.correctionsLeft} fois`}.</p>
      </Modal>
    </ExerciseShell>
  );
}


function useEvaluate(board: string) {
  return useCallback((tiles: PlacedTile[]) => (tiles.length ? evaluatePlacement(getLexicon().dawg, board, tiles) : null), [board]);
}
