/** Parcours de vocabulaire : paliers débloqués à 90 % de maîtrise. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useNavigate } from 'react-router';
import { ExerciseShell, ResultSummary, appreciation } from '../components/ExerciseShell';
import { AnagramItem, ValidityItem } from '../components/WordGames';
import { Badge, Button, Card, Feedback, LetterGrid, Modal, ProgressBar, StepsBar, Tabs } from '../components/ui';
import { Definition } from '../components/WordInfo';
import { getLexicon } from '../lib/dictionary';
import { PALIERS, PARCOURS, palierWords, customPalier, masteryPct, type Palier } from '../lib/paliers';
import { useDaily } from '../store/daily';
import { useContent, allLists } from '../store/content';
import { useProgress } from '../store/progress';
import { makeRng, randomSeed, pick, shuffle, type Rng } from '../engine/rng';
import { ALPHABET } from '../engine/letters';
import { today } from '../lib/dates';
import type { ExerciseProps } from '../lib/session';

type Item =
  | { kind: 'validite'; word: string; valid: boolean; from?: string }
  | { kind: 'completion'; prefix: string; length: number; answers: string[] }
  | { kind: 'anagramme'; word: string };

function usePaliers(): Palier[] {
  const lists = useContent(useShallow((s) => allLists(s)));
  return useMemo(() => [...PALIERS, ...lists.map(customPalier)], [lists]);
}

/** Un palier est ouvert si c'est le premier de son parcours, ou si le précédent est maîtrisé à 90 %. */
function unlocked(all: Palier[], p: Palier, mastery: Record<string, Record<string, { streak: number }>>): boolean {
  if (p.parcours === 'themes') return true;
  const same = all.filter((x) => x.parcours === p.parcours);
  const i = same.indexOf(p);
  if (i <= 0) return true;
  const prev = same[i - 1];
  return masteryPct(palierWords(getLexicon(), prev), mastery[prev.id]) >= 90;
}

function fakeOf(rng: Rng, word: string): string | null {
  const lex = getLexicon();
  for (let k = 0; k < 30; k++) {
    const i = Math.floor(rng() * word.length);
    const l = pick(rng, ALPHABET.split(''));
    const w = word.slice(0, i) + l + word.slice(i + 1);
    if (w !== word && !lex.has(w)) return w;
  }
  return null;
}

function buildItems(p: Palier, n: number, mastery: Record<string, { streak: number; last: string }> | undefined): Item[] {
  const lex = getLexicon();
  const rng = makeRng(randomSeed());
  const words = palierWords(lex, p);
  if (!words.length) return [];
  const d = today();
  // Priorité aux mots pas encore maîtrisés et pas déjà vus aujourd'hui.
  const weight = (w: string) => {
    const m = mastery?.[w];
    if (!m) return 0;
    if (m.streak >= 2) return 3;
    return m.last === d ? 2 : 1;
  };
  const ordered = shuffle(rng, words).sort((a, b) => weight(a) - weight(b));
  const items: Item[] = [];
  const used = new Set<string>();
  let wi = 0;
  const nextWord = () => {
    while (wi < ordered.length && used.has(ordered[wi])) wi++;
    const w = ordered[wi % ordered.length];
    wi++;
    used.add(w);
    return w;
  };
  const short = words.every((w) => w.length <= 3);
  for (let i = 0; i < n; i++) {
    const r = rng();
    if (short && r < 0.3) {
      // Complétion : « Quels mots de N lettres commencent par … ? »
      const w = nextWord();
      const prefix = w.slice(0, w.length - 1);
      const answers = words.filter((x) => x.length === w.length && x.startsWith(prefix));
      items.push({ kind: 'completion', prefix, length: w.length, answers });
    } else if (!short && r < 0.25 && words.length > 3) {
      const w = nextWord();
      if (w.length >= 4) items.push({ kind: 'anagramme', word: w });
      else items.push({ kind: 'validite', word: w, valid: true });
    } else if (r < 0.65) {
      items.push({ kind: 'validite', word: nextWord(), valid: true });
    } else {
      const base = pick(rng, words);
      const f = fakeOf(rng, base);
      if (f) items.push({ kind: 'validite', word: f, valid: false, from: base });
      else items.push({ kind: 'validite', word: nextWord(), valid: true });
    }
  }
  return items;
}

