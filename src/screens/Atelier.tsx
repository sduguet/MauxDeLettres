/** Atelier : contenu sur mesure (puzzles, tirages, listes de mots), import / export. */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { Board } from '../components/Board';
import { MoveNotation, moveOverlay } from '../components/Correction';
import { Badge, Button, Card, EmptyState, Field, Modal, Segmented, Tabs, Confirm } from '../components/ui';
import { toast } from '../components/Toast';
import { useContent, newId, isContentFile, type CustomPuzzle, type CustomList, type CustomRack, type ContentFile } from '../store/content';
import { useDaily } from '../store/daily';
import { getLexicon, engine } from '../lib/dictionary';
import { downloadFile, pickFile } from '../lib/backup';
import { shortDate, today, dayName } from '../lib/dates';
import { EMPTY_BOARD, SIZE, coordLabel, setCell, type Move } from '../engine/board';
import { normalizeLetters } from '../engine/letters';
import { LEVEL_LABELS, type Level } from '../engine/puzzles';
import { randomSeed } from '../engine/rng';
import { PARCOURS } from '../lib/paliers';

type Tab = 'puzzles' | 'tirages' | 'listes' | 'ods';

/** Mots formés sur la grille (suites de 2 lettres ou plus), avec leur validité. */
export function boardWords(board: string): { word: string; coord: string; valid: boolean }[] {
  const lex = getLexicon();
  const out: { word: string; coord: string; valid: boolean }[] = [];
  for (const dir of ['H', 'V'] as const) {
    for (let a = 0; a < SIZE; a++) {
      let b = 0;
      while (b < SIZE) {
        const idx = (k: number) => (dir === 'H' ? a * SIZE + k : k * SIZE + a);
        if (board[idx(b)] === '.') {
          b++;
          continue;
        }
        let e = b;
        while (e < SIZE && board[idx(e)] !== '.') e++;
        if (e - b >= 2) {
          const word = Array.from({ length: e - b }, (_, k) => board[idx(b + k)]).join('').toUpperCase();
          out.push({ word, coord: dir === 'H' ? coordLabel(a, b, 'H') : coordLabel(b, a, 'V'), valid: lex.has(word) });
        }
        b = e;
      }
    }
  }
  return out;
}

