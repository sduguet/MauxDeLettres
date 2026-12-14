/** Ma séance : prescription du jour, déroulé étape par étape, bilan. */
import { lazy, Suspense, useMemo, useState, type ComponentType } from 'react';
import { useNavigate } from 'react-router';
import { Button, Card, Feedback, Skeleton } from '../components/ui';
import { ResultSummary } from '../components/ExerciseShell';
import { toast } from '../components/Toast';
import { buildSeance, alternatives, weaknessProfile } from '../lib/seance';
import { markDayFromSeance, checkMilestones } from '../lib/activity';
import { today, plural } from '../lib/dates';
import { useDaily, type Seance, type SeanceStep } from '../store/daily';
import { useNotebook, dueEntries } from '../store/notebook';
import { useProgress } from '../store/progress';
import type { ExerciseProps, SessionResult } from '../lib/session';

const EXERCISES: Record<SeanceStep['exercise'], ComponentType<ExerciseProps>> = {
  revision: lazy(() => import('./Review')),
  tirages: lazy(() => import('./Tirages')),
  raccords: lazy(() => import('./Raccords')),
  validite: lazy(() => import('./Validite')),
  casesChaudes: lazy(() => import('./CasesChaudes')),
  classique: lazy(() => import('./Classique')),
  paliers: lazy(() => import('./Paliers')),
  duplicate: lazy(() => import('./Duplicate')),
};

const TOMORROW: Record<string, string> = {
  scrabble: 'Demain, nous reviendrons sur les scrabbles.',
  cases: 'Demain, nous reviendrons sur les cases chères.',
  mots: 'Demain, nous reviendrons sur les mots douteux.',
  raccords: 'Demain, nous reviendrons sur les raccords.',
  strategie: 'Demain, nous reviendrons sur la stratégie.',
  placement: 'Demain, nous reviendrons sur le placement des mots.',
};

type View = { kind: 'plan' } | { kind: 'step'; index: number } | { kind: 'transition'; index: number } | { kind: 'bilan' };