function CompletionItem({ item, onDone }: { item: Extract<Item, { kind: 'completion' }>; onDone: (r: { correct: string[]; missed: string[]; wrong: string[] }) => void }) {
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [checked, setChecked] = useState(false);
  const good = useMemo(() => new Set(item.answers.map((w) => w[w.length - 1])), [item]);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  const result = () => ({
    correct: item.answers.filter((w) => sel.has(w[w.length - 1])),
    missed: item.answers.filter((w) => !sel.has(w[w.length - 1])),
    wrong: [...sel].filter((l) => !good.has(l)).map((l) => item.prefix + l),
  });
  const resultRef = useRef(result);
  resultRef.current = result;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || document.querySelector('[role="dialog"]')) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        if (!checked) setChecked(true);
        else doneRef.current(resultRef.current());
      } else if (!checked && /^[a-zA-Z]$/.test(e.key)) {
        const l = e.key.toUpperCase();
        setSel((s) => {
          const n = new Set(s);
          if (n.has(l)) n.delete(l);
          else n.add(l);
          return n;
        });
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [checked]);
  return (
    <div className="mdl-completion">
      <div className="mdl-bigword mdl-mono">
        {item.prefix}
        <span className="mdl-completion__blank">_</span>
      </div>
      <p className="mdl-hint">Cliquez toutes les lettres qui complètent un mot valide (ou tapez-les au clavier).</p>
      <LetterGrid
        selected={sel}
        disabled={checked}
        result={checked ? { good } : undefined}
        onToggle={(l) =>
          setSel((s) => {
            const n = new Set(s);
            if (n.has(l)) n.delete(l);
            else n.add(l);
            return n;
          })
        }
      />
      <div className="mdl-ex__actions mdl-ex__actions--row">
        {!checked ? (
          <Button variant="primary" size="lg" kbd="Entrée" onClick={() => setChecked(true)}>
            Vérifier
          </Button>
        ) : (
          <>
            <Feedback kind={result().missed.length === 0 && result().wrong.length === 0 ? 'success' : 'info'} title={result().missed.length === 0 && result().wrong.length === 0 ? 'Juste.' : 'Pas tout à fait.'}>
              Les mots : {item.answers.join(', ')}.
            </Feedback>
            <Button variant="primary" size="lg" kbd="Entrée" onClick={() => onDone(result())}>
              Continuer
            </Button>
          </>
        )}
      </div>
    </div>
  );
}

