/** Mon carnet : liste des mots, recherche, ajout, fiche, retrait. */
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { Badge, Button, Card, EmptyState, Field, Modal, Tabs, Confirm } from '../components/ui';
import { Definition, WordFacts } from '../components/WordInfo';
import { toast } from '../components/Toast';
import { useNotebook, dueEntries, SOURCE_LABELS, MAX_REVIEW, type NoteEntry } from '../store/notebook';
import { getLexicon } from '../lib/dictionary';
import { daysBetween, today, shortDate, plural } from '../lib/dates';
import { normalizeLetters } from '../engine/letters';

type Tab = 'tous' | 'arevoir' | 'maitrises' | 'ods';
type Sort = 'due' | 'alpha' | 'recent';

function nextLabel(e: NoteEntry): string {
  if (e.mastered) return 'maîtrisé ✓';
  const d = daysBetween(today(), e.due);
  if (d <= 0) return 'aujourd’hui';
  if (d === 1) return 'demain';
  return `dans ${d} jours`;
}

export default function NotebookScreen() {
  const navigate = useNavigate();
  const entries = useNotebook((s) => s.entries);
  const add = useNotebook((s) => s.add);
  const remove = useNotebook((s) => s.remove);
  const restore = useNotebook((s) => s.restore);
  const [tab, setTab] = useState<Tab>('tous');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<Sort>('due');
  const [open, setOpen] = useState<NoteEntry | null>(null);
  const [adding, setAdding] = useState(false);
  const [newWord, setNewWord] = useState('');
  const [trapAsk, setTrapAsk] = useState<string | null>(null);

  const all = useMemo(() => Object.values(entries), [entries]);
  const due = dueEntries(entries);
  const counts = {
    tous: all.length,
    arevoir: due.length,
    maitrises: all.filter((e) => e.mastered).length,
    ods: all.filter((e) => e.ods === 'in' || e.tags.includes('ODS 9')).length,
  };
  const rows = useMemo(() => {
    const q = normalizeLetters(query, false);
    let list = all;
    if (tab === 'arevoir') list = due;
    else if (tab === 'maitrises') list = list.filter((e) => e.mastered);
    else if (tab === 'ods') list = list.filter((e) => e.ods === 'in' || e.tags.includes('ODS 9'));
    if (q) list = list.filter((e) => e.word.includes(q));
    const sorted = [...list];
    if (sort === 'alpha') sorted.sort((a, b) => a.word.localeCompare(b.word));
    else if (sort === 'recent') sorted.sort((a, b) => b.addedAt.localeCompare(a.addedAt));
    else sorted.sort((a, b) => Number(a.mastered) - Number(b.mastered) || a.due.localeCompare(b.due));
    return sorted;
  }, [all, due, tab, query, sort]);

  const doAdd = () => {
    const w = normalizeLetters(newWord, false);
    if (w.length < 2) return;
    if (!getLexicon().has(w)) {
      setTrapAsk(w);
      return;
    }
    const ok = add(w, 'manuel', { ods: getLexicon().entrants.has(w) ? 'in' : undefined });
    toast(ok ? `${w} est dans votre carnet.` : `${w} était déjà dans votre carnet.`);
    setNewWord('');
  };

  const removeEntry = (e: NoteEntry) => {
    const old = remove(e.word);
    setOpen(null);
    toast(`${e.word} a été retiré du carnet.`, old ? () => restore(old) : undefined);
  };

  return (
    <div className="mdl-page">
      <div className="mdl-page__head">
        <h1>Mon carnet</h1>
        <p className="mdl-lead">Les mots que vous avez manqués reviennent ici, au bon moment.</p>
      </div>

      {all.length === 0 ? (
        <EmptyState
          title="Votre carnet est vide pour l’instant."
          action={
            <Button variant="primary" size="lg" onClick={() => navigate('/puzzle-du-jour')}>
              Faire le puzzle du jour
            </Button>
          }
        >
          Les mots que vous manquez dans les exercices viendront s’y ranger tout seuls.
        </EmptyState>
      ) : (
        <>
          <Card className="mdl-notebook__due">
            {due.length > 0 ? (
              <>
                <div>
                  <div className="mdl-card__eyebrow">À revoir aujourd’hui</div>
                  <p className="mdl-homecard__big">
                    {plural(due.length, 'mot')} · environ {Math.max(1, Math.round(Math.min(due.length, MAX_REVIEW) / 3))} minute
                    {Math.round(Math.min(due.length, MAX_REVIEW) / 3) > 1 ? 's' : ''}
                  </p>
                  {due.length > MAX_REVIEW && <p className="mdl-hint">{due.length - MAX_REVIEW} autres mots attendront demain.</p>}
                </div>
                <Button variant="primary" size="lg" onClick={() => navigate('/carnet/revision')}>
                  Réviser maintenant
                </Button>
              </>
            ) : (
              <p className="mdl-lead">Rien à revoir aujourd’hui. Bravo !</p>
            )}
          </Card>

          <Tabs<Tab>
            value={tab}
            onChange={setTab}
            tabs={[
              { value: 'tous', label: `Tous (${counts.tous})` },
              { value: 'arevoir', label: `À revoir (${counts.arevoir})` },
              { value: 'maitrises', label: `Maîtrisés (${counts.maitrises})` },
              { value: 'ods', label: `ODS 9 (${counts.ods})` },
            ]}
          />
          <div className="mdl-toolbar">
            <Field label="Rechercher un mot">
              <input className="mdl-input" value={query} onChange={(e) => setQuery(e.target.value)} spellCheck={false} />
            </Field>
            <Field label="Trier">
              <select className="mdl-input" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
                <option value="due">Prochaine révision</option>
                <option value="alpha">Ordre alphabétique</option>
                <option value="recent">Ajout le plus récent</option>
              </select>
            </Field>
            <div className="mdl-toolbar__end">
              <Button variant="secondary" onClick={() => setAdding(true)}>
                Ajouter un mot
              </Button>
            </div>
          </div>

          {rows.length === 0 ? (
            <p className="mdl-hint">Aucun mot ne correspond.</p>
          ) : (
            <table className="mdl-table mdl-table--hover">
              <thead>
                <tr>
                  <th>Mot</th>
                  <th>Origine</th>
                  <th>Prochaine fois</th>
                  <th>Étiquettes</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.map((e) => (
                  <tr key={e.word}>
                    <td className="mdl-mono mdl-table__word">{e.word}</td>
                    <td>
                      {SOURCE_LABELS[e.source]} <span className="mdl-hint">· {shortDate(e.addedAt)}</span>
                    </td>
                    <td>{nextLabel(e)}</td>
                    <td className="mdl-table__tags">
                      {e.trap && <Badge variant="error">piège</Badge>}
                      {(e.ods === 'in' || e.tags.includes('ODS 9')) && <Badge variant="ods-in">Entré ODS 9</Badge>}
                      {e.ods === 'out' && <Badge variant="ods-out">Sorti de l’ODS</Badge>}
                      {e.tags
                        .filter((t) => t !== 'piège' && t !== 'ODS 9')
                        .map((t) => (
                          <Badge key={t}>{t}</Badge>
                        ))}
                    </td>
                    <td>
                      <Button variant="ghost" onClick={() => setOpen(e)}>
                        Voir
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}

      {all.length === 0 && (
        <p>
          <Button variant="ghost" onClick={() => setAdding(true)}>
            Ajouter un mot
          </Button>
        </p>
      )}

      <Modal
        open={!!open}
        title={open?.word ?? ''}
        onClose={() => setOpen(null)}
        actions={
          <>
            <Button variant="danger" onClick={() => open && removeEntry(open)}>
              Retirer du carnet
            </Button>
            <Button variant="primary" data-autofocus onClick={() => setOpen(null)}>
              Fermer
            </Button>
          </>
        }
      >
        {open && (
          <div className="mdl-wordcard">
            {open.trap ? (
              <p>
                <Badge variant="error">piège</Badge> Ce mot n’est <strong>pas</strong> dans l’ODS.
              </p>
            ) : (
              <>
                <Definition word={open.word} />
                <WordFacts word={open.word} />
              </>
            )}
            <p className="mdl-hint">
              Ajouté le {shortDate(open.addedAt)} ({SOURCE_LABELS[open.source]}) ; revu {plural(open.history.length, 'fois', 'fois')}
              {open.history.length > 0 && ` (${open.history.filter((h) => h.ok).length} réussite${open.history.filter((h) => h.ok).length > 1 ? 's' : ''})`}. Prochaine
              révision : {nextLabel(open)}.
            </p>
          </div>
        )}
      </Modal>

      <Modal
        open={adding}
        title="Ajouter un mot au carnet"
        onClose={() => setAdding(false)}
        actions={
          <>
            <Button variant="ghost" onClick={() => setAdding(false)}>
              Fermer
            </Button>
            <Button variant="primary" onClick={doAdd} disabled={normalizeLetters(newWord, false).length < 2}>
              Ajouter
            </Button>
          </>
        }
      >
        <Field label="Mot">
          <input
            className="mdl-wordinput"
            data-autofocus
            value={newWord}
            spellCheck={false}
            onChange={(e) => setNewWord(normalizeLetters(e.target.value, false))}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                doAdd();
              }
            }}
          />
        </Field>
      </Modal>

      <Confirm
        open={!!trapAsk}
        title="Ce mot n’est pas dans l’ODS."
        confirmLabel="Ajouter comme piège"
        cancelLabel="Annuler"
        onCancel={() => setTrapAsk(null)}
        onConfirm={() => {
          if (trapAsk) {
            add(trapAsk, 'manuel', { trap: true, tags: ['piège'] });
            toast(`${trapAsk} est dans votre carnet, comme piège.`);
          }
          setTrapAsk(null);
          setNewWord('');
        }}
      >
        L’ajouter quand même comme piège ? Vous apprendrez à le refuser.
      </Confirm>
    </div>
  );
}
