/** Révision du carnet : mini-jeux déguisés (anagramme, raccords, valide ou pas, mot sur la grille). */
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { ExerciseShell, ResultSummary, ConfidenceToggle } from '../components/ExerciseShell';
import { AnagramItem, HookItem, ValidityItem } from '../components/WordGames';
import { MoveRound, type RoundResult } from '../components/MoveRound';
import { CorrectionView } from '../components/CorrectionView';
import { Button, EmptyState, Feedback, Skeleton, StepsBar } from '../components/ui';
import { useNotebook, dueEntries, MAX_REVIEW, type NoteEntry } from '../store/notebook';
import { useProgress } from '../store/progress';
import { getLexicon, engine } from '../lib/dictionary';
import { hooks } from '../engine/anagram';
import type { Move } from '../engine/board';
import type { ExerciseProps } from '../lib/session';

type Game = 'anagramme' | 'raccord' | 'validite' | 'grille';
const GAME_LABEL: Record<Game, string> = {
  anagramme: 'Retrouvez le mot caché dans ces lettres.',
  raccord: 'Quelles lettres peut-on ajouter à ce mot ?',
  validite: 'Ce mot est-il valide dans l’ODS ?',
  grille: 'Rejouez ce coup : trouvez le meilleur coup sur la grille.',
};

/** Choisit le mini-jeu selon l'origine du mot, en variant d'une révision à l'autre. */
export function gameFor(e: NoteEntry): Game {
  if (e.trap) return 'validite';
  const lex = getLexicon();
  const options: Game[] = [];
  if (e.context?.board && e.context.rack) options.push('grille');
  if (e.word.length >= 4 && e.word.length <= 10) options.push('anagramme');
  if (e.word.length <= 8) {
    const h = hooks(lex.dawg, e.word);
    if (h.front.length + h.back.length > 0) options.push('raccord');
  }
  if (e.ods || e.source === 'validite' || e.source === 'semaineOds' || options.length === 0) options.push('validite');
  return options[(e.stage + e.history.length) % options.length];
}

function nextPhrase(nextIn: number | null, ok: boolean): string {
  if (nextIn === null) return 'Ce mot est maintenant maîtrisé !';
  if (!ok || nextIn <= 1) return 'Vous le reverrez demain.';
  return `Vous le reverrez dans ${nextIn} jours.`;
}

function GridReview({ entry, label, onDone, onQuit }: { entry: NoteEntry; label: string; onDone: (ok: boolean, sure: boolean | null) => void; onQuit: () => void }) {
  const board = entry.context!.board!;
  const rack = entry.context!.rack!;
  const [moves, setMoves] = useState<Move[] | null>(null);
  const [result, setResult] = useState<RoundResult | null>(null);
  useEffect(() => {
    let alive = true;
    engine('moves', board, rack, 30).then((m) => alive && setMoves(m));
    return () => {
      alive = false;
    };
  }, [board, rack]);
  if (!moves) return <div className="mdl-page"><Skeleton lines={4} /></div>;
  const ok = !!result && !result.invalidWord && !result.revealed && result.score >= (moves[0]?.score ?? 0);
  if (result) {
    return (
      <CorrectionView
        title="Révision"
        progress={label}
        rack={rack}
        board={board}
        moves={moves}
        played={result.invalidWord || result.revealed ? null : result.move}
        playedScore={result.score}
        invalidWord={result.invalidWord}
        revealed={result.revealed}
        source="puzzle"
        compact
        onQuit={onQuit}
        actions={
          <Button variant="primary" size="lg" kbd="Entrée" data-enter onClick={() => onDone(ok, result.sure)}>
            Continuer
          </Button>
        }
      />
    );
  }
  return (
    <MoveRound
      board={board}
      rack={rack}
      moves={moves}
      title="Révision"
      progress={label}
      prompt={GAME_LABEL.grille}
      timerSeconds={0}
      allowHints
      corrections={1}
      allowReveal
      onQuit={onQuit}
      onResult={setResult}
    />
  );
}