function Training({ palier, n, label, onQuit, onEnd }: { palier: Palier; n: number; label?: string; onQuit: () => void; onEnd: (correct: number, total: number) => void }) {
  const mastery = useDaily((s) => s.mastery[palier.id]);
  const recordMastery = useDaily((s) => s.recordMastery);
  const [items] = useState(() => buildItems(palier, n, mastery));
  const [index, setIndex] = useState(0);
  const [score, setScore] = useState({ correct: 0, total: 0 });
  const [missed, setMissed] = useState<string[]>([]);
  const words = palierWords(getLexicon(), palier);
  const before = useState(() => masteryPct(words, mastery))[0];

  const next = (ok: boolean, missedWords: string[] = []) => {
    setScore((s) => ({ correct: s.correct + (ok ? 1 : 0), total: s.total + 1 }));
    if (missedWords.length) setMissed((m) => [...m, ...missedWords]);
    setIndex((i) => i + 1);
  };

  if (index >= items.length) {
    const after = masteryPct(words, useDaily.getState().mastery[palier.id]);
    const pct = score.total ? Math.round((score.correct / score.total) * 100) : 0;
    const unlockedNow = before < 90 && after >= 90;
    return (
      <div className="mdl-page mdl-page--narrow">
        <ResultSummary
          eyebrow={palier.label}
          big={`${score.correct} sur ${score.total}`}
          sub={`Maîtrise du palier : ${after} %`}
          pct={pct}
          phrase={appreciation(pct)}
          facts={missed.length ? [`À retravailler : ${[...new Set(missed)].join(', ')}`] : []}
          actions={
            <Button variant="primary" size="lg" kbd="Entrée" data-enter onClick={() => onEnd(score.correct, score.total)}>
              Continuer
            </Button>
          }
        >
          {unlockedNow && <Feedback kind="success" title="Palier maîtrisé : vous débloquez le palier suivant." />}
          <p className="mdl-hint">Un mot compte comme maîtrisé après deux bonnes réponses, à des jours différents.</p>
        </ResultSummary>
      </div>
    );
  }

  const item = items[index];
  const prompt =
    item.kind === 'validite' ? 'Ce mot est-il valide ?' : item.kind === 'anagramme' ? 'Retrouvez le mot caché dans ces lettres.' : `Quels mots de ${item.length} lettres commencent par ${item.prefix} ?`;
  return (
    <ExerciseShell
      layout="center"
      title={palier.label}
      prompt={prompt}
      progress={label ? <span>{label}</span> : undefined}
      topRight={<StepsBar total={items.length} current={index} label={`${index + 1} sur ${items.length}`} />}
      onQuit={onQuit}
    >
      {item.kind === 'validite' ? (
        <ValidityItem
          key={index}
          word={item.word}
          valid={item.valid}
          from={item.from}
          onAnswer={(a) => {
            if (item.valid) recordMastery(palier.id, item.word, a.correct);
            else if (item.from && !a.correct) recordMastery(palier.id, item.from, false);
          }}
          onNext={(a) => next(a.correct, a.correct || !item.valid ? [] : [item.word])}
        />
      ) : item.kind === 'anagramme' ? (
        <AnagramItem
          key={index}
          word={item.word}
          onDone={(r) => {
            recordMastery(palier.id, item.word, r.ok);
            next(r.ok, r.ok ? [] : [item.word]);
          }}
        />
      ) : (
        <CompletionItem
          key={index}
          item={item}
          onDone={(r) => {
            for (const w of item.answers) recordMastery(palier.id, w, r.correct.includes(w) && r.wrong.length === 0);
            next(r.missed.length === 0 && r.wrong.length === 0, r.missed);
          }}
        />
      )}
    </ExerciseShell>
  );
}

function WordList({ palier }: { palier: Palier }) {
  const mastery = useDaily((s) => s.mastery[palier.id]);
  const words = palierWords(getLexicon(), palier);
  const [open, setOpen] = useState<string | null>(null);
  return (
    <>
      <p className="mdl-hint">
        {words.length} mots · maîtrise {masteryPct(words, mastery)} %. Cliquez un mot pour sa définition.
      </p>
      <ul className="mdl-wordlist">
        {words.map((w) => (
          <li key={w}>
            <button type="button" className={`mdl-wordlist__w ${(mastery?.[w]?.streak ?? 0) >= 2 ? 'is-mastered' : ''}`} onClick={() => setOpen(w)}>
              {w}
              {(mastery?.[w]?.streak ?? 0) >= 2 && <span aria-label="maîtrisé"> ✓</span>}
            </button>
          </li>
        ))}
      </ul>
      <Modal open={!!open} title={open ?? ''} onClose={() => setOpen(null)}>
        {open && <Definition word={open} />}
      </Modal>
    </>
  );
}

