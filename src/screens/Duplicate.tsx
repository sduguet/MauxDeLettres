/** Duplicate express : partie courte jouée seule, bilan des pertes par type d'erreur. */
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { DuplicateGame, summarizeLosses } from '../components/DuplicateGame';
import { Button, Card, Feedback, Field, Segmented, Skeleton } from '../components/ui';
import { engine } from '../lib/dictionary';
import { checkMilestones } from '../lib/activity';
import { today } from '../lib/dates';
import { randomSeed } from '../engine/rng';
import type { DuplicateStep } from '../engine/puzzles';
import { placedTiles } from '../engine/board';
import { RACK_SIZE } from '../engine/letters';
import { useProgress } from '../store/progress';
import { useSettings } from '../store/settings';
import { weaknessProfile } from '../lib/seance';
import type { ExerciseProps } from '../lib/session';

const isBingo = (s: DuplicateStep) => !!s.moves[0] && placedTiles(s.board, s.moves[0]).length === RACK_SIZE;

const ADVICE: Record<string, string> = {
  scrabble: 'Conseil : votre prochaine séance commencera par des scrabbles.',
  cases: 'Conseil : votre prochaine séance commencera par la chasse aux cases chaudes.',
  mots: 'Conseil : votre prochaine séance commencera par la validité des mots.',
  placement: 'Conseil : regardez toujours où votre mot rapporte le plus avant de valider.',
  raccords: 'Conseil : votre prochaine séance commencera par les raccords.',
  strategie: '',
};

export default function Duplicate({ session }: ExerciseProps) {
  const navigate = useNavigate();
  const timerEnabled = useSettings((s) => s.timerEnabled);
  const duplicateSeconds = useSettings((s) => s.duplicateSeconds);
  const [length, setLength] = useState<number>(10);
  const [seconds, setSeconds] = useState<number>(timerEnabled ? duplicateSeconds : 0);
  const [steps, setSteps] = useState<DuplicateStep[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [gameKey, setGameKey] = useState(0);
  const [advice, setAdvice] = useState('');

  const start = async (n: number) => {
    setLoading(true);
    setError(null);
    try {
      const s = await engine('duplicate', `dup:${randomSeed()}`, n);
      if (s.length < Math.min(n, 5)) throw new Error('La partie n’a pas pu être préparée.');
      setSteps(s);
      setGameKey((k) => k + 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  };

  const sessionItems = session?.items;
  useEffect(() => {
    if (sessionItems) void start(sessionItems);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionItems]);

  if (error) {
    return (
      <div className="mdl-page mdl-page--narrow">
        <Feedback kind="error" title="Impossible de préparer la partie.">
          {error}
        </Feedback>
        <Button onClick={() => start(session?.items ?? length)}>Réessayer</Button>
      </div>
    );
  }

  if (loading || (session && !steps)) {
    return (
      <div className="mdl-page mdl-page--narrow">
        <Card>
          <p className="mdl-lead">Préparation de la partie : tirages et tops de chaque coup…</p>
          <Skeleton lines={3} />
        </Card>
      </div>
    );
  }

  if (!steps) {
    return (
      <div className="mdl-page mdl-page--narrow">
        <Card hero>
          <div className="mdl-card__eyebrow">Duplicate express</div>
          <h1>Une partie de Duplicate courte, jouée seule</h1>
          <p className="mdl-lead">Après chaque coup, on joue le top, et le tirage suivant est complété comme en club.</p>
          <Field group label="Longueur">
            <Segmented<number>
              value={length}
              onChange={setLength}
              options={[
                { value: 8, label: '8 coups' },
                { value: 10, label: '10 coups' },
                { value: 40, label: 'Partie complète' },
              ]}
            />
          </Field>
          <Field group label="Chronomètre">
            <Segmented<number>
              value={seconds}
              onChange={setSeconds}
              options={[
                { value: 0, label: 'Sans' },
                { value: 120, label: '2 min par coup' },
                { value: 180, label: '3 min' },
                { value: 300, label: '5 min' },
              ]}
            />
          </Field>
          <div className="mdl-card__footer">
            <Button variant="primary" size="lg" kbd="Entrée" data-enter onClick={() => start(length)}>
              Commencer la partie
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <DuplicateGame
      key={gameKey}
      steps={steps}
      title="Duplicate express"
      source="duplicate"
      timerSeconds={session ? 0 : seconds}
      stepLabel={session?.stepLabel}
      onQuit={session ? session.onQuit : undefined}
      onComplete={(outcomes, t) => {
        const prog = useProgress.getState();
        prog.addDuplicate({
          date: today(),
          moves: steps.length,
          total: t.total,
          top: t.top,
          pct: t.pct,
          losses: summarizeLosses(outcomes),
          tops: outcomes.filter((o) => o.pct >= 100).length,
          bingosFound: outcomes.filter((o, i) => o.pct >= 100 && isBingo(steps[i])).length,
          bingosTotal: steps.filter(isBingo).length,
          kind: 'express',
        });
        prog.logExercise({ kind: 'duplicate', correct: outcomes.filter((o) => o.pct >= 100).length, total: outcomes.length });
        checkMilestones();
        const p = weaknessProfile(useProgress.getState().weaknesses)[0];
        setAdvice(p ? ADVICE[p.group] ?? '' : '');
      }}
      bilanExtra={advice ? <p className="mdl-hint">{advice}</p> : null}
      bilanActions={(t, review) => (
        <>
          {session ? (
            <Button
              variant="primary"
              size="lg"
              kbd="Entrée"
              data-enter
              onClick={() => session.onDone({ correct: t.total, total: t.top, summary: `Duplicate : ${t.pct} % du top` })}
            >
              Continuer la séance
            </Button>
          ) : (
            <Button variant="primary" size="lg" onClick={review}>
              Revoir les coups manqués
            </Button>
          )}
          {!session && (
            <>
              <Button variant="secondary" onClick={() => setSteps(null)}>
                Rejouer une partie
              </Button>
              <Button variant="ghost" onClick={() => navigate('/', { state: { leave: true } })}>
                Accueil
              </Button>
            </>
          )}
        </>
      )}
    />
  );
}
