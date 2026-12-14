/** Semaine ODS : les mots entrés (et sortis) avec l'ODS 9. */
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { ExerciseShell, ResultSummary, appreciation } from '../components/ExerciseShell';
import { ValidityItem, type ValidityAnswer } from '../components/WordGames';
import { Badge, Button, Card, StepsBar } from '../components/ui';
import { toast } from '../components/Toast';
import { getLexicon } from '../lib/dictionary';
import { makeRng, randomSeed, pick, shuffle, type Rng } from '../engine/rng';
import { ALPHABET } from '../engine/letters';
import { useProgress } from '../store/progress';
import { useNotebook } from '../store/notebook';
import { useDaily } from '../store/daily';
import { daysBetween, today } from '../lib/dates';

type Serie = 'encore' | 'nouveau';
interface Q {
  word: string;
  valid: boolean;
  kind: 'entrant' | 'sortant' | 'stable' | 'invente';
}

function invent(rng: Rng, base: string): string | null {
  const lex = getLexicon();
  for (let k = 0; k < 40; k++) {
    const i = 1 + Math.floor(rng() * (base.length - 2));
    const w = base.slice(0, i) + pick(rng, ALPHABET.split('')) + base.slice(i + 1);
    if (w !== base && !lex.has(w)) return w;
  }
  return null;
}

function questions(serie: Serie, n: number): Q[] {
  const lex = getLexicon();
  const rng = makeRng(randomSeed());
  const entrants = [...lex.entrants].filter((w) => w.length <= 9);
  const out: Q[] = [];
  if (serie === 'encore') {
    for (const w of lex.sortants) out.push({ word: w, valid: false, kind: 'sortant' });
    const stable = [...lex.freqRank.keys()].filter((w) => w.length >= 4 && w.length <= 8 && lex.freqRank.get(w)! > 8000);
    // Les sortants sont rares : on ajoute des mots inventés pour que « pas valide » reste une vraie possibilité.
    let guard = 0;
    while (out.filter((q) => !q.valid).length < Math.round(n * 0.4) && guard++ < 200) {
      const f = invent(rng, pick(rng, stable));
      if (f && !out.some((q) => q.word === f)) out.push({ word: f, valid: false, kind: 'invente' });
    }
    while (out.length < n) {
      const w = rng() < 0.5 ? pick(rng, entrants) : pick(rng, stable);
      if (!out.some((q) => q.word === w)) out.push({ word: w, valid: true, kind: lex.entrants.has(w) ? 'entrant' : 'stable' });
    }
  } else {
    while (out.length < n) {
      if (rng() < 0.55) {
        const w = pick(rng, entrants);
        if (!out.some((q) => q.word === w)) out.push({ word: w, valid: true, kind: 'entrant' });
      } else {
        const f = invent(rng, pick(rng, entrants));
        if (f && !out.some((q) => q.word === f)) out.push({ word: f, valid: false, kind: 'invente' });
      }
    }
  }
  return shuffle(rng, out).slice(0, n);
}

