/** Grand puzzle du dimanche : cinq coups enchaînés de Duplicate, corrigé commenté. */
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { DuplicateGame, summarizeLosses } from '../components/DuplicateGame';
import { Button, Card, Feedback, Skeleton } from '../components/ui';
import { engine, getLexicon } from '../lib/dictionary';
import { markDayFromPuzzle, checkMilestones } from '../lib/activity';
import { lastSunday, longDate, today } from '../lib/dates';
import { describeMove } from '../engine/analysis';
import { hashString } from '../engine/rng';
import { moveCoord, placedTiles } from '../engine/board';
import { RACK_SIZE } from '../engine/letters';
import type { DuplicateStep } from '../engine/puzzles';
import { useProgress } from '../store/progress';
import { useContent, allPuzzles } from '../store/content';
import { toast } from '../components/Toast';

/** Commentaire rédigé automatiquement pour chaque coup, à partir de la position. */
export function autoComment(step: DuplicateStep, n: number): string {
  const lex = getLexicon();
  const top = step.moves[0];
  if (!top) return '';
  const info = describeMove(lex.dawg, step.board, top);
  const close = step.moves.filter((m) => m.score >= top.score * 0.9).length - 1;
  const parts: string[] = [];
  const hasBlank = step.rack.includes('?');
  if (info.bingo) {
    parts.push(
      `Coup ${n} : avec ${step.rack.replace('?', ' + joker')}, il fallait voir le scrabble ${top.word.toUpperCase()}${info.bingoThrough ? ', qui s’appuie sur une lettre du plateau' : ''}.`,
    );
  } else if (hasBlank) {
    parts.push(`Coup ${n} : le tirage contient un joker, mais aucun scrabble ne passe ; ${top.word.toUpperCase()} en ${moveCoord(top)} rapporte le plus.`);
  } else {
    parts.push(`Coup ${n} : pas de scrabble possible ; le top ${top.word.toUpperCase()} rapporte ${top.score} points.`);
  }
  if (info.wordMultipliers.length) parts.push(`La clé est la case ${info.wordMultipliers[0].label} en ${info.wordMultipliers[0].coord}.`);
  else if (info.heavyOnPremium.length) parts.push(`La clé est le ${info.heavyOnPremium[0].letter} posé sur une ${info.heavyOnPremium[0].premium}.`);
  if (close === 0) parts.push('Aucun autre coup n’en approche : c’était le coup à trouver.');
  else if (close >= 4) parts.push(`${close} autres coups sont à moins de 10 % : un coup où l’on perd peu, même sans le top.`);
  const second = step.moves[1];
  if (second && placedTiles(step.board, second).length === RACK_SIZE && !info.bingo) parts.push(`Notez que le scrabble ${second.word.toUpperCase()} rapporte moins : ${second.score} points.`);
  return parts.join(' ');
}

export default function Dimanche() {
  const navigate = useNavigate();
  const sunday = lastSunday(today());
  const puzzleId = `dimanche:${sunday}`;
  const already = useProgress((s) => s.puzzles.find((p) => p.puzzleId === puzzleId));
  const custom = useContent((s) => allPuzzles(s).find((p) => p.date === sunday && p.comment));
  const [steps, setSteps] = useState<DuplicateStep[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [started, setStarted] = useState(false);

  useEffect(() => {
    let alive = true;
    const skip = 6 + (hashString(sunday) % 5);
    engine('duplicate', `dimanche:${sunday}`, 5, skip)
      .then((s) => alive && setSteps(s))
      .catch((e) => alive && setError(e instanceof Error ? e.message : String(e)));
    return () => {
      alive = false;
    };
  }, [sunday]);

  const comments = useMemo(() => (steps ? steps.map((s, i) => autoComment(s, i + 1)) : []), [steps]);
  const isToday = sunday === today();

  if (error) return <div className="mdl-page mdl-page--narrow"><Feedback kind="error" title="Le grand puzzle n’a pas pu être préparé.">{error}</Feedback></div>;

  if (!started) {
    return (
      <div className="mdl-page mdl-page--narrow">
        <Card hero>
          <div className="mdl-card__eyebrow">{isToday ? 'Grand puzzle du dimanche' : `Le puzzle de dimanche dernier (${longDate(sunday)})`}</div>
          <h1>Le grand puzzle du dimanche</h1>
          <p className="mdl-lead">
            Cinq coups enchaînés, comme un extrait de partie de Duplicate. Prenez votre temps : il n’y a pas de chronomètre. Chaque coup a son commentaire.
          </p>
          {custom?.comment && <p className="mdl-author">{custom.comment}</p>}
          {already && (
            <Feedback kind="info" title={`Déjà joué : ${already.pct} % du top.`}>
              Vous pouvez le rejouer pour le plaisir ; seul le premier essai compte.
            </Feedback>
          )}
          <div className="mdl-card__footer">
            {steps ? (
              <Button variant="primary" size="lg" kbd="Entrée" data-enter onClick={() => setStarted(true)}>
                {already ? 'Rejouer' : 'Commencer'}
              </Button>
            ) : (
              <Skeleton lines={1} />
            )}
          </div>
        </Card>
      </div>
    );
  }

  return (
    <DuplicateGame
      steps={steps!}
      title="Grand puzzle du dimanche"
      source="dimanche"
      timerSeconds={0}
      comments={comments}
      onComplete={(outcomes, t) => {
        if (already) return;
        const prog = useProgress.getState();
        const first = steps![0];
        prog.addPuzzle({
          date: sunday,
          kind: 'dimanche',
          level: 'serie',
          theme: 'dimanche',
          pct: t.pct,
          score: t.total,
          top: t.top,
          played: `${outcomes.filter((o) => o.pct >= 100).length} tops sur 5`,
          topWord: first.moves[0]?.word.toUpperCase() ?? '',
          hints: 0,
          revealed: false,
          rating: 0,
          puzzleId,
        });
        prog.addDuplicate({
          date: today(),
          moves: steps!.length,
          total: t.total,
          top: t.top,
          pct: t.pct,
          losses: summarizeLosses(outcomes),
          tops: outcomes.filter((o) => o.pct >= 100).length,
          bingosFound: 0,
          bingosTotal: 0,
          kind: 'dimanche',
        });
        prog.logExercise({ kind: 'dimanche', correct: outcomes.filter((o) => o.pct >= 100).length, total: outcomes.length });
        if (markDayFromPuzzle(t.pct)) toast('Journée validée : votre flamme continue.');
        checkMilestones();
      }}
      bilanActions={(_t, review) => (
        <>
          <Button variant="primary" size="lg" onClick={review}>
            Revoir les coups commentés
          </Button>
          <Button variant="ghost" onClick={() => navigate('/', { state: { leave: true } })}>
            Accueil
          </Button>
        </>
      )}
    />
  );
}