export default function SeanceScreen() {
  const navigate = useNavigate();
  const day = today();
  const stored = useDaily((s) => s.seance);
  const setSeance = useDaily((s) => s.setSeance);
  const completeStep = useDaily((s) => s.completeStep);
  const entries = useNotebook((s) => s.entries);
  const weaknesses = useProgress((s) => s.weaknesses);
  const lastFocus = useDaily((s) => s.lastSeanceFocus);
  const due = dueEntries(entries).length;
  const [free, setFree] = useState(false);
  const [replacing, setReplacing] = useState<string | null>(null);
  const [view, setView] = useState<View>(() => (stored && stored.date === day && stored.finished ? { kind: 'bilan' } : { kind: 'plan' }));

  const todays = stored && stored.date === day ? stored : null;
  const draft = useMemo(() => buildSeance({ due, events: weaknesses, lastFocus }), [due, weaknesses, lastFocus]);
  // Séance libre : une fois la séance du jour finie, on en propose une nouvelle sans la mémoriser comme « du jour ».
  const [freeSeance, setFreeSeance] = useState<Seance | null>(null);
  const seance: Seance = free ? freeSeance ?? draft : todays ?? draft;

  const persist = (s: Seance) => {
    if (free) setFreeSeance(s);
    else setSeance(s);
  };

  const begin = (s: Seance) => {
    persist(s);
    if (!free) {
      const focus = s.steps.find((st) => st.exercise !== 'revision');
      if (focus) useDaily.setState({ lastSeanceFocus: { date: day, exercise: focus.exercise } });
    }
    const next = s.steps.findIndex((st) => !s.done.some((d) => d.id === st.id));
    setView({ kind: 'step', index: next < 0 ? 0 : next });
  };

  const onStepDone = (index: number, r: SessionResult) => {
    const step = seance.steps[index];
    let updated: Seance;
    if (free) {
      const done = [...seance.done.filter((d) => d.id !== step.id), { id: step.id, ...r }];
      updated = { ...seance, done, finished: seance.steps.every((st) => done.some((d) => d.id === st.id)) };
      setFreeSeance(updated);
    } else {
      completeStep(step.id, r.correct, r.total, r.summary);
      updated = useDaily.getState().seance!;
    }
    if (r.total > 0 && markDayFromSeance()) toast('Journée validée : votre flamme continue.');
    checkMilestones();
    if (index + 1 >= seance.steps.length || updated.finished) setView({ kind: 'bilan' });
    else setView({ kind: 'transition', index });
  };

  if (view.kind === 'step') {
    const step = seance.steps[view.index];
    const Ex = EXERCISES[step.exercise];
    return (
      <Suspense fallback={<div className="mdl-page"><Skeleton lines={4} /></div>}>
        <Ex
          key={step.id}
          session={{
            items: step.items,
            param: step.param,
            stepLabel: `Étape ${view.index + 1} sur ${seance.steps.length} · ${step.label}`,
            onDone: (r) => onStepDone(view.index, r),
            onQuit: () => setView({ kind: 'plan' }),
          }}
        />
      </Suspense>
    );
  }

  if (view.kind === 'transition') {
    const next = seance.steps[view.index + 1];
    const last = seance.done.find((d) => d.id === seance.steps[view.index].id);
    return (
      <div className="mdl-page mdl-page--narrow">
        <Card hero className="mdl-transition">
          <div className="mdl-card__eyebrow">Ma séance</div>
          <h1>Étape {view.index + 1} terminée.</h1>
          {last && <p className="mdl-lead">{last.summary}</p>}
          <p>
            Prochaine étape : <strong>{next.label}</strong> ({next.minutes} min).
          </p>
          <div className="mdl-card__footer">
            <Button variant="primary" size="lg" kbd="Entrée" data-enter onClick={() => setView({ kind: 'step', index: view.index + 1 })}>
              Continuer
            </Button>
            <Button variant="ghost" onClick={() => setView({ kind: 'bilan' })}>
              Arrêter là pour aujourd’hui
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  if (view.kind === 'bilan') {
    const profile = weaknessProfile(useProgress.getState().weaknesses);
    const tomorrow = profile[0] ? TOMORROW[profile[0].group] : 'Demain, une nouvelle séance vous attendra.';
    const finished = seance.steps.every((st) => seance.done.some((d) => d.id === st.id));
    return (
      <div className="mdl-page mdl-page--narrow">
        <ResultSummary
          eyebrow="Ma séance"
          big={finished ? 'Séance terminée.' : 'Bien joué.'}
          sub={finished ? 'Merci !' : `${plural(seance.done.length, 'étape faite', 'étapes faites')} sur ${seance.steps.length}.`}
          facts={seance.done.map((d) => d.summary)}
          actions={
            <>
              <Button variant="primary" size="lg" kbd="Entrée" data-enter onClick={() => navigate('/', { state: { leave: true } })}>
                Retour à l’accueil
              </Button>
              {!finished && (
                <Button variant="secondary" onClick={() => setView({ kind: 'plan' })}>
                  Reprendre la séance
                </Button>
              )}
              {finished && (
                <Button
                  variant="secondary"
                  onClick={() => {
                    setFree(true);
                    setFreeSeance(buildSeance({ due: dueEntries(useNotebook.getState().entries).length, events: useProgress.getState().weaknesses, lastFocus: null }));
                    setView({ kind: 'plan' });
                  }}
                >
                  Faire une séance libre
                </Button>
              )}
            </>
          }
        >
          <p className="mdl-result__phrase">{tomorrow}</p>
        </ResultSummary>
      </div>
    );
  }

  // Prescription
  const minutes = seance.steps.reduce((s, x) => s + x.minutes, 0);
  const started = seance.done.length > 0;
  return (
    <div className="mdl-page mdl-page--narrow mdl-seance">
      <h1>
        {free ? 'Séance libre' : 'Votre séance du jour'} : {minutes} minutes
      </h1>
      <p className="mdl-lead">Préparée d’après vos derniers résultats.</p>
      {seance.short && <p className="mdl-hint">Version courte.</p>}
      <ol className="mdl-seance__steps">
        {seance.steps.map((st, i) => {
          const done = seance.done.find((d) => d.id === st.id);
          return (
            <li key={st.id} className={`mdl-seance__step ${done ? 'is-done' : ''}`}>
              <span className="mdl-seance__num" aria-hidden>
                {done ? '✓' : i + 1}
              </span>
              <div className="mdl-seance__body">
                <div className="mdl-seance__title">
                  {st.label}
                  <span className="mdl-seance__min">{st.minutes} min</span>
                </div>
                <p className="mdl-seance__reason">{done ? done.summary : st.reason}</p>
                {!done && replacing === st.id && (
                  <div className="mdl-seance__alts">
                    <span className="mdl-hint">Remplacer par :</span>
                    {alternatives(st)
                      .filter((a) => !seance.steps.some((o) => o.exercise === a.exercise && o.param === a.param))
                      .slice(0, 3)
                      .map((a) => (
                        <Button
                          key={a.id}
                          variant="secondary"
                          onClick={() => {
                            persist({ ...seance, steps: seance.steps.map((o) => (o.id === st.id ? a : o)) });
                            setReplacing(null);
                          }}
                        >
                          {a.label}
                        </Button>
                      ))}
                    <Button variant="ghost" onClick={() => setReplacing(null)}>
                      Annuler
                    </Button>
                  </div>
                )}
              </div>
              {!done && replacing !== st.id && st.exercise !== 'revision' && (
                <Button variant="ghost" onClick={() => setReplacing(st.id)}>
                  Remplacer
                </Button>
              )}
            </li>
          );
        })}
      </ol>
      {seance.steps.length === 0 && <Feedback kind="info" title="Rien à prescrire aujourd’hui." />}
      <div className="mdl-seance__actions">
        <Button variant="primary" size="lg" kbd="Entrée" data-enter onClick={() => begin(seance)}>
          {started ? 'Reprendre la séance' : 'Commencer la séance'}
        </Button>
        {!started && !seance.short && (
          <Button
            variant="secondary"
            onClick={() => persist(buildSeance({ due, events: weaknesses, lastFocus, short: true }))}
          >
            Version courte (5 min)
          </Button>
        )}
        {!started && seance.short && (
          <Button variant="ghost" onClick={() => persist(buildSeance({ due, events: weaknesses, lastFocus }))}>
            Version complète
          </Button>
        )}
      </div>
    </div>
  );
}
