/** Mini-jeux de mots réutilisables : validité, raccords, anagramme simple, chasse aux anagrammes. */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Badge, Button, Confirm, Feedback, LetterGrid, ProgressBar, Tabs, WordInput } from './ui';
import { Tile } from './Board';
import { Definition } from './WordInfo';
import { useCountdown, Timer } from './Timer';
import { getLexicon } from '../lib/dictionary';
import { hooks, type Hooks } from '../engine/anagram';
import { shuffle, makeRng, randomSeed } from '../engine/rng';
import { alphagram } from '../engine/letters';
import { TRAP_LABELS, type Trap } from '../engine/traps';

const isTyping = (e: KeyboardEvent) => {
  const t = e.target as HTMLElement | null;
  return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
};
const modalOpen = () => !!document.querySelector('[role="dialog"]');

export function BigWord({ word, hidden }: { word: string; hidden?: boolean }) {
  return (
    <div className="mdl-bigword" aria-label={word}>
      {[...word].map((ch, i) => (
        <Tile key={i} letter={hidden ? '' : ch} size="word" />
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- Validité

export interface ValidityAnswer {
  word: string;
  valid: boolean;
  /** null = temps écoulé (non répondu). */
  answer: boolean | null;
  correct: boolean;
}

export function ValidityItem({
  word,
  valid,
  trap,
  from,
  note,
  timerSeconds = 0,
  onAnswer,
  onNext,
  nextLabel = 'Mot suivant',
  yesLabel = 'Valide',
  noLabel = 'Pas valide',
  validText,
  invalidText,
}: {
  word: string;
  valid: boolean;
  trap?: Trap;
  from?: string;
  note?: string;
  timerSeconds?: number;
  onAnswer?: (a: ValidityAnswer) => void;
  onNext: (a: ValidityAnswer) => void;
  nextLabel?: string;
  yesLabel?: string;
  noLabel?: string;
  /** Phrases de correction sur mesure (Semaine ODS). */
  validText?: string;
  invalidText?: string;
}) {
  const [answer, setAnswer] = useState<ValidityAnswer | null>(null);
  const timer = useCountdown(timerSeconds, !answer, word);
  const answerRef = useRef(answer);
  answerRef.current = answer;

  const give = useCallback(
    (a: boolean | null) => {
      if (answerRef.current) return;
      const res = { word, valid, answer: a, correct: a === valid };
      setAnswer(res);
      onAnswer?.(res);
    },
    [word, valid, onAnswer],
  );

  useEffect(() => {
    if (timer.expired && !answerRef.current) give(null);
  }, [timer.expired, give]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e) || modalOpen() || e.altKey || e.ctrlKey || e.metaKey) return;
      const k = e.key.toLowerCase();
      if (!answerRef.current) {
        if (k === 'v' || e.key === 'ArrowLeft') {
          e.preventDefault();
          give(true);
        } else if (k === 'n' || e.key === 'ArrowRight') {
          e.preventDefault();
          give(false);
        }
      } else if (e.key === 'Enter') {
        e.preventDefault();
        onNext(answerRef.current);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [give, onNext]);

  return (
    <div className="mdl-validity">
      <BigWord word={word} />
      {timer.enabled && !answer && <Timer remaining={timer.remaining} total={timer.total} paused={false} />}
      <div className="mdl-validity__buttons">
        <button
          type="button"
          className={`mdl-validity__btn ${answer?.answer === true ? 'is-chosen' : ''}`}
          disabled={!!answer}
          onClick={() => give(true)}
        >
          <span aria-hidden>✓</span> {yesLabel} <kbd className="mdl-kbd">V</kbd>
        </button>
        <button
          type="button"
          className={`mdl-validity__btn ${answer?.answer === false ? 'is-chosen' : ''}`}
          disabled={!!answer}
          onClick={() => give(false)}
        >
          <span aria-hidden>×</span> {noLabel} <kbd className="mdl-kbd">N</kbd>
        </button>
      </div>
      {answer && (
        <div className="mdl-validity__feedback">
          {answer.answer === null ? (
            <Feedback kind="info" title="Temps écoulé : comptée comme non répondue.">
              {valid ? `${word} est valide.` : `${word} n’est pas valide.`}
            </Feedback>
          ) : (
            <Feedback kind={answer.correct ? 'success' : 'error'} title={answer.correct ? 'Juste.' : 'Pas tout à fait.'}>
              {valid ? (
                <>{validText ?? `${word} est valide.`}</>
              ) : invalidText ? (
                <>{invalidText}</>
              ) : trap ? (
                <>
                  {word} n’est pas valide ({TRAP_LABELS[trap.kind]}) : {trap.kind === 'graphie' ? <>le mot valide est {trap.from}.</> : <>le piège est construit sur {trap.from}.</>}
                </>
              ) : from ? (
                <>
                  {word} n’est pas valide : pensez à {from}.
                </>
              ) : (
                <>{word} n’est pas valide.</>
              )}
              {note && <> {note}</>}
            </Feedback>
          )}
          {valid && <Definition word={word} collapsed />}
          <Button variant="primary" size="lg" kbd="Entrée" onClick={() => onNext(answer)} data-autofocus>
            {nextLabel}
          </Button>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- Raccords

type Side = 'front' | 'back' | 'benjamins';
const SIDE_LABEL: Record<Side, string> = { front: 'Devant', back: 'Derrière', benjamins: 'Benjamins (3 lettres devant)' };

export interface HookResult {
  word: string;
  correct: number;
  total: number;
  perfect: boolean;
  /** Mots formés oubliés ou lettres fausses. */
  missed: string[];
  wrong: string[];
  sides: Partial<Record<Side, { found: number; total: number }>>;
}

export function HookItem({
  word,
  sides: sidesProp,
  onDone,
  doneLabel = 'Mot suivant',
}: {
  word: string;
  sides?: Side[];
  onDone: (r: HookResult) => void;
  doneLabel?: string;
}) {
  const h: Hooks = useMemo(() => hooks(getLexicon().dawg, word), [word]);
  const sides: Side[] = useMemo(
    () => sidesProp ?? (word.length >= 5 && word.length <= 8 && h.benjamins.length > 0 ? ['front', 'back', 'benjamins'] : ['front', 'back']),
    [sidesProp, word, h],
  );
  const [tab, setTab] = useState<Side>(sides[0]);
  const [sel, setSel] = useState<Record<'front' | 'back', Set<string>>>({ front: new Set(), back: new Set() });
  const [benj, setBenj] = useState<string[]>([]);
  const [benjInput, setBenjInput] = useState('');
  const [benjMsg, setBenjMsg] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);

  const toggle = useCallback(
    (l: string) => {
      if (checked || tab === 'benjamins') return;
      setSel((s) => {
        const next = new Set(s[tab]);
        if (next.has(l)) next.delete(l);
        else next.add(l);
        return { ...s, [tab]: next };
      });
    },
    [checked, tab],
  );

  const result = useMemo((): HookResult => {
    let correct = 0;
    let total = 0;
    const missed: string[] = [];
    const wrong: string[] = [];
    const per: HookResult['sides'] = {};
    for (const side of sides) {
      if (side === 'benjamins') {
        const good = benj.filter((b) => h.benjamins.includes(b));
        per.benjamins = { found: good.length, total: h.benjamins.length };
        correct += good.length;
        total += h.benjamins.length;
        h.benjamins.filter((b) => !good.includes(b)).forEach((b) => missed.push(b + word));
        continue;
      }
      const goodSet = new Set(h[side]);
      const chosen = sel[side];
      let found = 0;
      for (const l of chosen) {
        if (goodSet.has(l)) found++;
        else wrong.push(side === 'front' ? l + word : word + l);
      }
      for (const l of goodSet) if (!chosen.has(l)) missed.push(side === 'front' ? l + word : word + l);
      per[side] = { found, total: goodSet.size };
      correct += found;
      total += goodSet.size;
    }
    return { word, correct, total, perfect: missed.length === 0 && wrong.length === 0, missed, wrong, sides: per };
  }, [sides, sel, benj, h, word]);

  const check = useCallback(() => setChecked(true), []);
  const resultRef = useRef(result);
  resultRef.current = result;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e) || modalOpen() || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        if (!checked) check();
        else onDone(resultRef.current);
        return;
      }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        const i = sides.indexOf(tab);
        const n = sides[(i + (e.key === 'ArrowRight' ? 1 : sides.length - 1)) % sides.length];
        setTab(n);
        return;
      }
      if (/^[a-zA-Z]$/.test(e.key)) {
        e.preventDefault();
        toggle(e.key.toUpperCase());
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [checked, check, onDone, toggle, sides, tab]);

  const addBenj = () => {
    const b = benjInput.trim().toUpperCase();
    setBenjInput('');
    if (b.length !== 3) {
      setBenjMsg('Un benjamin compte exactement trois lettres.');
      return;
    }
    if (benj.includes(b)) {
      setBenjMsg(`Vous avez déjà proposé ${b}.`);
      return;
    }
    setBenj((x) => [...x, b]);
    setBenjMsg(null);
  };

  return (
    <div className="mdl-hooks">
      <div className="mdl-hooks__word">
        <span className="mdl-hooks__slot" aria-hidden>
          ?
        </span>
        <BigWord word={word} />
        <span className="mdl-hooks__slot" aria-hidden>
          ?
        </span>
      </div>
      <Tabs<Side> value={tab} onChange={setTab} tabs={sides.map((s) => ({ value: s, label: SIDE_LABEL[s] + (checked && result.sides[s] ? ` · ${result.sides[s]!.found} sur ${result.sides[s]!.total}` : '') }))} />
      {tab !== 'benjamins' ? (
        <>
          <p className="mdl-hint">
            {tab === 'front' ? `Cliquez les lettres qui forment un mot valide placées devant ${word}.` : `Cliquez les lettres qui forment un mot valide placées derrière ${word}.`} Il se peut qu’aucune lettre ne convienne.
          </p>
          <LetterGrid selected={sel[tab]} onToggle={toggle} disabled={checked} result={checked ? { good: new Set(h[tab]) } : undefined} />
          <p className="mdl-hooks__selection">
            Sélection : {sel[tab].size ? [...sel[tab]].sort().join(' ') : '—'}
          </p>
          {checked && h[tab].length > 0 && (
            <p className="mdl-hooks__formed mdl-mono">
              {h[tab].map((l) => (tab === 'front' ? l + word : word + l)).join(' · ')}
            </p>
          )}
          {checked && h[tab].length === 0 && <p className="mdl-hint">Aucune lettre ne convenait de ce côté.</p>}
        </>
      ) : (
        <>
          <p className="mdl-hint">Tapez trois lettres à placer devant {word} pour former un mot (benjamin), puis Entrée.</p>
          {!checked && (
            <div className="mdl-hooks__benjinput">
              <WordInput label="Benjamin (3 lettres)" value={benjInput} onChange={setBenjInput} onSubmit={addBenj} maxLength={3} />
              <Button variant="secondary" onClick={addBenj}>
                Ajouter
              </Button>
            </div>
          )}
          {benjMsg && <p className="mdl-status mdl-status--info">{benjMsg}</p>}
          <ul className="mdl-chips">
            {benj.map((b) => {
              const ok = h.benjamins.includes(b);
              return (
                <li key={b} className={`mdl-chip ${checked ? (ok ? 'is-good' : 'is-bad') : ''}`}>
                  {checked ? (ok ? '✓ ' : '× ') : ''}
                  {b + word}
                </li>
              );
            })}
            {checked &&
              h.benjamins
                .filter((b) => !benj.includes(b))
                .map((b) => (
                  <li key={b} className="mdl-chip is-missed">
                    {b + word} <span className="mdl-hint">oublié</span>
                  </li>
                ))}
          </ul>
          <p className="mdl-hint">
            {checked ? `${result.sides.benjamins?.found ?? 0} sur ${h.benjamins.length} trouvés` : `${h.benjamins.length} benjamin${h.benjamins.length > 1 ? 's' : ''} à trouver`}
          </p>
        </>
      )}
      <div className="mdl-ex__actions mdl-ex__actions--row">
        {!checked ? (
          <>
            <Button variant="ghost" onClick={check}>
              Je ne sais pas
            </Button>
            <Button variant="primary" size="lg" kbd="Entrée" onClick={check}>
              Vérifier
            </Button>
          </>
        ) : (
          <>
            <Feedback kind={result.perfect ? 'success' : 'info'} title={result.perfect ? 'Juste.' : 'Pas tout à fait.'}>
              {sides
                .map((s) => (result.sides[s] ? `${SIDE_LABEL[s].split(' ')[0]} : ${result.sides[s]!.found} sur ${result.sides[s]!.total}` : ''))
                .filter(Boolean)
                .join(' · ')}
              {result.wrong.length > 0 && ` · Pas valides : ${result.wrong.join(', ')}`}
            </Feedback>
            <Button variant="primary" size="lg" kbd="Entrée" onClick={() => onDone(result)}>
              {doneLabel}
            </Button>
          </>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Anagramme simple (révision)

export function AnagramItem({
  word,
  onDone,
}: {
  word: string;
  onDone: (r: { ok: boolean; answer: string }) => void;
}) {
  const [letters, setLetters] = useState(() => {
    const rng = makeRng(randomSeed());
    let s = word;
    for (let i = 0; i < 5 && s === word; i++) s = shuffle(rng, [...word]).join('');
    return s;
  });
  const [value, setValue] = useState('');
  const [hint, setHint] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [done, setDone] = useState<{ ok: boolean; answer: string } | null>(null);

  const submit = () => {
    const v = value.toUpperCase();
    if (!v) return;
    if (alphagram(v) !== alphagram(word)) {
      setMsg('Ce mot n’utilise pas exactement ces lettres.');
      setValue('');
      return;
    }
    if (v === word || getLexicon().has(v)) {
      setDone({ ok: true, answer: v });
      return;
    }
    setMsg(`${v} n’est pas dans l’ODS.`);
    setValue('');
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (done && e.key === 'Enter' && !modalOpen()) {
        e.preventDefault();
        onDone(done);
      }
      if (!done && e.key === '1' && !isTyping(e)) setLetters((l) => shuffle(makeRng(randomSeed()), [...l]).join(''));
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [done, onDone]);

  return (
    <div className="mdl-anagram">
      <div className="mdl-bigword">
        {[...letters].map((ch, i) => (
          <Tile key={i} letter={ch} size="word" />
        ))}
        <Button variant="ghost" onClick={() => setLetters((l) => shuffle(makeRng(randomSeed()), [...l]).join(''))} kbd="1">
          Mélanger
        </Button>
      </div>
      {hint && !done && <p className="mdl-hint">Indice : le mot commence par {word[0]}.</p>}
      {!done ? (
        <>
          <WordInput label="Votre mot" value={value} onChange={setValue} onSubmit={submit} maxLength={word.length} />
          {msg && <p className="mdl-status mdl-status--info">{msg}</p>}
          <div className="mdl-ex__actions mdl-ex__actions--row">
            {!hint && (
              <Button variant="ghost" onClick={() => setHint(true)}>
                Indice
              </Button>
            )}
            <Button variant="ghost" onClick={() => setDone({ ok: false, answer: '' })}>
              Je ne trouve pas
            </Button>
            <Button variant="primary" size="lg" kbd="Entrée" onClick={submit}>
              Proposer
            </Button>
          </div>
        </>
      ) : (
        <div className="mdl-ex__actions mdl-ex__actions--row">
          <Feedback kind={done.ok ? 'success' : 'error'} title={done.ok ? 'Juste.' : 'Pas tout à fait.'}>
            {done.ok ? (done.answer === word ? `C’était bien ${word}.` : `${done.answer} est valide ; on cherchait aussi ${word}.`) : `C’était ${word}.`}
          </Feedback>
          <Button variant="primary" size="lg" kbd="Entrée" data-autofocus onClick={() => onDone(done)}>
            Continuer
          </Button>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- Chasse aux anagrammes (tirages, analyse)

export interface HuntSolution {
  word: string;
  /** Lettre ajoutée (modes « + 1 »). */
  letter?: string;
}

export interface HuntResult {
  found: string[];
  missed: string[];
  total: number;
  revealed: boolean;
  /** Propositions invalides mais plausibles (bonnes lettres). */
  invalid: string[];
  ms: number;
  noneCorrect?: boolean;
}

export function AnagramHunt({
  letters,
  solutions,
  plus,
  timerSeconds = 0,
  allowNone,
  showSlots = true,
  onFinish,
  finishLabel = 'Tirage suivant',
  onNext,
}: {
  letters: string;
  solutions: HuntSolution[];
  /** Mode « une lettre en plus ». */
  plus?: boolean;
  timerSeconds?: number;
  /** Propose le bouton « Il n'y en a pas ». */
  allowNone?: boolean;
  showSlots?: boolean;
  onFinish?: (r: HuntResult) => void;
  finishLabel?: string;
  onNext: (r: HuntResult) => void;
}) {
  const [order, setOrder] = useState(letters);
  const [value, setValue] = useState('');
  const [found, setFound] = useState<string[]>([]);
  const [invalid, setInvalid] = useState<string[]>([]);
  const [msg, setMsg] = useState<{ kind: 'success' | 'error' | 'info'; text: string } | null>(null);
  const [hints, setHints] = useState(0);
  const [showLetters, setShowLetters] = useState(false);
  const [confirmReveal, setConfirmReveal] = useState(false);
  const [result, setResult] = useState<HuntResult | null>(null);
  const start = useRef(Date.now());
  const sorted = useMemo(() => [...solutions].sort((a, b) => a.word.localeCompare(b.word)), [solutions]);
  const solSet = useMemo(() => new Set(solutions.map((s) => s.word)), [solutions]);
  const timer = useCountdown(timerSeconds, !result, letters);
  const msgTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    setOrder(letters);
  }, [letters]);

  const flash = (kind: 'success' | 'error' | 'info', text: string) => {
    setMsg({ kind, text });
    window.clearTimeout(msgTimer.current);
    msgTimer.current = window.setTimeout(() => setMsg(null), 4000);
  };

  const finishedRef = useRef(false);
  const finish = useCallback(
    (revealed: boolean, noneCorrect?: boolean) => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      {
        const r: HuntResult = {
          found,
          missed: sorted.map((s) => s.word).filter((w) => !found.includes(w)),
          total: solutions.length,
          revealed,
          invalid,
          ms: Date.now() - start.current,
          noneCorrect,
        };
        setResult(r);
        onFinish?.(r);
      }
    },
    [found, sorted, solutions.length, invalid, onFinish],
  );

  useEffect(() => {
    if (timer.expired && !result) finish(false);
  }, [timer.expired, result, finish]);

  useEffect(() => {
    if (!result && solutions.length > 0 && found.length === solutions.length) finish(false);
  }, [found, solutions.length, result, finish]);

  const submit = () => {
    const v = value.toUpperCase();
    setValue('');
    if (!v || result) return;
    const need = plus ? letters.length + 1 : letters.length;
    const extra = fitLetters(v, letters, !!plus);
    if (v.length !== need || extra === null) {
      flash('info', plus ? `Ce mot doit utiliser les ${letters.length} lettres du tirage, plus une.` : 'Ce mot n’utilise pas exactement les lettres du tirage.');
      return;
    }
    if (found.includes(v)) {
      flash('info', `Vous avez déjà trouvé ${v}.`);
      return;
    }
    if (solSet.has(v)) {
      setFound((f) => [...f, v]);
      flash('success', plus ? `✓ ${v} : juste, avec un ${extra} en plus.` : `✓ ${v} : juste.`);
      return;
    }
    setInvalid((x) => (x.includes(v) ? x : [...x, v]));
    flash('error', `× ${v} n’est pas dans l’ODS.`);
  };

  const hintText = useMemo(() => {
    const target = sorted.find((s) => !found.includes(s.word));
    if (!target) return [];
    const w = target.word;
    return [
      `Un mot commence par ${w[0]}.`,
      `Un mot se termine par -${w.slice(-3)}.`,
      `${w[0]} ${'_ '.repeat(w.length - 2)}${w[w.length - 1]}`,
    ];
  }, [sorted, found]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (modalOpen() || e.altKey || e.ctrlKey || e.metaKey) return;
      if (result) {
        if (e.key === 'Enter' && !isTyping(e)) {
          e.preventDefault();
          onNext(result);
        }
        return;
      }
      if (isTyping(e) && value !== '') return;
      if (e.key === '1' && (!isTyping(e) || value === '')) {
        e.preventDefault();
        setOrder((o) => shuffle(makeRng(randomSeed()), [...o]).join(''));
      } else if (e.key === '2' && (!isTyping(e) || value === '')) {
        e.preventDefault();
        setOrder((o) => [...o].sort().join(''));
      } else if (e.key === '3' && timer.enabled && (!isTyping(e) || value === '')) {
        e.preventDefault();
        timer.togglePause();
      } else if (e.key === '0' && allowNone && (!isTyping(e) || value === '')) {
        e.preventDefault();
        finish(false, solutions.length === 0);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [result, onNext, value, allowNone, finish, solutions.length, timer.enabled, timer.togglePause]);

  const groups = useMemo(() => {
    if (!plus) return null;
    const m = new Map<string, HuntSolution[]>();
    for (const s of sorted) m.set(s.letter ?? '?', [...(m.get(s.letter ?? '?') ?? []), s]);
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [plus, sorted]);

  const slot = (s: HuntSolution) => {
    const isFound = found.includes(s.word);
    const show = isFound || !!result;
    return (
      <li key={s.word} className={`mdl-hunt__slot ${isFound ? 'is-found' : show ? 'is-revealed' : ''}`}>
        {show ? (
          <>
            <span className="mdl-mono">{s.word}</span>
            {!isFound && <Badge>non trouvé</Badge>}
          </>
        ) : showSlots ? (
          <span className="mdl-hunt__empty" aria-label={`mot de ${s.word.length} lettres`}>
            {'○'.repeat(s.word.length)}
          </span>
        ) : (
          '…'
        )}
      </li>
    );
  };

  const total = solutions.length;
  const lettersFound = groups ? groups.filter(([, list]) => list.some((s) => found.includes(s.word))).length : 0;

  return (
    <div className="mdl-hunt">
      <div className="mdl-bigword">
        {[...order].map((ch, i) => (
          <Tile key={i} letter={ch} size="word" />
        ))}
        {plus && <Tile letter="+" size="word" extra />}
        <span className="mdl-hunt__tools">
          <Button variant="ghost" kbd="1" onClick={() => setOrder((o) => shuffle(makeRng(randomSeed()), [...o]).join(''))}>
            Mélanger
          </Button>
          <Button variant="ghost" kbd="2" onClick={() => setOrder((o) => [...o].sort().join(''))}>
            A→Z
          </Button>
        </span>
      </div>
      {timer.enabled && !result && <Timer remaining={timer.remaining} total={timer.total} onPause={timer.togglePause} paused={timer.paused} />}

      {!result && (
        <div className="mdl-hunt__input">
          <WordInput label="Votre mot" value={value} onChange={setValue} onSubmit={submit} maxLength={letters.length + (plus ? 1 : 0)} />
          <Button variant="primary" kbd="Entrée" onClick={submit} disabled={!value}>
            Proposer
          </Button>
        </div>
      )}
      <p className={`mdl-status mdl-hunt__msg ${msg ? `mdl-status--${msg.kind}` : ''}`} aria-live="polite">
        {msg?.text ?? ' '}
      </p>

      {!allowNone || result ? (
        <div className="mdl-hunt__count">
          <span>
            {plus
              ? `${total} mot${total > 1 ? 's' : ''} possible${total > 1 ? 's' : ''}${groups ? ` avec ${groups.length} lettre${groups.length > 1 ? 's' : ''} ajoutée${groups.length > 1 ? 's' : ''} différente${groups.length > 1 ? 's' : ''}` : ''} · ${found.length} trouvé${found.length > 1 ? 's' : ''}`
              : `${found.length} sur ${total} trouvé${found.length > 1 ? 's' : ''}`}
          </span>
          {total > 0 && <ProgressBar value={found.length} max={total} />}
        </div>
      ) : (
        <p className="mdl-hint">
          {found.length} trouvé{found.length > 1 ? 's' : ''}. Il se peut qu’il n’y ait aucun mot : dans ce cas, choisissez « Il n’y en a pas ».
        </p>
      )}

      {plus && groups ? (
        <div className="mdl-hunt__groups">
          {groups
            .filter(([, list]) => result || showLetters || list.some((s) => found.includes(s.word)))
            .map(([letter, list]) => (
              <div key={letter} className="mdl-hunt__group">
                <span className="mdl-hunt__plus">+ {letter}</span>
                <ul className="mdl-hunt__slots">{list.map(slot)}</ul>
              </div>
            ))}
          {!result && !showLetters && groups.length - lettersFound > 0 && (
            <p className="mdl-hint">
              Encore {groups.length - lettersFound} lettre{groups.length - lettersFound > 1 ? 's' : ''} à découvrir.
            </p>
          )}
        </div>
      ) : (
        (!allowNone || result) && <ul className="mdl-hunt__slots">{sorted.map(slot)}</ul>
      )}

      {hints > 0 && !result && (
        <ul className="mdl-hints">
          {hintText.slice(0, hints).map((h, i) => (
            <li key={i}>{h}</li>
          ))}
        </ul>
      )}

      {result ? (
        <div className="mdl-ex__actions mdl-ex__actions--row">
          {result.noneCorrect !== undefined && allowNone && total === 0 ? (
            <Feedback kind={result.noneCorrect ? 'success' : 'info'} title={result.noneCorrect ? 'Juste : aucun mot avec ces lettres.' : 'Aucun mot avec ces lettres.'} />
          ) : result.noneCorrect === false && total > 0 ? (
            <Feedback kind="error" title="Pas tout à fait : il y en avait.">
              {result.missed.join(', ')}
            </Feedback>
          ) : found.length === total ? (
            <Feedback kind="success" title={`Bravo, vous avez trouvé ${total === 1 ? 'le mot' : `les ${total} mots`}.`}>
              {timerSeconds > 0 || result.ms < 600000 ? `En ${Math.round(result.ms / 1000)} s.` : null}
            </Feedback>
          ) : (
            <Feedback kind="info" title={`Vous avez trouvé ${found.length} mot${found.length > 1 ? 's' : ''} sur ${total}.`}>
              {result.missed.length > 0 && 'Les mots manqués vont dans votre carnet.'}
            </Feedback>
          )}
          <Button variant="primary" size="lg" kbd="Entrée" data-autofocus onClick={() => onNext(result)}>
            {finishLabel}
          </Button>
        </div>
      ) : (
        <div className="mdl-ex__actions mdl-ex__actions--row">
          {total > 0 && hints < 3 && (
            <Button variant="secondary" onClick={() => setHints((h) => h + 1)}>
              Indice {hints > 0 ? `(${hints}/3)` : ''}
            </Button>
          )}
          {plus && !showLetters && (
            <Button variant="ghost" onClick={() => setShowLetters(true)}>
              Montrer les lettres possibles
            </Button>
          )}
          {allowNone && (
            <Button variant="secondary" kbd="0" onClick={() => finish(false, total === 0)}>
              Il n’y en a pas
            </Button>
          )}
          <Button variant="ghost" onClick={() => setConfirmReveal(true)}>
            {allowNone ? 'Voir la réponse' : 'Révéler les mots'}
          </Button>
        </div>
      )}
      <Confirm
        open={confirmReveal}
        title="Révéler les mots ?"
        confirmLabel="Révéler"
        cancelLabel="Continuer à chercher"
        onCancel={() => setConfirmReveal(false)}
        onConfirm={() => {
          setConfirmReveal(false);
          finish(true);
        }}
      >
        Les mots manquants iront dans votre carnet.
      </Confirm>
    </div>
  );
}

/**
 * Vérifie que `word` utilise exactement les lettres du tirage (« ? » = joker),
 * plus une lettre libre si `plus`. Renvoie la lettre ajoutée ('' sinon), ou null si impossible.
 */
export function fitLetters(word: string, letters: string, plus: boolean): string | null {
  const pool = [...letters];
  let extra: string | null = null;
  for (const ch of word) {
    let i = pool.indexOf(ch);
    if (i < 0) i = pool.indexOf('?');
    if (i >= 0) pool.splice(i, 1);
    else if (plus && extra === null) extra = ch;
    else return null;
  }
  if (pool.length) return null;
  if (plus && extra === null) return null;
  return extra ?? '';
}