export default function SemaineOds() {
  const navigate = useNavigate();
  const odsWeekStart = useDaily((s) => s.odsWeekStart);
  const [serie, setSerie] = useState<Serie | null>(null);
  const [qs, setQs] = useState<Q[]>([]);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<ValidityAnswer[]>([]);
  const lex = getLexicon();
  const active = odsWeekStart && daysBetween(odsWeekStart, today()) < 7;

  const start = (s: Serie) => {
    setSerie(s);
    setQs(questions(s, 15));
    setIndex(0);
    setAnswers([]);
  };

  if (!serie) {
    return (
      <div className="mdl-page mdl-page--narrow">
        <div className="mdl-page__head">
          <Button variant="ghost" onClick={() => navigate('/exercices')}>
            ← Exercices
          </Button>
          <h1>Semaine ODS</h1>
          <p className="mdl-lead">
            Les mots entrés et sortis avec l’ODS 9 : {lex.entrants.size.toLocaleString('fr-FR')} nouveaux mots jouables, et quelques mots retirés.
          </p>
          {!active && (
            <Button variant="secondary" onClick={() => useDaily.getState().startOdsWeek()}>
              Lancer une semaine ODS (mise en avant à l’accueil pendant 7 jours)
            </Button>
          )}
        </div>
        <div className="mdl-grid2">
          <Card>
            <h2>Nouveau venu ?</h2>
            <p>Entré dans l’ODS 9, ou mot inventé ? Des mots nouveaux mêlés à des mots qui n’existent pas.</p>
            <div className="mdl-card__footer">
              <Button variant="primary" size="lg" onClick={() => start('nouveau')}>
                Commencer
              </Button>
            </div>
          </Card>
          <Card>
            <h2>Encore valide ?</h2>
            <p>Mots sortis de l’ODS et mots toujours valides : lesquels peut-on encore jouer ?</p>
            <div className="mdl-card__footer">
              <Button variant="primary" size="lg" onClick={() => start('encore')}>
                Commencer
              </Button>
            </div>
          </Card>
        </div>
      </div>
    );
  }

  if (index >= qs.length) {
    const correct = answers.filter((a) => a.correct).length;
    const pct = Math.round((correct / qs.length) * 100);
    return (
      <div className="mdl-page mdl-page--narrow">
        <ResultSummary
          eyebrow="Semaine ODS"
          big={`${correct} sur ${qs.length}`}
          pct={pct}
          phrase={appreciation(pct)}
          facts={answers.filter((a) => !a.correct).map((a) => (a.valid ? `${a.word} est valide` : `${a.word} n’est pas valide`))}
          actions={
            <>
              <Button variant="primary" size="lg" kbd="Entrée" data-enter onClick={() => start(serie)}>
                Nouvelle série
              </Button>
              <Button variant="secondary" onClick={() => setSerie(null)}>
                Changer de série
              </Button>
            </>
          }
        />
      </div>
    );
  }

  const q = qs[index];
  const yes = serie === 'nouveau' ? 'Entré dans l’ODS 9' : 'Toujours valide';
  const no = serie === 'nouveau' ? 'N’existe pas' : 'N’est plus valide';
  return (
    <ExerciseShell
      layout="center"
      title="Semaine ODS"
      prompt={serie === 'nouveau' ? 'Ce mot est-il entré dans l’ODS 9, ou est-il inventé ?' : 'Ce mot est-il toujours valide ?'}
      topRight={<StepsBar total={qs.length} current={index} label={`Mot ${index + 1} sur ${qs.length}`} />}
      onQuit={() => setSerie(null)}
    >
      <ValidityItem
        key={q.word}
        word={q.word}
        valid={q.valid}
        yesLabel={yes}
        noLabel={no}
        validText={q.kind === 'entrant' ? `${q.word} est entré dans l’ODS 9.` : `${q.word} est toujours valide.`}
        invalidText={q.kind === 'sortant' ? `${q.word} est sorti de l’ODS avec l’ODS 9.` : `${q.word} n’existe pas.`}
        nextLabel={index + 1 < qs.length ? 'Mot suivant' : 'Voir le bilan'}
        onAnswer={(a) => {
          setAnswers((x) => [...x, a]);
          const nb = useNotebook.getState();
          if (q.kind === 'entrant' && (!a.correct || serie === 'nouveau')) nb.add(q.word, 'semaineOds', { ods: 'in', tags: ['ODS 9'] });
          if (q.kind === 'sortant') nb.add(q.word, 'semaineOds', { ods: 'out', trap: true, tags: ['piège'] });
          if (index + 1 === qs.length) {
            const correct = [...answers, a].filter((x) => x.correct).length;
            useProgress.getState().logExercise({ kind: 'semaineOds', correct, total: qs.length });
            toast('Les mots de l’ODS 9 rencontrés sont dans votre carnet (filtre « ODS 9 »).');
          }
        }}
        onNext={() => setIndex(index + 1)}
      />
      {q.kind === 'entrant' && answers.length > index && (
        <p className="mdl-center">
          <Badge variant="ods-in">Entré ODS 9</Badge>
        </p>
      )}
    </ExerciseShell>
  );
}
