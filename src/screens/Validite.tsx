/** Validité éclair : valide ou pas ? avec pièges plausibles et pièges personnels. */
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { ExerciseShell, ResultSummary, appreciation } from '../components/ExerciseShell';
import { ValidityItem, type ValidityAnswer } from '../components/WordGames';
import { Button, Card, Field, Segmented, StepsBar } from '../components/ui';
import { toast } from '../components/Toast';
import { getLexicon } from '../lib/dictionary';
import { validityQuestions, type ValidityQuestion } from '../lib/quiz';
import { makeRng, randomSeed } from '../engine/rng';
import { useProgress } from '../store/progress';
import { useNotebook } from '../store/notebook';
import { useSettings } from '../store/settings';
import type { ExerciseProps } from '../lib/session';

function makeQuestions(n: number): ValidityQuestion[] {
  const traps = [
    ...useProgress.getState().personalTraps,
    ...Object.values(useNotebook.getState().entries)
      .filter((e) => e.trap)
      .map((e) => e.word),
  ];
  return validityQuestions(getLexicon(), makeRng(randomSeed()), n, { personalTraps: traps });
}

export default function Validite({ session }: ExerciseProps) {
  const navigate = useNavigate();
  const timerEnabled = useSettings((s) => s.timerEnabled);
  const settingSeconds = useSettings((s) => s.validitySeconds);
  const [seconds, setSeconds] = useState(timerEnabled ? settingSeconds : 0);
  const [count, setCount] = useState(20);
  const [questions, setQuestions] = useState<ValidityQuestion[] | null>(() => (session ? makeQuestions(session.items) : null));
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<ValidityAnswer[]>([]);
  const quit = session ? session.onQuit : () => navigate('/exercices');

  const start = () => {
    setQuestions(makeQuestions(count));
    setIndex(0);
    setAnswers([]);
  };

  const onAnswer = (a: ValidityAnswer) => {
    const q = questions![index];
    const prog = useProgress.getState();
    const nb = useNotebook.getState();
    if (a.answer !== null && !a.correct) {
      if (q.valid) nb.add(q.word, 'validite');
      else {
        nb.add(q.word, 'validite', { trap: true, tags: ['piège'] });
        if (q.trap) prog.addWeakness({ kind: `piege:${q.trap.kind}`, weight: 1 });
        else prog.addWeakness({ kind: 'motInconnu', weight: 1 });
      }
    }
    setAnswers((x) => [...x, a]);
  };

  const onNext = () => {
    const next = index + 1;
    setIndex(next);
    if (next === questions!.length) {
      const all = answers;
      const correct = all.filter((a) => a.correct).length;
      useProgress.getState().logExercise({ kind: 'validite', correct, total: all.length }, `${correct} sur ${all.length}`);
      const wrong = all.filter((a) => a.answer !== null && !a.correct).length;
      if (wrong) toast(`${wrong} mot${wrong > 1 ? 's' : ''} ajouté${wrong > 1 ? 's' : ''} à votre carnet.`);
    }
  };

  if (!questions) {
    return (
      <div className="mdl-page mdl-page--narrow">
        <Card hero>
          <div className="mdl-card__eyebrow">Validité éclair</div>
          <h1>Valide ou pas ?</h1>
          <p className="mdl-lead">
            Des mots valides, rares ou courants, et des pièges plausibles : pluriels et féminins qui n’existent pas, conjugaisons fautives, graphies voisines, et vos propres propositions refusées.
          </p>
          <Field group label="Nombre de mots">
            <Segmented<number> value={count} onChange={setCount} options={[10, 20, 30].map((v) => ({ value: v, label: String(v) }))} />
          </Field>
          <Field group label="Chronomètre par mot">
            <Segmented<number>
              value={seconds}
              onChange={setSeconds}
              options={[
                { value: 0, label: 'Sans' },
                { value: 5, label: '5 s' },
                { value: 3, label: '3 s' },
              ]}
            />
          </Field>
          <div className="mdl-card__footer">
            <Button variant="primary" size="lg" kbd="Entrée" data-enter onClick={start}>
              Commencer
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  if (index >= questions.length) {
    const correct = answers.filter((a) => a.correct).length;
    const total = answers.length;
    const pct = total ? Math.round((correct / total) * 100) : 0;
    const errors = answers.filter((a) => !a.correct);
    return (
      <div className="mdl-page mdl-page--narrow">
        <ResultSummary
          eyebrow="Validité éclair"
          big={`${correct} sur ${total}`}
          pct={pct}
          phrase={appreciation(pct)}
          facts={errors.map((a) =>
            a.answer === null ? `${a.word} : non répondu (${a.valid ? 'valide' : 'pas valide'})` : a.valid ? `${a.word} est valide` : `${a.word} n’est pas valide`,
          )}
          actions={
            session ? (
              <Button variant="primary" size="lg" kbd="Entrée" data-enter onClick={() => session.onDone({ correct, total, summary: `${correct} bonnes réponses sur ${total} en validité` })}>
                Continuer la séance
              </Button>
            ) : (
              <>
                <Button variant="primary" size="lg" kbd="Entrée" data-enter onClick={start}>
                  Nouvelle série
                </Button>
                <Button variant="secondary" onClick={() => navigate('/exercices')}>
                  Autres exercices
                </Button>
              </>
            )
          }
        />
      </div>
    );
  }

  const q = questions[index];
  return (
    <ExerciseShell
      layout="center"
      title="Validité éclair"
      prompt="Ce mot est-il valide dans l’ODS ?"
      progress={session ? <span>{session.stepLabel}</span> : undefined}
      topRight={<StepsBar total={questions.length} current={index} label={`Mot ${index + 1} sur ${questions.length}`} />}
      onQuit={quit}
    >
      <ValidityItem
        key={q.word + index}
        word={q.word}
        valid={q.valid}
        trap={q.trap}
        from={q.from}
        timerSeconds={session ? 0 : seconds}
        onAnswer={onAnswer}
        onNext={onNext}
        nextLabel={index + 1 < questions.length ? 'Mot suivant' : 'Voir le bilan'}
      />
    </ExerciseShell>
  );
}
