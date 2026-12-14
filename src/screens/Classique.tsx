/** Puzzles stratégiques de Classique : reliquat, échange, défense. */
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { ExerciseShell, ResultSummary, appreciation } from '../components/ExerciseShell';
import { Board, RackView } from '../components/Board';
import { MoveNotation, moveOverlay } from '../components/Correction';
import { Badge, Button, Card, Feedback, Skeleton, StepsBar } from '../components/ui';
import { engine } from '../lib/dictionary';
import { explainOption, type StrategicOption } from '../engine/strategy';
import { randomSeed } from '../engine/rng';
import type { ClassiquePuzzle } from '../engine/puzzles';
import { useProgress } from '../store/progress';
import type { ExerciseProps } from '../lib/session';

const LETTERS = ['A', 'B', 'C', 'D'];

function verdict(o: StrategicOption, best: StrategicOption): { label: string; variant: 'success' | 'info' | 'warning' } {
  if (o === best) return { label: 'Meilleur choix', variant: 'success' };
  if (o.equity >= best.equity - 5) return { label: 'Bon', variant: 'info' };
  return { label: 'Risqué', variant: 'warning' };
}

function themes(p: ClassiquePuzzle): string[] {
  const t = new Set<string>(['Reliquat']);
  if (p.options.some((o) => o.kind === 'echange')) t.add('Échange');
  if (p.options.some((o) => o.opened > 0)) t.add('Défense');
  if (p.bagCount <= 7) t.add('Fin de partie');
  return [...t];
}

