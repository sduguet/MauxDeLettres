/** Tirages fréquents : anagrammes de 7/8 lettres et « une lettre en plus », par ordre de probabilité. */
import { useMemo, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { ExerciseShell, ResultSummary, appreciation } from '../components/ExerciseShell';
import { AnagramHunt, type HuntResult } from '../components/WordGames';
import { Button, Card, Field, Segmented, StepsBar } from '../components/ui';
import { toast } from '../components/Toast';
import { getLexicon } from '../lib/dictionary';
import { tirageAt, noSolutionRack, type TirageMode, type TirageItem } from '../lib/quiz';
import { useProgress } from '../store/progress';
import { useSettings } from '../store/settings';
import { useNotebook } from '../store/notebook';
import { makeRng, randomSeed, shuffle } from '../engine/rng';
import { anagrams } from '../engine/anagram';
import { useContent, allRacks } from '../store/content';
import type { ExerciseProps } from '../lib/session';

type Mode = TirageMode | 'perso';
const MODE_LABEL: Record<Mode, string> = { '7': '7 lettres', '8': '8 lettres', '6+1': '6 + 1', '7+1': '7 + 1', perso: 'Préparés pour vous' };
const MODE_PROMPT: Record<Mode, string> = {
  perso: 'Trouvez tous les mots avec toutes ces lettres.',
  '7': 'Trouvez tous les mots avec ces 7 lettres.',
  '8': 'Trouvez tous les mots avec ces 8 lettres (il peut n’y en avoir aucun).',
  '6+1': 'Ajoutez une lettre à ces 6 lettres et trouvez tous les mots de 7 lettres.',
  '7+1': 'Ajoutez une lettre à ces 7 lettres et trouvez tous les mots de 8 lettres.',
};
const MODE_KEY = 'mdl-tirages-mode';

function buildItems(mode: Mode, start: number, n: number): TirageItem[] {
  const lex = getLexicon();
  if (mode === 'perso') {
    const racks = shuffle(makeRng(randomSeed()), allRacks(useContent.getState()));
    return racks.slice(0, n).map((r) => ({ letters: r.letters, solutions: anagrams(lex.dawg, r.letters, { exact: true }).map((w) => ({ word: w.toUpperCase() })), prob: 0 }));
  }
  const items: TirageItem[] = [];
  const rng = makeRng(randomSeed());
  for (let i = 0; i < n; i++) items.push(tirageAt(lex, mode, start + i));
  if (mode === '8' && n >= 3) {
    // De temps en temps, un tirage sans solution (bouton « Il n'y en a pas »).
    const none = noSolutionRack(lex, rng);
    if (none && rng() < 0.7) items.splice(1 + Math.floor(rng() * (n - 1)), 1, none);
  }
  return items;
}

export default function Tirages({ session }: ExerciseProps) {
  const navigate = useNavigate();
  const settingsSeconds = useSettings((s) => s.tiragesSeconds);
  const timerEnabled = useSettings((s) => s.timerEnabled);
  const cursor = useProgress((s) => s.tiragesCursor);
  const customCount = useContent((c) => allRacks(c).length);
  const [mode, setMode] = useState<Mode>(() => (session?.param as TirageMode) ?? ((localStorage.getItem(MODE_KEY) as Mode) || '7'));
  const [seconds, setSeconds] = useState(timerEnabled ? settingsSeconds : 0);
  const [count, setCount] = useState(5);
  const [started, setStarted] = useState(!!session);
  const n = session?.items ?? count;
  const [items, setItems] = useState<TirageItem[] | null>(() => (session ? buildItems(mode, cursor[mode] ?? 0, n) : null));
  const [index, setIndex] = useState(0);
  const [results, setResults] = useState<HuntResult[]>([]);
  const quit = session ? session.onQuit : () => navigate('/exercices');

  const start = () => {
    localStorage.setItem(MODE_KEY, mode);
    setItems(buildItems(mode, cursor[mode] ?? 0, n));
    setIndex(0);
    setResults([]);
    setStarted(true);
  };

  const onFinish = (r: HuntResult) => {
    const item = items![index];
    const prog = useProgress.getState();
    const nb = useNotebook.getState();
    const plus = mode === '6+1' || mode === '7+1';
    const type = plus ? 'septPlusUn' : 'sec';
    if (r.total > 0) {
      prog.addBingo({ type, found: r.found.length > 0 });
      if (r.missed.length) prog.addWeakness({ kind: plus ? 'septPlusUn' : 'anagramme', weight: Math.min(3, r.missed.length) });
      // Les mots manqués entrent au carnet (au plus 3 par tirage, les plus probables d'abord).
      const toAdd = r.missed.slice(0, 3);
      let added = 0;
      for (const w of toAdd) if (nb.add(w, 'tirages', { context: { letters: item.letters } })) added++;
      if (added) toast(`${added} mot${added > 1 ? 's' : ''} ajouté${added > 1 ? 's' : ''} à votre carnet.`);
    }
    if (r.total > 0 && r.found.length === r.total && !r.revealed) prog.addAnagramSpeed(r.ms / 1000 / r.total);
    const plausible = r.invalid.filter((w) => w.length >= 7);
    if (plausible.length) prog.addPersonalTraps(plausible);
  };

  const onNext = (r: HuntResult) => {
    const all = [...results, r];
    setResults(all);
    if (index + 1 < items!.length) setIndex(index + 1);
    else {
      setIndex(items!.length);
      if (mode !== 'perso') useProgress.getState().setCursor(mode, (cursor[mode] ?? 0) + items!.filter((x) => x.solutions.length > 0).length);
      const { correct, total } = score(all, items!);
      useProgress.getState().logExercise({ kind: 'tirages', correct, total, detail: mode }, `${correct} sur ${total}`);
    }
  };

  const score = (rs: HuntResult[], its: TirageItem[]) => {
    let correct = 0;
    let total = 0;
    rs.forEach((r, i) => {
      if (its[i].solutions.length === 0) {
        total++;
        if (r.noneCorrect) correct++;
      } else {
        total += r.total;
        correct += r.found.length;
      }
    });
    return { correct, total };
  };

  if (!started) {
    const rank = cursor[mode] ?? 0;
    return (
      <div className="mdl-page mdl-page--narrow">
        <Card hero>
          <div className="mdl-card__eyebrow">Tirages fréquents</div>
          <h1>Les tirages les plus probables</h1>
          <p className="mdl-lead">
            Les tirages arrivent par ordre de probabilité : vous apprenez d’abord ceux que vous verrez le plus souvent en partie.
          </p>
          <Field group label="Type de tirage">
            <Segmented<Mode>
              value={mode}
              onChange={setMode}
              options={(['7', '8', '6+1', '7+1', ...(customCount ? ['perso'] : [])] as Mode[]).map((m) => ({ value: m, label: MODE_LABEL[m] }))}
            />
          </Field>
          {mode !== 'perso' && <p className="mdl-hint">Vous en êtes au tirage n° {rank + 1} de cette liste.</p>}
          <Field group label="Nombre de tirages">
            <Segmented<number> value={count} onChange={setCount} options={[3, 5, 10].map((v) => ({ value: v, label: String(v) }))} />
          </Field>
          <Field group label="Chronomètre">
            <Segmented<number>
              value={seconds}
              onChange={setSeconds}
              options={[
                { value: 0, label: 'Sans' },
                { value: 60, label: '1 min' },
                { value: 120, label: '2 min' },
                { value: 180, label: '3 min' },
              ]}
            />
          </Field>
          <div className="mdl-card__footer">
            <Button variant="primary" size="lg" kbd="Entrée" data-enter onClick={start}>
              Commencer
            </Button>
            {rank > 0 && mode !== 'perso' && (
              <Button variant="ghost" onClick={() => useProgress.getState().setCursor(mode, 0)}>
                Repartir du début de la liste
              </Button>
            )}
          </div>
        </Card>
      </div>
    );
  }

  if (!items) return null;

  if (index >= items.length) {
    const { correct, total } = score(results, items);
    const pct = total ? Math.round((correct / total) * 100) : 0;
    const summary = `${correct} mot${correct > 1 ? 's' : ''} trouvé${correct > 1 ? 's' : ''} sur ${total}`;
    return (
      <div className="mdl-page mdl-page--narrow">
        <ResultSummary
          eyebrow={`Tirages fréquents · ${MODE_LABEL[mode]}`}
          big={`${correct} sur ${total}`}
          sub={`${items.length} tirages`}
          pct={pct}
          phrase={appreciation(pct)}
          facts={results.flatMap((r, i) => (r.missed.length ? [`${items[i].letters} : ${r.missed.join(', ')}`] : []))}
          actions={
            session ? (
              <Button variant="primary" size="lg" kbd="Entrée" data-enter onClick={() => session.onDone({ correct, total, summary })}>
                Continuer la séance
              </Button>
            ) : (
              <>
                <Button variant="primary" size="lg" kbd="Entrée" data-enter onClick={start}>
                  Tirages suivants
                </Button>
                <Button variant="secondary" onClick={() => setStarted(false)}>
                  Changer de type
                </Button>
                <Button variant="ghost" onClick={() => navigate('/')}>
                  Accueil
                </Button>
              </>
            )
          }
        />
      </div>
    );
  }

  const item = items[index];
  return (
    <TirageRound
      key={`${index}-${item.letters}`}
      item={item}
      mode={mode}
      seconds={session ? 0 : seconds}
      progress={<StepsBar total={items.length} current={index} label={`Tirage ${index + 1} sur ${items.length}`} />}
      label={session?.stepLabel}
      quit={quit}
      last={index + 1 === items.length}
      onFinish={onFinish}
      onNext={onNext}
    />
  );
}

function TirageRound({
  item,
  mode,
  seconds,
  progress,
  label,
  quit,
  last,
  onFinish,
  onNext,
}: {
  item: TirageItem;
  mode: Mode;
  seconds: number;
  progress: ReactNode;
  label?: string;
  quit: () => void;
  last: boolean;
  onFinish: (r: HuntResult) => void;
  onNext: (r: HuntResult) => void;
}) {
  const plus = mode === '6+1' || mode === '7+1';
  const solutions = useMemo(() => item.solutions, [item]);
  return (
    <ExerciseShell
      layout="center"
      title={`Tirages fréquents · ${MODE_LABEL[mode]}`}
      prompt={MODE_PROMPT[mode]}
      progress={label ? <span>{label}</span> : undefined}
      topRight={progress}
      onQuit={quit}
    >
      <AnagramHunt
        letters={item.letters}
        solutions={solutions}
        plus={plus}
        allowNone={mode === '8'}
        timerSeconds={seconds}
        onFinish={onFinish}
        onNext={onNext}
        finishLabel={last ? 'Voir le bilan' : 'Tirage suivant'}
      />
    </ExerciseShell>
  );
}
