/** Puzzle préparé dans l'Atelier. */
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { MoveRound, type RoundResult } from '../components/MoveRound';
import { CorrectionView } from '../components/CorrectionView';
import { AuthorComment } from '../components/DuplicateGame';
import { Button, EmptyState, Skeleton } from '../components/ui';
import { engine } from '../lib/dictionary';
import { recordMoveOutcome } from '../lib/record';
import { today } from '../lib/dates';
import { LEVEL_LABELS } from '../engine/puzzles';
import type { Move } from '../engine/board';
import { useContent, allPuzzles } from '../store/content';
import { useProgress } from '../store/progress';
import { useSettings } from '../store/settings';

export default function PersoPuzzle() {
  const { id } = useParams();
  const navigate = useNavigate();
  const puzzle = useContent((s) => allPuzzles(s).find((p) => p.id === id));
  const showTop = useSettings((s) => s.showTopValue);
  const [moves, setMoves] = useState<Move[] | null>(null);
  const [result, setResult] = useState<RoundResult | null>(null);
  const [round, setRound] = useState(0);

  useEffect(() => {
    if (!puzzle) return;
    let alive = true;
    engine('analysePosition', puzzle.board, puzzle.rack).then((r) => alive && setMoves(r.moves));
    return () => {
      alive = false;
    };
  }, [puzzle]);

  if (!puzzle) {
    return (
      <div className="mdl-page mdl-page--narrow">
        <EmptyState title="Ce puzzle n’existe plus." action={<Button onClick={() => navigate('/exercices')}>Tous les exercices</Button>} />
      </div>
    );
  }
  if (!moves) return <div className="mdl-page"><Skeleton lines={4} /></div>;
  const puzzleId = `perso:${puzzle.id}`;

  if (result) {
    return (
      <CorrectionView
        title={puzzle.title}
        level={LEVEL_LABELS[puzzle.level]}
        rack={puzzle.rack}
        board={puzzle.board}
        moves={moves}
        played={result.invalidWord || result.revealed ? null : result.move}
        playedScore={result.score}
        invalidWord={result.invalidWord}
        revealed={result.revealed}
        hints={result.hints}
        source="puzzle"
        context={{ board: puzzle.board, rack: puzzle.rack }}
        quitTo="/exercices"
        comment={puzzle.comment ? <AuthorComment text={puzzle.comment} /> : undefined}
        actions={
          <>
            <Button variant="primary" size="lg" kbd="Entrée" data-enter onClick={() => navigate('/exercices')}>
              Terminer
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setResult(null);
                setRound((r) => r + 1);
              }}
            >
              Rejouer
            </Button>
          </>
        }
      />
    );
  }

  return (
    <MoveRound
      key={round}
      board={puzzle.board}
      rack={puzzle.rack}
      moves={moves}
      title={puzzle.title}
      level={LEVEL_LABELS[puzzle.level]}
      prompt="Trouvez le meilleur coup."
      timerSeconds={0}
      allowHints
      corrections={1}
      showTop={showTop}
      allowReveal
      quitTo="/exercices"
      onResult={(r) => {
        const prog = useProgress.getState();
        if (!prog.puzzles.some((x) => x.puzzleId === puzzleId) && moves[0]) {
          const o = recordMoveOutcome(puzzle.board, puzzle.rack, moves, r, 'puzzle');
          prog.addPuzzle({
            date: today(),
            kind: 'perso',
            level: puzzle.level,
            pct: o.pct,
            score: r.score,
            top: moves[0].score,
            played: r.move && !r.invalidWord ? r.move.word.toUpperCase() : r.invalidWord ?? '—',
            topWord: moves[0].word.toUpperCase(),
            hints: r.hints,
            revealed: r.revealed,
            rating: 0,
            puzzleId,
          });
        }
        setResult(r);
      }}
    />
  );
}