function Round({ p, progress, label, onQuit, last, onDone }: { p: ClassiquePuzzle; progress: ReactNode; label?: string; onQuit: () => void; last: boolean; onDone: (ok: boolean) => void }) {
  const [choice, setChoice] = useState<number | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const best = p.options[p.bestIndex];
  const shown = hover ?? choice;
  const shownOpt = shown !== null ? p.options[shown] : null;
  const overlay = useMemo(() => (shownOpt?.move ? moveOverlay(p.board, shownOpt.move) : null), [shownOpt, p.board]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (document.querySelector('[role="dialog"]') || e.altKey || e.ctrlKey) return;
      const k = e.key.toUpperCase();
      const idx = '1234'.indexOf(k) >= 0 ? '1234'.indexOf(k) : LETTERS.indexOf(k);
      if (!confirmed && idx >= 0 && idx < p.options.length) {
        e.preventDefault();
        setChoice(idx);
      } else if (e.key === 'Enter' && !(e.target as HTMLElement).closest('button')) {
        e.preventDefault();
        if (!confirmed && choice !== null) setConfirmed(true);
        else if (confirmed) onDone(choice === p.bestIndex);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [confirmed, choice, p, onDone]);

  return (
    <ExerciseShell
      layout="board"
      title="Classique · Stratégie"
      prompt="Quel est le meilleur coup ?"
      progress={label ? <span>{label}</span> : undefined}
      topRight={progress}
      onQuit={onQuit}
      board={<Board board={p.board} ghost={overlay?.ghost} highlight={overlay?.outline} label="Plateau de la partie en cours" />}
      actions={
        !confirmed ? (
          <Button variant="primary" size="lg" kbd="Entrée" disabled={choice === null} onClick={() => setConfirmed(true)}>
            Choisir ce coup
          </Button>
        ) : (
          <Button variant="primary" size="lg" kbd="Entrée" onClick={() => onDone(choice === p.bestIndex)}>
            {last ? 'Voir le bilan' : 'Puzzle suivant'}
          </Button>
        )
      }
    >
      <p className="mdl-classique__scores">
        Vous : <strong>{p.scores.me}</strong> · Adversaire : <strong>{p.scores.opponent}</strong>
        <br />
        Reste dans le sac : {p.bagCount} lettre{p.bagCount > 1 ? 's' : ''}
      </p>
      <div className="mdl-classique__rack">
        <span className="mdl-hint">Votre chevalet :</span> <RackView letters={p.rack} size="sm" />
      </div>
      <div className="mdl-classique__themes">
        {themes(p).map((t) => (
          <Badge key={t}>{t}</Badge>
        ))}
      </div>
      <div className="mdl-options" role="radiogroup" aria-label="Options" onMouseLeave={() => setHover(null)}>
        {p.options.map((o, i) => {
          const v = verdict(o, best);
          const explain = confirmed && (i === choice || i === p.bestIndex);
          return (
            <button
              key={i}
              type="button"
              role="radio"
              aria-checked={choice === i}
              disabled={confirmed}
              className={`mdl-option ${choice === i ? 'is-selected' : ''} ${confirmed && i === p.bestIndex ? 'is-best' : ''}`}
              onMouseEnter={() => setHover(i)}
              onFocus={() => setHover(i)}
              onClick={() => setChoice(i)}
            >
              <span className="mdl-option__letter">{LETTERS[i]}</span>
              <span className="mdl-option__main">
                {o.kind === 'echange' ? (
                  <span>
                    Échanger <span className="mdl-mono">{o.exchange}</span> · 0 pt
                  </span>
                ) : (
                  <span>
                    <MoveNotation move={o.move!} /> · {o.score} pts
                  </span>
                )}
                <span className="mdl-option__leave">Reliquat : {o.leave ? o.leave.split('').join(' ') : 'aucun'}</span>
                {confirmed && (
                  <span className="mdl-option__verdict">
                    <Badge variant={v.variant}>{v.label}</Badge>
                  </span>
                )}
                {explain && (
                  <span className="mdl-option__explain">
                    {explainOption(o, p.board).map((s, k) => (
                      <span key={k}>{s} </span>
                    ))}
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>
      {confirmed && (
        <Feedback kind={choice === p.bestIndex ? 'success' : 'info'} title={choice === p.bestIndex ? 'Meilleur choix trouvé.' : `Le meilleur choix était ${LETTERS[p.bestIndex]}.`}>
          Le meilleur choix équilibre les points de ce tour, la qualité du reliquat et les cases laissées à l’adversaire.
        </Feedback>
      )}
    </ExerciseShell>
  );
}

export default function Classique({ session }: ExerciseProps) {
  const navigate = useNavigate();
  const n = session?.items ?? 5;
  const [puzzles, setPuzzles] = useState<(ClassiquePuzzle | null)[]>([]);
  const [index, setIndex] = useState(0);
  const [results, setResults] = useState<boolean[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [round, setRound] = useState(0);
  const quit = session ? session.onQuit : () => navigate('/exercices');

  useEffect(() => {
    // Pas d’annulation : un résultat arrivé après un changement d’étape reste utile (sinon la case resterait « en cours »).
    for (const k of [index, index + 1]) {
      if (k >= n || puzzles[k] !== undefined) continue;
      setPuzzles((p) => {
        const c = [...p];
        c[k] = null;
        return c;
      });
      engine('classique', `classique:${randomSeed()}`)
        .then((pz) =>
          setPuzzles((p) => {
            const c = [...p];
            c[k] = pz;
            return c;
          }),
        )
        .catch((e) => setError(e instanceof Error ? e.message : String(e)));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, n, round]);

  if (error) return <div className="mdl-page mdl-page--narrow"><Feedback kind="error" title="Le puzzle n’a pas pu être préparé.">{error}</Feedback></div>;

  if (index >= n) {
    const ok = results.filter(Boolean).length;
    const pct = Math.round((ok / n) * 100);
    return (
      <div className="mdl-page mdl-page--narrow">
        <ResultSummary
          eyebrow="Puzzles de Classique"
          big={`${ok} sur ${n}`}
          sub="meilleurs choix trouvés"
          pct={pct}
          phrase={appreciation(pct)}
          actions={
            session ? (
              <Button variant="primary" size="lg" kbd="Entrée" data-enter onClick={() => session.onDone({ correct: ok, total: n, summary: `${ok} meilleurs choix sur ${n} en Classique` })}>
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
                    setResults([]);
                    setIndex(0);
                    setRound((r) => r + 1);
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

  const p = puzzles[index];
  if (!p)
    return (
      <div className="mdl-page">
        <Card>
          <p className="mdl-lead">Préparation de la position…</p>
          <Skeleton lines={3} />
        </Card>
      </div>
    );
  return (
    <Round
      key={`${round}-${index}`}
      p={p}
      progress={<StepsBar total={n} current={index} label={`Puzzle ${index + 1} sur ${n}`} />}
      label={session?.stepLabel}
      onQuit={quit}
      last={index + 1 >= n}
      onDone={(ok) => {
        if (!ok) useProgress.getState().addWeakness({ kind: 'strategie', weight: 1 });
        const all = [...results, ok];
        setResults(all);
        if (all.length === n) useProgress.getState().logExercise({ kind: 'classique', correct: all.filter(Boolean).length, total: n });
        setIndex(index + 1);
      }}
    />
  );
}
