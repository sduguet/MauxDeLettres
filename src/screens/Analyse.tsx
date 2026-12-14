/** Analyse d'après-partie : un tirage qui a bloqué en club → scrabbles et sept-plus-un à chercher. */
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { AnagramHunt, type HuntResult } from '../components/WordGames';
import { Button, Card, Feedback, Tabs } from '../components/ui';
import { toast } from '../components/Toast';
import { getLexicon } from '../lib/dictionary';
import { anagrams, plusOne } from '../engine/anagram';
import { normalizeLetters, sortRack } from '../engine/letters';
import { useProgress } from '../store/progress';
import { useNotebook } from '../store/notebook';
import { plural } from '../lib/dates';

type Tab = 'scrabbles' | 'plus';

function analyse(rack: string) {
  const lex = getLexicon();
  const scrabbles = anagrams(lex.dawg, rack, { exact: true }).map((w) => ({ word: w.toUpperCase() }));
  const plus = rack.length === 7 ? plusOne(lex.dawg, rack).map((p) => ({ word: p.word.toUpperCase(), letter: p.letter })) : [];
  return { scrabbles, plus };
}

export default function Analyse() {
  const navigate = useNavigate();
  const history = useProgress((s) => s.analyseHistory);
  const [input, setInput] = useState('');
  const [rack, setRack] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('scrabbles');
  const [addMissed, setAddMissed] = useState(true);
  const [done, setDone] = useState<Partial<Record<Tab, HuntResult>>>({});
  const [found, setFound] = useState<Partial<Record<Tab, number>>>({});
  const result = useMemo(() => (rack ? analyse(rack) : null), [rack]);

  const submit = (value = input) => {
    const r = normalizeLetters(value.replace(/ /g, '?'));
    if (r.length < 7 || r.length > 8 || (r.match(/\?/g) ?? []).length > 2) {
      setError('Saisissez 7 lettres (ou 8), avec ? pour un joker.');
      return;
    }
    setError(null);
    const sorted = sortRack(r);
    setRack(sorted);
    setInput(sorted);
    setDone({});
    setFound({});
    setTab('scrabbles');
    useProgress.getState().pushAnalyse(sorted);
  };

  const onFinish = (t: Tab) => (r: HuntResult) => {
    setDone((d) => ({ ...d, [t]: r }));
    setFound((f) => ({ ...f, [t]: r.found.length }));
    useProgress.getState().logExercise({ kind: 'analyse', correct: r.found.length, total: r.total });
    if (addMissed && r.missed.length) {
      const nb = useNotebook.getState();
      let n = 0;
      for (const w of r.missed.slice(0, 8)) if (nb.add(w, 'analyse', { context: { letters: rack ?? '' } })) n++;
      if (n) toast(`${plural(n, 'mot ajouté', 'mots ajoutés')} à votre carnet.`);
    }
  };

  return (
    <div className="mdl-page mdl-analyse">
      <div className="mdl-page__head">
        <Button variant="ghost" onClick={() => navigate('/exercices')}>
          ← Exercices
        </Button>
        <h1>Analyse d’après-partie</h1>
        <p className="mdl-lead">Un tirage vous a bloquée en club ? Saisissez-le, nous cherchons ensemble.</p>
      </div>
      <Card>
        <form
          className="mdl-analyse__form"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <label className="mdl-field">
            <span className="mdl-field__label">Tirage (7 lettres, ? ou espace pour un joker)</span>
            <input
              className="mdl-wordinput"
              value={input}
              maxLength={8}
              autoFocus
              spellCheck={false}
              autoComplete="off"
              onChange={(e) => setInput(normalizeLetters(e.target.value.replace(/ /g, '?')))}
            />
          </label>
          <Button variant="primary" size="lg" type="submit">
            Analyser
          </Button>
        </form>
        {error && <p className="mdl-status mdl-status--info">{error}</p>}
      </Card>

      {result && rack && (
        <section className="mdl-section">
          <Feedback kind="info" title={summary(result.scrabbles.length, result.plus.length, rack.length)}>
            {result.scrabbles.length + result.plus.length > 0 ? 'Cherchez-les d’abord, puis révélez.' : null}
          </Feedback>
          <label className="mdl-check">
            <input type="checkbox" checked={addMissed} onChange={(e) => setAddMissed(e.target.checked)} />
            <span>Ajouter les mots non trouvés à mon carnet</span>
          </label>
          {(result.scrabbles.length > 0 || result.plus.length > 0) && (
            <>
              <Tabs<Tab>
                value={tab}
                onChange={setTab}
                tabs={[
                  { value: 'scrabbles', label: `Scrabbles (${found.scrabbles ?? 0} sur ${result.scrabbles.length})` },
                  ...(rack.length === 7 ? [{ value: 'plus' as Tab, label: `Sept-plus-un (${found.plus ?? 0} sur ${result.plus.length})` }] : []),
                ]}
              />
              <div className="mdl-analyse__hunt">
                {tab === 'scrabbles' ? (
                  result.scrabbles.length ? (
                    <AnagramHunt key={`s-${rack}`} letters={rack} solutions={result.scrabbles} onFinish={onFinish('scrabbles')} onNext={() => setTab('plus')} finishLabel={rack.length === 7 && !done.plus ? 'Passer aux sept-plus-un' : 'Terminé'} />
                  ) : (
                    <p className="mdl-hint">Aucun scrabble avec ce tirage.</p>
                  )
                ) : result.plus.length ? (
                  <AnagramHunt key={`p-${rack}`} letters={rack} solutions={result.plus} plus onFinish={onFinish('plus')} onNext={() => setTab('scrabbles')} finishLabel="Revenir aux scrabbles" />
                ) : (
                  <p className="mdl-hint">Aucun sept-plus-un avec ce tirage.</p>
                )}
              </div>
            </>
          )}
          <Button
            variant="secondary"
            onClick={() => {
              setRack(null);
              setInput('');
            }}
          >
            Analyser un autre tirage
          </Button>
        </section>
      )}

      {history.length > 0 && (
        <section className="mdl-section">
          <h2>Vos derniers tirages analysés</h2>
          <div className="mdl-chips">
            {history.map((h) => (
              <Button key={h} variant="secondary" className="mdl-mono" onClick={() => submit(h)}>
                {h}
              </Button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function summary(s: number, p: number, len: number): string {
  if (len === 8) return s ? `Ce tirage de 8 lettres contient ${plural(s, 'mot')}.` : 'Aucun mot de 8 lettres avec ce tirage.';
  if (s === 0 && p === 0) return 'Aucun scrabble ni sept-plus-un avec ce tirage : vous n’avez rien raté !';
  if (s === 0) return `Aucun scrabble avec ce tirage, et ${plural(p, 'sept-plus-un', 'sept-plus-un')}. Vous n’avez donc rien raté au premier coup !`;
  return `Ce tirage contient ${plural(s, 'scrabble')} et ${plural(p, 'sept-plus-un', 'sept-plus-un')}.`;
}
