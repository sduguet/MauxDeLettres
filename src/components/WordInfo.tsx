/** Fiche mot : définition (Wiktionnaire), rallonges, benjamins, anagrammes, ajout au carnet. */
import { useEffect, useMemo, useState } from 'react';
import { fetchDefinition, wiktionaryUrl, type Definition } from '../lib/wiktionary';
import { getLexicon } from '../lib/dictionary';
import { anagrams, hooks } from '../engine/anagram';
import { Skeleton } from './ui';
import { useNotebook, type NoteContext, type NoteSource } from '../store/notebook';
import { toast } from './Toast';

export function Definition({ word, collapsed }: { word: string; collapsed?: boolean }) {
  const [open, setOpen] = useState(!collapsed);
  const [state, setState] = useState<{ word: string; def: Definition | null; status: 'loading' | 'ok' | 'error' }>({ word, def: null, status: 'loading' });
  useEffect(() => {
    if (!open) return;
    const ctrl = new AbortController();
    setState({ word, def: null, status: 'loading' });
    fetchDefinition(word, ctrl.signal)
      .then((def) => setState({ word, def, status: 'ok' }))
      .catch((e) => {
        if (!ctrl.signal.aborted) setState({ word, def: null, status: e?.name === 'AbortError' ? 'loading' : 'error' });
      });
    return () => ctrl.abort();
  }, [word, open]);
  if (!open)
    return (
      <button type="button" className="mdl-btn mdl-btn--ghost" onClick={() => setOpen(true)}>
        Voir la définition ▾
      </button>
    );
  const search = `https://fr.wiktionary.org/w/index.php?search=${encodeURIComponent(word.toLowerCase())}`;
  if (state.status === 'loading' || state.word !== word)
    return (
      <div className="mdl-def">
        <Skeleton lines={2} />
        <span className="mdl-hint">Recherche de la définition…</span>
      </div>
    );
  if (!state.def)
    return (
      <div className="mdl-def">
        <p className="mdl-def__none">
          {state.status === 'error' && !navigator.onLine ? 'Définition indisponible hors connexion.' : 'Définition indisponible pour le moment.'}{' '}
          <a href={search} target="_blank" rel="noreferrer">
            Chercher sur le Wiktionnaire
          </a>
        </p>
      </div>
    );
  return (
    <div className="mdl-def">
      {state.def.lines.map((l, i) => (
        <p key={i} className="mdl-def__line">
          {state.def!.lines.length > 1 && <span className="mdl-def__n">{i + 1}. </span>}
          {l}
        </p>
      ))}
      <p className="mdl-def__src">
        — Wiktionnaire ({state.def.title}) ·{' '}
        <a href={wiktionaryUrl(state.def.title)} target="_blank" rel="noreferrer">
          Lire la suite
        </a>
      </p>
    </div>
  );
}

export function WordFacts({ word }: { word: string }) {
  const W = word.toUpperCase();
  const facts = useMemo(() => {
    const lex = getLexicon();
    const h = hooks(lex.dawg, W);
    const ana = W.length <= 12 ? anagrams(lex.dawg, W, { exact: true }).filter((w) => w !== W) : [];
    return { h, ana, ods: lex.entrants.has(W) };
  }, [W]);
  return (
    <dl className="mdl-facts">
      <div>
        <dt>Rallonges</dt>
        <dd>
          Devant : {facts.h.front.length ? facts.h.front.join(' ') : '—'} · Derrière : {facts.h.back.length ? facts.h.back.join(' ') : '—'}
        </dd>
      </div>
      {facts.h.benjamins.length > 0 && (
        <div>
          <dt>Benjamins</dt>
          <dd className="mdl-mono">{facts.h.benjamins.map((b) => b + W).join(', ')}</dd>
        </div>
      )}
      <div>
        <dt>Anagrammes</dt>
        <dd className="mdl-mono">{facts.ana.length ? facts.ana.join(', ') : 'aucune'}</dd>
      </div>
      {facts.ods && (
        <div>
          <dt>ODS</dt>
          <dd>Entré dans l’ODS 9</dd>
        </div>
      )}
    </dl>
  );
}

/** Mots déjà ajoutés automatiquement : si elle les retire, on ne les remet pas en rouvrant le corrigé. */
const autoAdded = new Set<string>();

export function ReviewToggle({ word, source, context, defaultChecked }: { word: string; source: NoteSource; context?: NoteContext; defaultChecked?: boolean }) {
  const W = word.toUpperCase();
  const entry = useNotebook((s) => s.entries[W]);
  const add = useNotebook((s) => s.add);
  const remove = useNotebook((s) => s.remove);
  const restore = useNotebook((s) => s.restore);
  const inNotebook = !!entry && !entry.mastered;
  useEffect(() => {
    if (defaultChecked && !autoAdded.has(W) && !useNotebook.getState().entries[W]) {
      autoAdded.add(W);
      add(W, source, { context, ods: getLexicon().entrants.has(W) ? 'in' : undefined });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [W, defaultChecked]);
  return (
    <label className="mdl-check">
      <input
        type="checkbox"
        checked={inNotebook}
        onChange={(e) => {
          if (e.target.checked) {
            add(W, source, { context, ods: getLexicon().entrants.has(W) ? 'in' : undefined });
            toast(`${W} est dans votre carnet.`, () => remove(W));
          } else {
            const old = remove(W);
            toast(`${W} a été retiré du carnet.`, old ? () => restore(old) : undefined);
          }
        }}
      />
      <span>Ajouter {W} à mon carnet (à réviser)</span>
    </label>
  );
}
