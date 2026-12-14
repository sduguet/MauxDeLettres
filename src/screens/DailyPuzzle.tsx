/** Puzzle du jour : choix du niveau, recherche du coup, corrigé, rejouer pour le plaisir. */
import { useCallback, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { MoveRound, type RoundResult } from '../components/MoveRound';
import { CorrectionView } from '../components/CorrectionView';
import { Button, Card, Feedback, Segmented, Skeleton } from '../components/ui';
import { LEVEL_LABELS, THEMES, themeForDay, type Level } from '../engine/puzzles';
import { longDate, parseKey, today } from '../lib/dates';
import { usePuzzle, useSuggestedLevel, useTodayLevel } from '../lib/usePuzzle';
import { recordMoveOutcome } from '../lib/record';
import { markDayFromPuzzle, checkMilestones } from '../lib/activity';
import { useDaily, dailyPuzzleId } from '../store/daily';
import { useProgress, puzzleDifficulty } from '../store/progress';
import { useSettings } from '../store/settings';
import { toast } from '../components/Toast';

const LEVEL_HELP: Record<Level, string> = {
  initie: 'Coups courts, une case chère',
  club: 'Scrabbles et cases chères',
  serie: 'Tirages exigeants, appuis rares',
};

type Phase = { kind: 'play'; forFun: boolean } | { kind: 'correction'; result: RoundResult; forFun: boolean };

export function LevelChoice({ onStart, title = 'Puzzle du jour' }: { onStart: (l: Level) => void; title?: string }) {
  const suggested = useSuggestedLevel();
  const fixed = useSettings((s) => s.fixedLevel);
  const setSettings = useSettings((s) => s.set);
  const [level, setLevel] = useState<Level>(suggested);
  const [always, setAlways] = useState(!!fixed);
  return (
    <div className="mdl-page mdl-page--narrow">
      <Card hero className="mdl-levelchoice">
        <h1>{title}</h1>
        <p className="mdl-lead">
          Choisissez votre niveau. Nous vous suggérons <strong>{LEVEL_LABELS[suggested]}</strong>.
        </p>
        <Segmented
          label="Niveau"
          value={level}
          onChange={setLevel}
          options={(['initie', 'club', 'serie'] as Level[]).map((l) => ({ value: l, label: LEVEL_LABELS[l], help: LEVEL_HELP[l] }))}
        />
        <label className="mdl-check">
          <input type="checkbox" checked={always} onChange={(e) => setAlways(e.target.checked)} />
          <span>Toujours démarrer à ce niveau</span>
        </label>
        <p className="mdl-hint">Sans cette case, le niveau suggéré s’adapte à vos résultats.</p>
        <div className="mdl-card__footer">
          <Button
            variant="primary"
            size="lg"
            data-autofocus
            onClick={() => {
              setSettings({ fixedLevel: always ? level : null });
              onStart(level);
            }}
          >
            Commencer
          </Button>
        </div>
      </Card>
    </div>
  );
}

export default function DailyPuzzle() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const day = today();
  const date = params.get('date') ?? day;
  const isToday = date === day;
  const todayLevel = useTodayLevel();
  const chosen = useDaily((s) => s.todayLevel);
  const setTodayLevel = useDaily((s) => s.setTodayLevel);
  const paramLevel = params.get('level') as Level | null;
  const level: Level | null = paramLevel ?? (isToday ? (chosen && chosen.date === day ? chosen.level : null) : todayLevel);
  const attempts = useDaily((s) => s.attempts);
  const attemptToday = isToday ? Object.values(attempts).find((a) => a.date === day) : undefined;
  const effectiveLevel = level ?? attemptToday?.level ?? null;
  const { puzzle, error } = usePuzzle(date, effectiveLevel);
  const attempt = effectiveLevel ? attempts[dailyPuzzleId(date, effectiveLevel)] : undefined;
  const [phase, setPhase] = useState<Phase | null>(null);
  const showTopValue = useSettings((s) => s.showTopValue);

  const onResult = useCallback(
    (r: RoundResult, forFun: boolean) => {
      if (!puzzle) return;
      if (!forFun) {
        const o = recordMoveOutcome(puzzle.board, puzzle.rack, puzzle.moves, r, 'puzzle');
        const top = puzzle.moves[0];
        useDaily.getState().storeAttempt({
          puzzleId: puzzle.id,
          date,
          level: puzzle.level,
          move: r.invalidWord ? null : r.move,
          score: r.score,
          pct: o.pct,
          hints: r.hints,
          revealed: r.revealed,
          invalidWord: r.invalidWord,
        });
        const prog = useProgress.getState();
        prog.addPuzzle({
          date,
          kind: 'daily',
          level: puzzle.level,
          theme: puzzle.theme,
          pct: o.pct,
          score: r.score,
          top: top?.score ?? 0,
          played: r.move && !r.invalidWord ? r.move.word.toUpperCase() : r.invalidWord ?? '—',
          topWord: top?.word.toUpperCase() ?? '',
          hints: r.hints,
          revealed: r.revealed,
          rating: puzzleDifficulty(puzzle.metrics.rating),
          puzzleId: puzzle.id,
        });
        // Les indices et la solution révélée comptent comme un demi-échec pour le niveau.
        const effective = r.revealed ? 0 : Math.max(0, o.pct - r.hints * 15);
        prog.updateRating(puzzleDifficulty(puzzle.metrics.rating), effective);
        prog.logExercise({ kind: 'puzzle', correct: o.pct >= 100 ? 1 : 0, total: 1 });
        if (isToday) {
          const newDay = markDayFromPuzzle(o.pct);
          if (newDay) toast('Journée validée : votre flamme continue.');
        }
        checkMilestones();
      }
      setPhase({ kind: 'correction', result: r, forFun });
    },
    [puzzle, date, isToday],
  );

  if (isToday && !effectiveLevel) {
    return <LevelChoice onStart={(l) => setTodayLevel(l)} />;
  }
  if (error) {
    return (
      <div className="mdl-page mdl-page--narrow">
        <Feedback kind="error" title="Le puzzle n’a pas pu être préparé.">
          {error}
        </Feedback>
        <Button onClick={() => navigate('/')}>Retour à l’accueil</Button>
      </div>
    );
  }
  if (!puzzle) {
    return (
      <div className="mdl-page mdl-page--narrow">
        <Card>
          <p className="mdl-lead">Préparation du puzzle…</p>
          <Skeleton lines={3} />
        </Card>
      </div>
    );
  }

  const theme = puzzle.theme ?? themeForDay(parseKey(date).getDay());
  const title = isToday ? 'Puzzle du jour' : `Puzzle du ${longDate(date)}`;
  const levelLabel = LEVEL_LABELS[puzzle.level];
  const historyBtn = (
    <Button variant="ghost" onClick={() => navigate('/puzzle-du-jour/historique')}>
      Historique
    </Button>
  );

  // Corrigé d'un essai déjà fait (ou qui vient d'être fait).
  const showCorrection = phase?.kind === 'correction' || (!phase && attempt);
  if (showCorrection) {
    const r: RoundResult =
      phase?.kind === 'correction'
        ? phase.result
        : { move: attempt!.move, score: attempt!.score, invalidWord: attempt!.invalidWord, revealed: attempt!.revealed, hints: attempt!.hints, late: false, sure: null };
    const forFun = phase?.kind === 'correction' && phase.forFun;
    return (
      <CorrectionView
        title={title}
        level={levelLabel}
        progress={historyBtn}
        rack={puzzle.rack}
        lastMove={puzzle.lastMove}
        board={puzzle.board}
        moves={puzzle.moves}
        played={r.invalidWord || r.revealed ? null : r.move}
        playedScore={r.score}
        invalidWord={r.invalidWord}
        revealed={r.revealed}
        hints={r.hints}
        lateTimer={r.late}
        source="puzzle"
        context={{ board: puzzle.board, rack: puzzle.rack }}
        header={
          <>
            {forFun && <Feedback kind="info" title="Essai pour le plaisir.">Seul votre premier essai compte dans l’historique.</Feedback>}
            {!phase && attempt && <p className="mdl-hint">Vous avez déjà joué ce puzzle : voici votre corrigé.</p>}
          </>
        }
        actions={
          <>
            <Button variant="primary" size="lg" kbd="Entrée" data-enter onClick={() => navigate('/', { state: { leave: true } })}>
              Terminer
            </Button>
            <Button variant="secondary" onClick={() => setPhase({ kind: 'play', forFun: true })}>
              Rejouer pour le plaisir
            </Button>
          </>
        }
      />
    );
  }

  const forFun = phase?.kind === 'play' ? phase.forFun : !!attempt;
  return (
    <MoveRound
      key={forFun ? 'fun' : 'real'}
      board={puzzle.board}
      rack={puzzle.rack}
      moves={puzzle.moves}
      lastMove={puzzle.lastMove}
      title={title}
      level={levelLabel}
      progress={historyBtn}
      prompt={
        <>
          Trouvez le meilleur coup.
          <span className="mdl-ex__theme">Thème : {THEMES[theme].label}</span>
        </>
      }
      timerSeconds={0}
      allowHints
      corrections={1}
      showTop={showTopValue}
      allowReveal
      guard={!forFun}
      onResult={(r) => onResult(r, forFun)}
    />
  );
}
