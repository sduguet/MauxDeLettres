/** Entraîneur de raccords : lettres devant / derrière, et benjamins. */
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { ExerciseShell, ResultSummary, appreciation } from '../components/ExerciseShell';
import { HookItem, type HookResult } from '../components/WordGames';
import { Button, Card, Field, Segmented, StepsBar } from '../components/ui';
import { toast } from '../components/Toast';
import { getLexicon } from '../lib/dictionary';
import { hooks } from '../engine/anagram';
import { makeRng, randomSeed, pick } from '../engine/rng';
import { useProgress } from '../store/progress';
import { useNotebook } from '../store/notebook';
import type { ExerciseProps } from '../lib/session';

type Focus = 'courts' | 'moyens' | 'benjamins';
const FOCUS_HELP: Record<Focus, string> = {
  courts: 'Mots de 3 et 4 lettres',
  moyens: 'Mots de 5 à 7 lettres',
  benjamins: 'Mots de 5 à 8 lettres, avec benjamins',
};

/** Mots courants ayant au moins un raccord, choisis au hasard. */
export function pickHookWords(n: number, focus: Focus, seed = randomSeed()): string[] {
  const lex = getLexicon();
  const rng = makeRng(seed);
  const [min, max] = focus === 'courts' ? [3, 4] : focus === 'moyens' ? [5, 7] : [5, 8];
  const pool = [...lex.freqRank.keys()].filter((w) => w.length >= min && w.length <= max && lex.isCommon(w, 15000));
  const out: string[] = [];
  let guard = 0;
  while (out.length < n && guard++ < n * 60) {
    const w = pick(rng, pool);
    if (out.includes(w)) continue;
    const h = hooks(lex.dawg, w);
    if (focus === 'benjamins' ? h.benjamins.length === 0 : h.front.length + h.back.length === 0) continue;
    // Pas trop de raccords d'un côté : l'exercice doit rester faisable.
    if (h.front.length + h.back.length > 8) continue;
    out.push(w);
  }
  return out;
}

export default function Raccords({ session }: ExerciseProps) {
  const navigate = useNavigate();
  const [focus, setFocus] = useState<Focus>((session?.param as Focus) ?? 'courts');
  const [count, setCount] = useState(10);
  const [words, setWords] = useState<string[] | null>(() => (session ? pickHookWords(session.items, 'courts') : null));
  const [index, setIndex] = useState(0);
  const [results, setResults] = useState<HookResult[]>([]);
  const quit = session ? session.onQuit : () => navigate('/exercices');

  const start = () => {
    setWords(pickHookWords(count, focus));
    setIndex(0);
    setResults([]);
  };

  const onDone = (r: HookResult) => {
    const prog = useProgress.getState();
    const nb = useNotebook.getState();
    if (!r.perfect) {
      const benjMissed = r.missed.length > 0 && r.sides.benjamins && r.sides.benjamins.found < r.sides.benjamins.total;
      prog.addWeakness({ kind: benjMissed ? 'benjamin' : 'raccord', weight: 1 });
      // Le mot de base entre au carnet : sa révision portera sur ses raccords.
      if (nb.add(r.word, 'raccords')) toast(`${r.word} est dans votre carnet.`);
    }
    const all = [...results, r];
    setResults(all);
    setIndex((i) => i + 1);
    if (all.length === words!.length) {
      const correct = all.reduce((s, x) => s + x.correct, 0);
      const total = all.reduce((s, x) => s + x.total, 0);
      prog.logExercise({ kind: 'raccords', correct, total }, `${correct} sur ${total}`);
    }
  };

  if (!words) {
    return (
      <div className="mdl-page mdl-page--narrow">
        <Card hero>
          <div className="mdl-card__eyebrow">Raccords et benjamins</div>
          <h1>Entraîneur de raccords</h1>
          <p className="mdl-lead">Pour chaque mot, trouvez les lettres qui se placent devant ou derrière, et les benjamins (trois lettres devant).</p>
          <Field group label="Mots proposés">
            <Segmented<Focus>
              value={focus}
              onChange={setFocus}
              options={(['courts', 'moyens', 'benjamins'] as Focus[]).map((f) => ({ value: f, label: f === 'courts' ? 'Courts' : f === 'moyens' ? 'Moyens' : 'Benjamins', help: FOCUS_HELP[f] }))}
            />
          </Field>
          <Field group label="Nombre de mots">
            <Segmented<number> value={count} onChange={setCount} options={[5, 10, 15].map((v) => ({ value: v, label: String(v) }))} />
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

  if (index >= words.length) {
    const correct = results.reduce((s, x) => s + x.correct, 0);
    const total = results.reduce((s, x) => s + x.total, 0);
    const pct = total ? Math.round((correct / total) * 100) : 100;
    const perfect = results.filter((r) => r.perfect).length;
    return (
      <div className="mdl-page mdl-page--narrow">
        <ResultSummary
          eyebrow="Raccords"
          big={`${perfect} sur ${words.length}`}
          sub={`mots sans faute · ${correct} raccords trouvés sur ${total}`}
          pct={pct}
          phrase={appreciation(pct)}
          facts={results.filter((r) => r.missed.length).map((r) => `${r.word} : ${r.missed.join(', ')}`)}
          actions={
            session ? (
              <Button variant="primary" size="lg" kbd="Entrée" data-enter onClick={() => session.onDone({ correct: perfect, total: words.length, summary: `${correct} raccords trouvés sur ${total}` })}>
                Continuer la séance
              </Button>
            ) : (
              <>
                <Button variant="primary" size="lg" kbd="Entrée" data-enter onClick={start}>
                  Nouvelle série
                </Button>
                <Button variant="secondary" onClick={() => setWords(null)}>
                  Changer de réglage
                </Button>
              </>
            )
          }
        />
      </div>
    );
  }

  const word = words[index];
  return (
    <ExerciseShell
      layout="center"
      title="Raccords"
      prompt="Quelles lettres peut-on ajouter à ce mot ?"
      progress={session ? <span>{session.stepLabel}</span> : undefined}
      topRight={<StepsBar total={words.length} current={index} label={`Mot ${index + 1} sur ${words.length}`} />}
      onQuit={quit}
    >
      <HookItem key={word} word={word} onDone={onDone} doneLabel={index + 1 < words.length ? 'Mot suivant' : 'Voir le bilan'} />
    </ExerciseShell>
  );
}