export default function ReviewScreen({ session }: ExerciseProps) {
  const navigate = useNavigate();
  const review = useNotebook((s) => s.review);
  const [queue] = useState<NoteEntry[]>(() => dueEntries(useNotebook.getState().entries).slice(0, session?.items ?? MAX_REVIEW));
  const [index, setIndex] = useState(0);
  const [results, setResults] = useState<{ word: string; ok: boolean }[]>([]);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [sure, setSure] = useState<boolean | null>(null);
  const [validityNote, setValidityNote] = useState<string | null>(null);
  const games = useMemo(() => queue.map(gameFor), [queue]);
  const quit = session ? session.onQuit : () => navigate('/carnet');
  const total = queue.length;
  const done = index >= total;

  useEffect(() => {
    if (done && total > 0) {
      const correct = results.filter((r) => r.ok).length;
      useProgress.getState().logExercise({ kind: 'revision', correct, total }, `${correct} sur ${total}`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done]);

  if (total === 0) {
    if (session) {
      return (
        <div className="mdl-page mdl-page--narrow">
          <EmptyState title="Rien à revoir aujourd’hui." action={<Button variant="primary" data-enter onClick={() => session.onDone({ correct: 0, total: 0, summary: 'Aucun mot à revoir.' })}>Étape suivante</Button>} />
        </div>
      );
    }
    return (
      <div className="mdl-page mdl-page--narrow">
        <EmptyState title="Rien à revoir aujourd’hui." action={<Button variant="primary" onClick={() => navigate('/carnet')}>Retour au carnet</Button>}>
          Les mots reviendront au bon moment.
        </EmptyState>
      </div>
    );
  }

  if (done) {
    const correct = results.filter((r) => r.ok).length;
    const remaining = dueEntries(useNotebook.getState().entries).length;
    return (
      <div className="mdl-page mdl-page--narrow">
        <ResultSummary
          eyebrow="Révision du carnet"
          big={`${correct} sur ${total}`}
          sub={`Révision terminée.`}
          facts={[
            ...results.filter((r) => !r.ok).length ? [`À revoir demain : ${results.filter((r) => !r.ok).map((r) => r.word).join(', ')}`] : [],
            ...(remaining > 0 && !session ? [`${remaining} autre${remaining > 1 ? 's' : ''} mot${remaining > 1 ? 's' : ''} attendr${remaining > 1 ? 'ont' : 'a'} demain.`] : []),
          ]}
          actions={
            session ? (
              <Button variant="primary" size="lg" kbd="Entrée" data-enter onClick={() => session.onDone({ correct, total, summary: `${correct} mot${correct > 1 ? 's' : ''} révisé${correct > 1 ? 's' : ''} sur ${total}` })}>
                Continuer la séance
              </Button>
            ) : (
              <>
                <Button variant="primary" size="lg" kbd="Entrée" data-enter onClick={() => navigate('/')}>
                  Retour à l’accueil
                </Button>
                <Button variant="secondary" onClick={() => navigate('/carnet')}>
                  Voir le carnet
                </Button>
              </>
            )
          }
        />
      </div>
    );
  }

  const entry = queue[index];
  const game = games[index];
  const label = session ? session.stepLabel : `Révision · ${index + 1} sur ${total}`;

  const record = (ok: boolean, unsure: boolean | null, text?: string) => {
    const { nextIn } = review(entry.word, ok, unsure === false && ok ? true : undefined);
    if (unsure !== null) useProgress.getState().addCalibration({ sure: unsure, correct: ok });
    setResults((r) => [...r, { word: entry.word, ok }]);
    return (text ? text + ' ' : '') + nextPhrase(nextIn, ok);
  };
  const advance = () => {
    setFeedback(null);
    setSure(null);
    setIndex((i) => i + 1);
  };

  if (game === 'grille') {
    return (
      <GridReview
        key={entry.word}
        entry={entry}
        label={label}
        onQuit={quit}
        onDone={(ok, s) => {
          record(ok, s);
          advance();
        }}
      />
    );
  }

  return (
    <ExerciseShell
      layout="center"
      title="Révision du carnet"
      progress={<span>{label}</span>}
      prompt={GAME_LABEL[game]}
      onQuit={quit}
      topRight={<StepsBar total={total} current={index} label={`${index + 1} sur ${total}`} />}
    >
      {game !== 'validite' && !feedback && <ConfidenceToggle value={sure} onChange={setSure} />}
      {feedback ? (
        <div className="mdl-ex__actions mdl-ex__actions--row">
          <Feedback kind={feedback.ok ? 'success' : 'error'} title={feedback.ok ? 'Juste.' : 'Pas tout à fait.'}>
            {feedback.text}
          </Feedback>
          <Button variant="primary" size="lg" kbd="Entrée" data-enter data-autofocus onClick={advance}>
            {index + 1 < total ? 'Mot suivant' : 'Voir le bilan'}
          </Button>
        </div>
      ) : game === 'anagramme' ? (
        <AnagramItem
          key={entry.word}
          word={entry.word}
          onDone={(r) => setFeedback({ ok: r.ok, text: record(r.ok, sure, r.ok ? '' : `C’était ${entry.word}.`) })}
        />
      ) : game === 'raccord' ? (
        <HookItem
          key={entry.word}
          word={entry.word}
          sides={['front', 'back']}
          doneLabel="Continuer"
          onDone={(r) => setFeedback({ ok: r.perfect, text: record(r.perfect, sure, r.perfect ? '' : r.missed.length ? `Il fallait aussi : ${r.missed.join(', ')}.` : '') })}
        />
      ) : (
        <ValidityItem
          key={entry.word}
          word={entry.word}
          valid={getLexicon().has(entry.word)}
          nextLabel={index + 1 < total ? 'Mot suivant' : 'Voir le bilan'}
          note={validityNote ?? undefined}
          onAnswer={(a) => setValidityNote(record(a.correct, null))}
          onNext={() => {
            setValidityNote(null);
            advance();
          }}
        />
      )}
    </ExerciseShell>
  );
}