function PuzzleEditor({ initial, onClose }: { initial: CustomPuzzle; onClose: () => void }) {
  const navigate = useNavigate();
  const upsert = useContent((s) => s.upsertPuzzle);
  const [p, setP] = useState<CustomPuzzle>(initial);
  const [cursor, setCursor] = useState<{ index: number; dir: 'H' | 'V' }>({ index: 112, dir: 'H' });
  const [moves, setMoves] = useState<Move[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [shown, setShown] = useState<Move | null>(null);
  const words = useMemo(() => boardWords(p.board), [p.board]);
  const invalid = words.filter((w) => !w.valid);

  const step = useCallback(
    (i: number, dir: 'H' | 'V', delta: number) => {
      const r = Math.floor(i / SIZE);
      const c = i % SIZE;
      if (dir === 'H') return r * SIZE + Math.max(0, Math.min(SIZE - 1, c + delta));
      return Math.max(0, Math.min(SIZE - 1, r + delta)) * SIZE + c;
    },
    [],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest('input, textarea, select, [role="dialog"]') || e.ctrlKey || e.altKey || e.metaKey) return;
      const { index, dir } = cursor;
      if (/^[a-zA-Z]$/.test(e.key)) {
        e.preventDefault();
        const l = e.shiftKey ? e.key.toLowerCase() : e.key.toUpperCase();
        setP((x) => ({ ...x, board: setCell(x.board, index, l) }));
        setMoves(null);
        setCursor({ index: step(index, dir, 1), dir });
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        const prev = step(index, dir, -1);
        setP((x) => ({ ...x, board: setCell(x.board, x.board[index] === '.' ? prev : index, '.') }));
        setMoves(null);
        if (p.board[index] === '.') setCursor({ index: prev, dir });
      } else if (e.key === 'Delete') {
        e.preventDefault();
        setP((x) => ({ ...x, board: setCell(x.board, index, '.') }));
        setMoves(null);
      } else if (e.key === ' ') {
        e.preventDefault();
        setCursor({ index, dir: dir === 'H' ? 'V' : 'H' });
      } else if (e.key.startsWith('Arrow')) {
        e.preventDefault();
        const map: Record<string, ['H' | 'V', number]> = { ArrowLeft: ['H', -1], ArrowRight: ['H', 1], ArrowUp: ['V', -1], ArrowDown: ['V', 1] };
        const [d, k] = map[e.key];
        setCursor({ index: step(index, d, k), dir });
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [cursor, step, p.board]);

  const compute = async () => {
    const rack = normalizeLetters(p.rack);
    if (rack.length < 1 || rack.length > 7) {
      toast('Le tirage doit compter de 1 à 7 lettres (? = joker).');
      return;
    }
    setBusy(true);
    try {
      const res = await engine('analysePosition', p.board, rack);
      setMoves(res.moves.slice(0, 10));
    } finally {
      setBusy(false);
    }
  };

  const fromGenerated = async () => {
    setBusy(true);
    try {
      const gen = await engine('puzzle', `atelier:${randomSeed()}`, p.level);
      setP((x) => ({ ...x, board: gen.board, rack: gen.rack }));
      setMoves(gen.moves.slice(0, 10));
    } finally {
      setBusy(false);
    }
  };

  const overlay = shown ? moveOverlay(p.board, shown) : null;
  const canSave = !!p.title.trim() && normalizeLetters(p.rack).length >= 1 && invalid.length === 0;

  return (
    <div className="mdl-ex mdl-ex--board mdl-atelier__editor">
      <div className="mdl-ex__boardzone">
        <Board
          board={p.board}
          cursor={cursor}
          ghost={overlay?.ghost}
          highlight={overlay?.outline}
          interactive
          onCellClick={(i) => setCursor((c) => ({ index: i, dir: c.index === i ? (c.dir === 'H' ? 'V' : 'H') : c.dir }))}
          label="Plateau en édition"
        />
      </div>
      <aside className="mdl-ex__panel">
        <div className="mdl-ex__top">
          <Button variant="ghost" onClick={onClose}>
            ← Atelier
          </Button>
        </div>
        <div className="mdl-ex__panelbody">
          <p className="mdl-hint">Cliquez une case puis tapez : lettre posée sans contrainte · Maj + lettre = joker · Retour arrière ou Suppr efface · Espace change le sens.</p>
          <Field label="Titre">
            <input className="mdl-input" value={p.title} onChange={(e) => setP({ ...p, title: e.target.value })} />
          </Field>
          <Field group label="Niveau">
            <Segmented<Level> value={p.level} onChange={(v) => setP({ ...p, level: v })} options={(['initie', 'club', 'serie'] as Level[]).map((l) => ({ value: l, label: LEVEL_LABELS[l] }))} />
          </Field>
          <Field label="Programmer comme puzzle du jour le (facultatif)" hint="Un dimanche : le texte ci-dessous s’affiche en introduction du grand puzzle.">
            <input className="mdl-input" type="date" value={p.date ?? ''} onChange={(e) => setP({ ...p, date: e.target.value || undefined })} />
          </Field>
          <Field label="Tirage (? = joker)">
            <input className="mdl-wordinput" value={p.rack} maxLength={7} onChange={(e) => setP({ ...p, rack: normalizeLetters(e.target.value) })} />
          </Field>
          <Field label="Commentaire (facultatif)">
            <textarea className="mdl-input" maxLength={600} rows={3} value={p.comment ?? ''} onChange={(e) => setP({ ...p, comment: e.target.value || undefined })} />
          </Field>
          <div className="mdl-row">
            <Button variant="secondary" onClick={compute} loading={busy}>
              Calculer le top
            </Button>
            <Button variant="ghost" onClick={fromGenerated} disabled={busy}>
              Partir d’une position générée
            </Button>
            <Button variant="ghost" onClick={() => setP({ ...p, board: EMPTY_BOARD })}>
              Vider la grille
            </Button>
          </div>
          {invalid.length > 0 && (
            <p className="mdl-status mdl-status--error">
              Mots invalides sur la grille :{' '}
              {invalid.map((w) => (
                <Badge key={w.coord + w.word} variant="error">
                  {w.coord} {w.word}
                </Badge>
              ))}
            </p>
          )}
          {moves && (
            <ol className="mdl-movelist" onMouseLeave={() => setShown(null)}>
              {moves.length === 0 && <li className="mdl-hint">Aucun coup possible.</li>}
              {moves.map((m, i) => (
                <li key={i}>
                  <button type="button" className="mdl-movelist__row" onMouseEnter={() => setShown(m)}>
                    <span className="mdl-movelist__rank">{i + 1}</span>
                    <MoveNotation move={m} />
                    <span className="mdl-movelist__score">{m.score}</span>
                  </button>
                </li>
              ))}
            </ol>
          )}
        </div>
        <div className="mdl-ex__actions">
          <Button
            variant="primary"
            size="lg"
            disabled={!canSave}
            onClick={() => {
              upsert({ ...p, rack: normalizeLetters(p.rack), title: p.title.trim() });
              toast('Puzzle enregistré.');
              onClose();
            }}
          >
            Enregistrer
          </Button>
          <Button
            variant="secondary"
            disabled={!canSave}
            onClick={() => {
              upsert({ ...p, rack: normalizeLetters(p.rack), title: p.title.trim() });
              navigate(`/exercices/perso/${p.id}`);
            }}
          >
            Enregistrer et prévisualiser
          </Button>
        </div>
      </aside>
    </div>
  );
}

function ListEditor({ initial, onClose }: { initial: CustomList; onClose: () => void }) {
  const upsert = useContent((s) => s.upsertList);
  const [name, setName] = useState(initial.name);
  const [text, setText] = useState(initial.words.join('\n'));
  const words = useMemo(
    () => [...new Set(text.split(/[\s,;]+/).map((w) => normalizeLetters(w, false)).filter((w) => w.length >= 2))],
    [text],
  );
  const lex = getLexicon();
  const unknown = words.filter((w) => !lex.has(w));
  return (
    <Modal
      open
      size="lg"
      title={initial.name ? `Liste : ${initial.name}` : 'Nouvelle liste de mots'}
      onClose={onClose}
      actions={
        <>
          <Button variant="ghost" onClick={onClose}>
            Annuler
          </Button>
          <Button
            variant="primary"
            disabled={!name.trim() || words.length === 0}
            onClick={() => {
              upsert({ id: initial.id, name: name.trim(), words: words.filter((w) => lex.has(w)) });
              toast('Liste enregistrée : elle apparaît dans le parcours « Packs thématiques ».');
              onClose();
            }}
          >
            Enregistrer
          </Button>
        </>
      }
    >
      <Field label="Nom du pack">
        <input className="mdl-input" value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
      <Field label="Mots (un par ligne)" hint={`${PARCOURS.find((x) => x.id === 'themes')?.label} · ${words.length} mots`}>
        <textarea className="mdl-input mdl-mono" rows={10} value={text} onChange={(e) => setText(e.target.value)} />
      </Field>
      {unknown.length > 0 && (
        <p className="mdl-status mdl-status--error">
          {unknown.length} mot{unknown.length > 1 ? 's' : ''} inconnu{unknown.length > 1 ? 's' : ''} de l’ODS (ignoré{unknown.length > 1 ? 's' : ''}) : {unknown.slice(0, 20).join(', ')}
          {unknown.length > 20 ? '…' : ''}
        </p>
      )}
    </Modal>
  );
}

export default function Atelier() {
  const navigate = useNavigate();
  const c = useContent();
  const odsWeekStart = useDaily((s) => s.odsWeekStart);
  const [tab, setTab] = useState<Tab>('puzzles');
  const [editing, setEditing] = useState<CustomPuzzle | null>(null);
  const [editList, setEditList] = useState<CustomList | null>(null);
  const [rackInput, setRackInput] = useState('');
  const [rackNote, setRackNote] = useState('');
  const [pendingImport, setPendingImport] = useState<ContentFile | null>(null);
  const [toDelete, setToDelete] = useState<{ kind: 'puzzle' | 'list' | 'rack'; id: string; label: string } | null>(null);
  const [tops, setTops] = useState<Record<string, Move | null>>({});

  useEffect(() => {
    let alive = true;
    for (const p of c.puzzles) {
      if (tops[p.id] !== undefined) continue;
      engine('analysePosition', p.board, p.rack).then((r) => alive && setTops((t) => ({ ...t, [p.id]: r.moves[0] ?? null })));
    }
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c.puzzles]);

  if (editing) return <PuzzleEditor initial={editing} onClose={() => setEditing(null)} />;

  const exportContent = () => {
    const f: ContentFile = { format: 'maux-de-lettres-contenu', version: 1, puzzles: c.puzzles, racks: c.racks, lists: c.lists };
    downloadFile(`maux-de-lettres-contenu-${today()}.json`, JSON.stringify(f, null, 1));
  };
  const importFile = async () => {
    const text = await pickFile();
    if (!text) return;
    try {
      const parsed = JSON.parse(text);
      if (!isContentFile(parsed)) throw new Error();
      setPendingImport(parsed);
    } catch {
      toast('Ce fichier n’est pas un fichier Maux de lettres valide.');
    }
  };
  const existing = pendingImport
    ? pendingImport.puzzles.filter((p) => c.puzzles.some((x) => x.id === p.id)).length +
      pendingImport.racks.filter((p) => c.racks.some((x) => x.id === p.id)).length +
      pendingImport.lists.filter((p) => c.lists.some((x) => x.id === p.id)).length
    : 0;

  const addRack = () => {
    const letters = normalizeLetters(rackInput);
    if (letters.length < 7 || letters.length > 8) {
      toast('Un tirage compte 7 ou 8 lettres (? = joker).');
      return;
    }
    const r: CustomRack = { id: newId(), letters, note: rackNote.trim() || undefined };
    c.upsertRack(r);
    setRackInput('');
    setRackNote('');
  };

  return (
    <div className="mdl-page mdl-atelier">
      <div className="mdl-page__head mdl-page__head--row">
        <div>
          <h1>Atelier</h1>
          <p className="mdl-lead">Du contenu préparé sur mesure. Il est enregistré dans ce navigateur ; exportez-le pour le transférer.</p>
        </div>
        <div className="mdl-row">
          <Button variant="secondary" onClick={importFile}>
            Importer un fichier
          </Button>
          <Button variant="secondary" onClick={exportContent}>
            Exporter
          </Button>
        </div>
      </div>
      <Tabs<Tab>
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'puzzles', label: `Puzzles (${c.puzzles.length})` },
          { value: 'tirages', label: `Tirages (${c.racks.length})` },
          { value: 'listes', label: `Listes de mots (${c.lists.length})` },
          { value: 'ods', label: 'Semaine ODS' },
        ]}
      />

      {tab === 'puzzles' && (
        <section className="mdl-section">
          <div className="mdl-row">
            <Button variant="primary" onClick={() => setEditing({ id: newId(), title: '', board: EMPTY_BOARD, rack: '', level: 'club' })}>
              Nouveau puzzle
            </Button>
          </div>
          {c.puzzles.length === 0 ? (
            <EmptyState title="Aucun puzzle pour l’instant.">Un puzzle programmé à une date remplace le puzzle du jour généré, à tous les niveaux.</EmptyState>
          ) : (
            <table className="mdl-table">
              <thead>
                <tr>
                  <th>Titre</th>
                  <th>Niveau</th>
                  <th>Programmé le</th>
                  <th>Top</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {c.puzzles.map((p) => (
                  <tr key={p.id}>
                    <td>{p.title}</td>
                    <td>{LEVEL_LABELS[p.level]}</td>
                    <td>{p.date ? `${dayName(p.date)} ${shortDate(p.date)}` : '—'}</td>
                    <td>{tops[p.id] ? <><MoveNotation move={tops[p.id]!} /> {tops[p.id]!.score}</> : tops[p.id] === null ? 'aucun coup' : '…'}</td>
                    <td className="mdl-row">
                      <Button variant="ghost" onClick={() => setEditing(p)}>
                        Modifier
                      </Button>
                      <Button variant="ghost" onClick={() => navigate(`/exercices/perso/${p.id}`)}>
                        Jouer
                      </Button>
                      <Button variant="ghost" onClick={() => setToDelete({ kind: 'puzzle', id: p.id, label: p.title })}>
                        Supprimer
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      )}

      {tab === 'tirages' && (
        <section className="mdl-section">
          <p className="mdl-hint">Ces tirages apparaissent dans les Tirages fréquents, type « Préparés pour vous ».</p>
          <Card>
            <div className="mdl-row">
              <Field label="Tirage (7 ou 8 lettres, ? = joker)">
                <input className="mdl-wordinput" maxLength={8} value={rackInput} onChange={(e) => setRackInput(normalizeLetters(e.target.value))} onKeyDown={(e) => e.key === 'Enter' && addRack()} />
              </Field>
              <Field label="Note (facultatif)">
                <input className="mdl-input" value={rackNote} onChange={(e) => setRackNote(e.target.value)} />
              </Field>
              <Button variant="primary" onClick={addRack}>
                Ajouter
              </Button>
            </div>
          </Card>
          {c.racks.length > 0 && (
            <table className="mdl-table">
              <tbody>
                {c.racks.map((r) => (
                  <tr key={r.id}>
                    <td className="mdl-mono">{r.letters}</td>
                    <td>{r.note ?? ''}</td>
                    <td>
                      <Button variant="ghost" onClick={() => setToDelete({ kind: 'rack', id: r.id, label: r.letters })}>
                        Supprimer
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      )}

      {tab === 'listes' && (
        <section className="mdl-section">
          <div className="mdl-row">
            <Button variant="primary" onClick={() => setEditList({ id: newId(), name: '', words: [] })}>
              Nouvelle liste
            </Button>
          </div>
          {c.lists.length === 0 ? (
            <EmptyState title="Aucune liste pour l’instant.">Chaque liste devient un palier du parcours « Packs thématiques ».</EmptyState>
          ) : (
            <table className="mdl-table">
              <tbody>
                {c.lists.map((l) => (
                  <tr key={l.id}>
                    <td>{l.name}</td>
                    <td>{l.words.length} mots</td>
                    <td className="mdl-row">
                      <Button variant="ghost" onClick={() => setEditList(l)}>
                        Modifier
                      </Button>
                      <Button variant="ghost" onClick={() => setToDelete({ kind: 'list', id: l.id, label: l.name })}>
                        Supprimer
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      )}

      {tab === 'ods' && (
        <section className="mdl-section">
          <Card>
            <p>
              La Semaine ODS met en avant, pendant 7 jours sur l’accueil, les mots entrés ({getLexicon().entrants.size.toLocaleString('fr-FR')}) et sortis ({getLexicon().sortants.length}) avec l’ODS 9. Les listes viennent du
              dictionnaire ; elles ne se modifient pas ici.
            </p>
            <p className="mdl-hint">{odsWeekStart ? `Dernière semaine lancée le ${shortDate(odsWeekStart)}.` : 'Aucune semaine lancée pour l’instant.'}</p>
            <div className="mdl-card__footer">
              <Button
                variant="primary"
                onClick={() => {
                  useDaily.getState().startOdsWeek();
                  toast('Semaine ODS lancée pour 7 jours.');
                }}
              >
                Lancer une semaine ODS
              </Button>
            </div>
          </Card>
        </section>
      )}

      {editList && <ListEditor initial={editList} onClose={() => setEditList(null)} />}

      <Modal
        open={!!pendingImport}
        title="Importer du contenu"
        onClose={() => setPendingImport(null)}
        actions={
          <>
            <Button variant="ghost" onClick={() => setPendingImport(null)}>
              Ignorer
            </Button>
            {existing > 0 && (
              <Button
                variant="secondary"
                onClick={() => {
                  const r = c.importContent(pendingImport!, 'keep');
                  toast(`${r.added} élément${r.added > 1 ? 's' : ''} ajouté${r.added > 1 ? 's' : ''}, ${r.skipped} gardé${r.skipped > 1 ? 's' : ''} tel${r.skipped > 1 ? 's' : ''} quel${r.skipped > 1 ? 's' : ''}.`);
                  setPendingImport(null);
                }}
              >
                Garder les miens
              </Button>
            )}
            <Button
              variant="primary"
              onClick={() => {
                const r = c.importContent(pendingImport!, 'replace');
                toast(`${r.added} élément${r.added > 1 ? 's' : ''} importé${r.added > 1 ? 's' : ''}.`);
                setPendingImport(null);
              }}
            >
              {existing > 0 ? 'Remplacer' : 'Importer'}
            </Button>
          </>
        }
      >
        {pendingImport && (
          <p>
            {pendingImport.puzzles.length} puzzle{pendingImport.puzzles.length > 1 ? 's' : ''}, {pendingImport.racks.length} tirage{pendingImport.racks.length > 1 ? 's' : ''},{' '}
            {pendingImport.lists.length} liste{pendingImport.lists.length > 1 ? 's' : ''}.{existing > 0 && ` ${existing} élément${existing > 1 ? 's existent' : ' existe'} déjà.`}
          </p>
        )}
      </Modal>
      <Confirm
        open={!!toDelete}
        title={`Supprimer « ${toDelete?.label} » ?`}
        confirmLabel="Supprimer"
        onCancel={() => setToDelete(null)}
        onConfirm={() => {
          if (toDelete?.kind === 'puzzle') c.removePuzzle(toDelete.id);
          if (toDelete?.kind === 'list') c.removeList(toDelete.id);
          if (toDelete?.kind === 'rack') c.removeRack(toDelete.id);
          setToDelete(null);
        }}
      />
    </div>
  );
}