export default function Paliers({ session }: ExerciseProps) {
  const navigate = useNavigate();
  const all = usePaliers();
  const mastery = useDaily((s) => s.mastery);
  const [selected, setSelected] = useState<Palier | null>(() => {
    if (!session) return null;
    const lex = getLexicon();
    const m = useDaily.getState().mastery;
    const inParcours = all.filter((p) => p.parcours === (session.param ?? 'petits'));
    return inParcours.find((p) => unlocked(all, p, m) && masteryPct(palierWords(lex, p), m[p.id]) < 90) ?? inParcours[0] ?? all[0];
  });
  const [tab, setTab] = useState<'train' | 'list'>('train');
  const [training, setTraining] = useState(!!session);
  const [peek, setPeek] = useState<Palier | null>(null);
  const lex = getLexicon();

  if (selected && training) {
    return (
      <Training
        palier={selected}
        n={session?.items ?? 15}
        label={session?.stepLabel}
        onQuit={session ? session.onQuit : () => setTraining(false)}
        onEnd={(correct, total) => {
          useProgress.getState().logExercise({ kind: 'paliers', correct, total, detail: selected.id }, `${correct} sur ${total}`);
          if (session) session.onDone({ correct, total, summary: `${selected.label} : ${correct} sur ${total}` });
          else setTraining(false);
        }}
      />
    );
  }

  if (selected) {
    const words = palierWords(lex, selected);
    const pct = masteryPct(words, mastery[selected.id]);
    return (
      <div className="mdl-page">
        <div className="mdl-page__head">
          <Button variant="ghost" onClick={() => setSelected(null)}>
            ← Parcours
          </Button>
          <h1>{selected.label}</h1>
          <p className="mdl-lead">{selected.description}</p>
          <ProgressBar value={pct} label={`Maîtrise : ${pct} %`} mark={90} />
        </div>
        <Tabs<'train' | 'list'>
          value={tab}
          onChange={setTab}
          tabs={[
            { value: 'train', label: 'S’entraîner' },
            { value: 'list', label: 'La liste' },
          ]}
        />
        {tab === 'train' ? (
          <Card>
            <p>Une série de 15 questions : valide ou pas, mots à compléter, anagrammes courtes. Les mots les moins sûrs reviennent en priorité.</p>
            <div className="mdl-card__footer">
              <Button variant="primary" size="lg" kbd="Entrée" data-enter onClick={() => setTraining(true)} disabled={!words.length}>
                Commencer une série
              </Button>
            </div>
          </Card>
        ) : (
          <WordList palier={selected} />
        )}
      </div>
    );
  }

  return (
    <div className="mdl-page">
      <div className="mdl-page__head">
        <Button variant="ghost" onClick={() => navigate('/exercices')}>
          ← Exercices
        </Button>
        <h1>Parcours de vocabulaire</h1>
        <p className="mdl-lead">Chaque palier se débloque quand vous maîtrisez le précédent à 90 %.</p>
      </div>
      {PARCOURS.map((parc) => {
        const list = all.filter((p) => p.parcours === parc.id);
        if (!list.length) return null;
        return (
          <section key={parc.id} className="mdl-section">
            <h2>{parc.label}</h2>
            <p className="mdl-hint">{parc.description}</p>
            <div className="mdl-paliers">
              {list.map((p) => {
                const open = unlocked(all, p, mastery);
                const words = palierWords(lex, p);
                const pct = masteryPct(words, mastery[p.id]);
                return (
                  <div key={p.id} className={`mdl-palier ${open ? '' : 'is-locked'}`}>
                    <div className="mdl-palier__title">{p.label}</div>
                    <div className="mdl-hint">{words.length} mots</div>
                    {open ? (
                      <>
                        <ProgressBar value={pct} label={`${pct} %`} mark={90} />
                        {pct >= 90 ? <Badge variant="success">Maîtrisé</Badge> : null}
                        <Button variant={pct >= 90 ? 'secondary' : 'primary'} onClick={() => setSelected(p)}>
                          {pct > 0 ? 'Continuer' : 'Commencer'}
                        </Button>
                      </>
                    ) : (
                      <>
                        <p className="mdl-palier__lock">
                          <span aria-hidden>🔒</span> Se débloque à 90 % de maîtrise du palier précédent.
                        </p>
                        <button type="button" className="mdl-link" onClick={() => setPeek(p)}>
                          Jeter un œil
                        </button>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
      <Modal open={!!peek} title={peek?.label ?? ''} onClose={() => setPeek(null)} size="lg">
        {peek && <WordList palier={peek} />}
      </Modal>
    </div>
  );
}
