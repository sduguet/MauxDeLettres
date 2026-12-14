/** Chasse aux cases chaudes : repérer les 3 emplacements les plus rentables. */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { ExerciseShell, ResultSummary, appreciation } from '../components/ExerciseShell';
import { Board, RackView, type OverlayTile } from '../components/Board';
import { MoveNotation, moveOverlay } from '../components/Correction';
import { Badge, Button, Card, Confirm, Feedback, Field, Segmented, Skeleton, StepsBar } from '../components/ui';
import { Timer, useCountdown } from '../components/Timer';
import { engine } from '../lib/dictionary';
import { randomSeed } from '../engine/rng';
import { coordLabel, placedTiles, SIZE, type Move } from '../engine/board';
import { RACK_SIZE } from '../engine/letters';
import type { HotSpotPuzzle } from '../engine/puzzles';
import { useProgress } from '../store/progress';
import { useSettings } from '../store/settings';
import type { ExerciseProps } from '../lib/session';

const cellLabel = (i: number) => coordLabel(Math.floor(i / SIZE), i % SIZE, 'H');

function Round({
  puzzle,
  seconds,
  progress,
  label,
  onQuit,
  last,
  onDone,
}: {
  puzzle: HotSpotPuzzle;
  seconds: number;
  progress: ReactNode;
  label?: string;
  onQuit: () => void;
  last: boolean;
  onDone: (found: number) => void;
}) {
  const [picks, setPicks] = useState<number[]>([]);
  const [revealed, setRevealed] = useState(false);
  const [cursor, setCursor] = useState(112);
  const [confirmFew, setConfirmFew] = useState(false);
  const [show, setShow] = useState<Move | null>(null);
  const timer = useCountdown(seconds, !revealed, puzzle.board);

  const zoneOfCell = useMemo(() => {
    const m = new Map<number, number>();
    puzzle.zones.forEach((z, k) => z.cells.forEach((c) => m.set(c, k)));
    return m;
  }, [puzzle]);
  const foundZones = useMemo(() => new Set(picks.map((p) => zoneOfCell.get(p)).filter((x): x is number => x !== undefined)), [picks, zoneOfCell]);

  const toggle = useCallback(
    (i: number) => {
      if (revealed || puzzle.board[i] !== '.') return;
      setPicks((p) => (p.includes(i) ? p.filter((x) => x !== i) : p.length >= 3 ? p : [...p, i]));
    },
    [revealed, puzzle.board],
  );

  const reveal = useCallback(() => {
    setRevealed(true);
    setConfirmFew(false);
  }, []);

  useEffect(() => {
    if (timer.expired && !revealed) reveal();
  }, [timer.expired, revealed, reveal]);

  const stateRef = useRef({ cursor, revealed, picks });
  stateRef.current = { cursor, revealed, picks };
  const pauseRef = useRef(timer.togglePause);
  pauseRef.current = timer.togglePause;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (document.querySelector('[role="dialog"]') || e.altKey || e.ctrlKey) return;
      const t = e.target as HTMLElement;
      if (t.closest('input, textarea, select')) return;
      const { cursor: c, revealed: rv } = stateRef.current;
      const r = Math.floor(c / SIZE);
      const col = c % SIZE;
      const moves: Record<string, number> = {
        ArrowUp: Math.max(0, r - 1) * SIZE + col,
        ArrowDown: Math.min(SIZE - 1, r + 1) * SIZE + col,
        ArrowLeft: r * SIZE + Math.max(0, col - 1),
        ArrowRight: r * SIZE + Math.min(SIZE - 1, col + 1),
      };
      if (e.key === '3' && !rv) {
        e.preventDefault();
        pauseRef.current();
        return;
      }
      if (e.key in moves && !rv) {
        e.preventDefault();
        setCursor(moves[e.key]);
      } else if ((e.key === 'Enter' || e.key === ' ') && !rv && !t.closest('button')) {
        e.preventDefault();
        toggle(c);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [toggle]);

  const markers = useMemo(() => new Map(picks.map((p, k) => [p, k + 1])), [picks]);
  const zones = revealed
    ? puzzle.zones.map((z, k) => ({ cells: z.cells, rank: k + 1, label: String(z.move.score), found: foundZones.has(k) }))
    : undefined;
  const overlay = show ? moveOverlay(puzzle.board, show) : null;
  const ghost: Map<number, OverlayTile> | undefined = overlay?.ghost;

  return (
    <ExerciseShell
      layout="board"
      title="Cases chaudes"
      prompt={
        <>
          Repérez les 3 emplacements qui rapportent le plus avec ce tirage.
          <span className="mdl-ex__theme">Cliquez une case par emplacement.</span>
        </>
      }
      progress={label ? <span>{label}</span> : undefined}
      topRight={progress}
      onQuit={onQuit}
      board={
        <Board
          board={puzzle.board}
          markers={markers}
          zones={zones}
          ghost={ghost}
          highlight={overlay?.outline}
          cursor={revealed ? null : { index: cursor, dir: 'H' }}
          onCellClick={(i) => {
            setCursor(i);
            toggle(i);
          }}
          interactive={!revealed}
          label="Plateau : cases chaudes"
        />
      }
      actions={
        !revealed ? (
          <Button variant="primary" size="lg" disabled={picks.length === 0} onClick={() => (picks.length < 3 ? setConfirmFew(true) : reveal())}>
            Valider mes {picks.length > 1 ? `${picks.length} cases` : 'cases'}
          </Button>
        ) : (
          <Button variant="primary" size="lg" kbd="Entrée" data-enter onClick={() => onDone(foundZones.size)}>
            {last ? 'Voir le bilan' : 'Grille suivante'}
          </Button>
        )
      }
    >
      <div className="mdl-hotspots__rack">
        <span className="mdl-hint">Tirage :</span> <RackView letters={puzzle.rack} size="sm" />
      </div>
      {timer.enabled && !revealed && <Timer remaining={timer.remaining} total={timer.total} paused={timer.paused} onPause={timer.togglePause} />}
      {!revealed ? (
        <ol className="mdl-hotspots__picks">
          {[0, 1, 2].map((k) => (
            <li key={k}>
              {k + 1}.{' '}
              {picks[k] !== undefined ? (
                <>
                  <span className="mdl-mono">{cellLabel(picks[k])}</span>{' '}
                  <Button variant="ghost" onClick={() => setPicks((p) => p.filter((_, j) => j !== k))}>
                    retirer
                  </Button>
                </>
              ) : (
                '—'
              )}
            </li>
          ))}
        </ol>
      ) : (
        <>
          <Feedback kind={foundZones.size === 3 ? 'success' : 'info'} title={`${foundZones.size} sur 3`}>
            {foundZones.size === 3 ? 'Vous avez repéré les trois meilleurs emplacements.' : 'Survolez une zone pour voir son meilleur coup.'}
          </Feedback>
          <ul className="mdl-hotspots__zones" onMouseLeave={() => setShow(null)}>
            {puzzle.zones.map((z, k) => {
              const bingo = placedTiles(puzzle.board, z.move).length === RACK_SIZE;
              return (
                <li key={k}>
                  <button type="button" className="mdl-movelist__row" onMouseEnter={() => setShow(z.move)} onFocus={() => setShow(z.move)}>
                    <span aria-hidden>{foundZones.has(k) ? '✓' : '×'}</span> Zone {k + 1} · <MoveNotation move={z.move} /> · {z.move.score} pts{' '}
                    {bingo && <Badge>scrabble</Badge>} <span className="mdl-hint">{foundZones.has(k) ? 'trouvée' : 'manquée'}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          {picks.some((p) => !zoneOfCell.has(p)) && (
            <p className="mdl-hint">Les pastilles marquées hors des zones ne rapportaient pas autant.</p>
          )}
        </>
      )}
      <Confirm
        open={confirmFew}
        title={`Valider avec ${picks.length} case${picks.length > 1 ? 's' : ''} ?`}
        confirmLabel="Valider"
        cancelLabel="Continuer à chercher"
        onCancel={() => setConfirmFew(false)}
        onConfirm={reveal}
      />
    </ExerciseShell>
  );
}

export default function CasesChaudes({ session }: ExerciseProps) {
  const navigate = useNavigate();
  const timerEnabled = useSettings((s) => s.timerEnabled);
  const hotSeconds = useSettings((s) => s.hotSpotSeconds);
  const [seconds, setSeconds] = useState(timerEnabled ? hotSeconds : 0);
  const [count, setCount] = useState(3);
  const [started, setStarted] = useState(!!session);
  const n = session?.items ?? count;
  const [puzzles, setPuzzles] = useState<(HotSpotPuzzle | null)[]>([]);
  const [index, setIndex] = useState(0);
  const [found, setFound] = useState<number[]>([]);
  const [error, setError] = useState<string | null>(null);
  const quit = session ? session.onQuit : () => navigate('/exercices');

  useEffect(() => {
    if (!started) return;
    // Grille courante et suivante préparées à l'avance.
    for (const k of [index, index + 1]) {
      if (k >= n || puzzles[k] !== undefined) continue;
      setPuzzles((p) => {
        const c = [...p];
        c[k] = null;
        return c;
      });
      engine('hotSpots', `chaud:${randomSeed()}`)
        .then((pz) =>
          setPuzzles((p) => {
            const c = [...p];
            c[k] = pz;
            return c;
          }),
        )
        .catch((e) => setError(String(e instanceof Error ? e.message : e)));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started, index, n]);

  if (!started) {
    return (
      <div className="mdl-page mdl-page--narrow">
        <Card hero>
          <div className="mdl-card__eyebrow">Chasse aux cases chaudes</div>
          <h1>Où rapporte ce tirage ?</h1>
          <p className="mdl-lead">Sans chercher le mot exact, repérez sur la grille les trois emplacements qui rapportent le plus avec votre tirage.</p>
          <Field group label="Nombre de grilles">
            <Segmented<number> value={count} onChange={setCount} options={[3, 5].map((v) => ({ value: v, label: String(v) }))} />
          </Field>
          <Field group label="Chronomètre">
            <Segmented<number>
              value={seconds}
              onChange={setSeconds}
              options={[
                { value: 0, label: 'Sans' },
                { value: 20, label: '20 s' },
                { value: 40, label: '40 s' },
              ]}
            />
          </Field>
          <div className="mdl-card__footer">
            <Button variant="primary" size="lg" kbd="Entrée" data-enter onClick={() => setStarted(true)}>
              Commencer
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  if (error) return <div className="mdl-page mdl-page--narrow"><Feedback kind="error" title="La grille n’a pas pu être préparée.">{error}</Feedback></div>;

  if (index >= n) {
    const total = found.reduce((s, x) => s + x, 0);
    const pct = Math.round((total / (n * 3)) * 100);
    return (
      <div className="mdl-page mdl-page--narrow">
        <ResultSummary
          eyebrow="Cases chaudes"
          big={`${total} sur ${n * 3}`}
          sub="emplacements repérés"
          pct={pct}
          phrase={appreciation(pct)}
          actions={
            session ? (
              <Button variant="primary" size="lg" kbd="Entrée" data-enter onClick={() => session.onDone({ correct: total, total: n * 3, summary: `${total} cases chaudes sur ${n * 3}` })}>
                Continuer la séance
              </Button>
            ) : (
              <>
                <Button
                  variant="primary"
                  size="lg"
                  kbd="Entrée"
                  data-enter
                  onClick={() => {
                    setPuzzles([]);
                    setFound([]);
                    setIndex(0);
                  }}
                >
                  Nouvelle série
                </Button>
                <Button variant="ghost" onClick={() => navigate('/exercices')}>
                  Autres exercices
                </Button>
              </>
            )
          }
        />
      </div>
    );
  }

  const pz = puzzles[index];
  if (!pz) return <div className="mdl-page"><Card><p className="mdl-lead">Préparation de la grille…</p><Skeleton lines={3} /></Card></div>;
  return (
    <Round
      key={index}
      puzzle={pz}
      seconds={session ? 0 : seconds}
      progress={<StepsBar total={n} current={index} label={`Grille ${index + 1} sur ${n}`} />}
      label={session?.stepLabel}
      onQuit={quit}
      last={index + 1 >= n}
      onDone={(f) => {
        const prog = useProgress.getState();
        if (f < 3) prog.addWeakness({ kind: 'casesChaudes', weight: 3 - f });
        const all = [...found, f];
        setFound(all);
        if (all.length === n) {
          const t = all.reduce((s, x) => s + x, 0);
          prog.logExercise({ kind: 'casesChaudes', correct: t, total: n * 3 }, `${t} sur ${n * 3}`);
        }
        setIndex(index + 1);
      }}
    />
  );
}
