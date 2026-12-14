/**
 * Saisie d'un coup sur le plateau : curseur + frappe clavier, clic, glisser-déposer, notation.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import { SIZE, parseCoord, type PlacedTile } from '../engine/board';
import { evaluatePlacement, type PlacementResult } from '../engine/validate';
import { getLexicon } from '../lib/dictionary';
import { makeRng, randomSeed, shuffle } from '../engine/rng';
import type { BoardProps, OverlayTile, RackSlot } from './Board';
import { Modal } from './ui';

interface Placed {
  slotId: number;
  letter: string;
  blank: boolean;
}

export interface MoveInputOptions {
  board: string;
  rack: string;
  enabled: boolean;
  onSubmit: () => void;
  /** Touche « 3 » : pause du chrono. */
  onPause?: () => void;
}

export function useMoveInput({ board, rack, enabled, onSubmit, onPause }: MoveInputOptions) {
  const initialSlots = useMemo(() => [...rack].map((letter, id) => ({ id, letter })), [rack]);
  const [slots, setSlots] = useState<RackSlot[]>(initialSlots);
  const [placed, setPlaced] = useState<Map<number, Placed>>(new Map());
  const [order, setOrder] = useState<number[]>([]);
  const [cursor, setCursor] = useState<{ index: number; dir: 'H' | 'V' } | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [jokerFor, setJokerFor] = useState<{ cell: number; slotId: number } | null>(null);
  const [notation, setNotation] = useState('');
  const lastRack = useRef(rack);
  const lastBoard = useRef(board);

  // Nouveau tirage ou nouveau plateau : on repart de zéro.
  useEffect(() => {
    if (lastRack.current !== rack || lastBoard.current !== board) {
      lastRack.current = rack;
      lastBoard.current = board;
      setSlots(initialSlots);
      setPlaced(new Map());
      setOrder([]);
      setCursor(null);
      setSelected(null);
      setMessage(null);
      setNotation('');
    }
  }, [rack, board, initialSlots]);

  const used = useMemo(() => new Set([...placed.values()].map((p) => p.slotId)), [placed]);
  const occupied = useCallback((i: number) => board[i] !== '.' || placed.has(i), [board, placed]);

  const tiles: PlacedTile[] = useMemo(
    () => [...placed.entries()].map(([i, p]) => ({ r: Math.floor(i / SIZE), c: i % SIZE, letter: p.letter, blank: p.blank })),
    [placed],
  );

  const result: PlacementResult | null = useMemo(() => {
    if (!tiles.length) return null;
    try {
      return evaluatePlacement(getLexicon().dawg, board, tiles);
    } catch {
      return null;
    }
  }, [tiles, board]);

  const placeAt = useCallback(
    (cell: number, slotId: number, letter: string, blank: boolean) => {
      setPlaced((prev) => new Map(prev).set(cell, { slotId, letter, blank }));
      setOrder((o) => [...o, cell]);
      setSelected(null);
      setMessage(null);
    },
    [],
  );

  const advance = useCallback(
    (from: number, dir: 'H' | 'V', extra?: Set<number>) => {
      let r = Math.floor(from / SIZE);
      let c = from % SIZE;
      do {
        if (dir === 'H') c++;
        else r++;
      } while (r < SIZE && c < SIZE && (board[r * SIZE + c] !== '.' || placed.has(r * SIZE + c) || extra?.has(r * SIZE + c)));
      return r < SIZE && c < SIZE ? r * SIZE + c : -1;
    },
    [board, placed],
  );

  const typeLetter = useCallback(
    (L: string, forceBlank: boolean) => {
      if (!cursor) {
        setMessage('Cliquez d’abord sur une case du plateau pour choisir où commencer.');
        return;
      }
      if (cursor.index < 0) {
        setMessage('Vous êtes au bord du plateau.');
        return;
      }
      const free = slots.filter((s) => !used.has(s.id));
      let slot = forceBlank ? undefined : free.find((s) => s.letter === L);
      let blank = false;
      if (!slot) {
        slot = free.find((s) => s.letter === '?');
        blank = !!slot;
      }
      if (!slot) {
        setMessage(`Il n’y a pas de « ${L} » sur votre chevalet.`);
        return;
      }
      const cell = cursor.index;
      placeAt(cell, slot.id, L, blank);
      const next = advance(cell, cursor.dir, new Set([cell]));
      setCursor({ index: next, dir: cursor.dir });
    },
    [cursor, slots, used, placeAt, advance],
  );

  const removeCell = useCallback((cell: number) => {
    setPlaced((prev) => {
      const m = new Map(prev);
      m.delete(cell);
      return m;
    });
    setOrder((o) => o.filter((x) => x !== cell));
  }, []);

  const backspace = useCallback(() => {
    const last = order[order.length - 1];
    if (last === undefined) return;
    removeCell(last);
    setCursor((c) => ({ index: last, dir: c?.dir ?? 'H' }));
  }, [order, removeCell]);

  const clearPlaced = useCallback(() => {
    setPlaced(new Map());
    setOrder([]);
    setMessage(null);
  }, []);

  const reset = useCallback(() => {
    clearPlaced();
    setCursor(null);
    setSelected(null);
    setNotation('');
  }, [clearPlaced]);

  const shuffleRack = useCallback(() => setSlots((s) => shuffle(makeRng(randomSeed()), s)), []);
  const sortRack = useCallback(
    () => setSlots((s) => [...s].sort((a, b) => (a.letter === '?' ? 1 : b.letter === '?' ? -1 : a.letter.localeCompare(b.letter)))),
    [],
  );

  const onCellClick = useCallback(
    (i: number) => {
      if (!enabled || board[i] !== '.') return;
      if (selected !== null) {
        const slot = slots.find((s) => s.id === selected);
        if (!slot || placed.has(i)) return;
        if (slot.letter === '?') setJokerFor({ cell: i, slotId: slot.id });
        else placeAt(i, slot.id, slot.letter, false);
        return;
      }
      if (placed.has(i)) return;
      setCursor((c) => {
        if (c && c.index === i && placed.size === 0) return { index: i, dir: c.dir === 'H' ? 'V' : 'H' };
        return { index: i, dir: c?.dir ?? 'H' };
      });
      setMessage(null);
    },
    [enabled, board, selected, slots, placed, placeAt],
  );

  const onCellDrop = useCallback(
    (i: number, e: DragEvent) => {
      e.preventDefault();
      if (!enabled) return;
      const id = Number(e.dataTransfer.getData('text/mdl-slot'));
      const slot = slots.find((s) => s.id === id);
      if (!slot || used.has(slot.id) || occupied(i)) return;
      if (slot.letter === '?') setJokerFor({ cell: i, slotId: slot.id });
      else placeAt(i, slot.id, slot.letter, false);
    },
    [enabled, slots, used, occupied, placeAt],
  );

  // Clavier
  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      if (document.querySelector('.mdl-overlay')) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key;
      if (/^[a-zA-ZÀ-ÿ]$/.test(k)) {
        const L = k.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();
        if (L >= 'A' && L <= 'Z') {
          e.preventDefault();
          typeLetter(L, e.shiftKey);
        }
        return;
      }
      switch (k) {
        case 'Backspace':
          e.preventDefault();
          backspace();
          break;
        case 'Escape':
          if (placed.size) clearPlaced();
          else {
            setCursor(null);
            setSelected(null);
          }
          break;
        case 'Enter':
          // Sur un bouton (indice, mélanger…) sans lettre posée, Entrée garde son effet normal ;
          // dès qu'un coup est en cours, Entrée valide toujours le coup.
          if (t && t.tagName === 'BUTTON' && placed.size === 0) return;
          e.preventDefault();
          onSubmit();
          break;
        case ' ':
          if (cursor && placed.size === 0) {
            e.preventDefault();
            setCursor({ index: cursor.index, dir: cursor.dir === 'H' ? 'V' : 'H' });
          }
          break;
        case 'ArrowLeft':
        case 'ArrowRight':
        case 'ArrowUp':
        case 'ArrowDown': {
          if (placed.size) return;
          e.preventDefault();
          const cur = cursor?.index ?? 112;
          let r = Math.floor(cur / SIZE);
          let c = cur % SIZE;
          if (k === 'ArrowLeft') c = Math.max(0, c - 1);
          if (k === 'ArrowRight') c = Math.min(SIZE - 1, c + 1);
          if (k === 'ArrowUp') r = Math.max(0, r - 1);
          if (k === 'ArrowDown') r = Math.min(SIZE - 1, r + 1);
          setCursor({ index: r * SIZE + c, dir: cursor?.dir ?? 'H' });
          break;
        }
        case '1':
          shuffleRack();
          break;
        case '2':
          sortRack();
          break;
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [enabled, typeLetter, backspace, clearPlaced, placed.size, cursor, onSubmit, shuffleRack, sortRack]);

  // Pause (touche 3) : reste active pendant la pause, pour pouvoir reprendre.
  useEffect(() => {
    if (!onPause) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key !== '3' || e.ctrlKey || e.altKey || e.metaKey) return;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
      if (document.querySelector('.mdl-overlay')) return;
      e.preventDefault();
      onPause();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onPause]);

  // Notation « H4 RAVIER » → aperçu fantôme
  const notationPreview = useMemo(() => {
    const m = /^\s*(\S+)\s+([A-Za-z()]+)\s*$/.exec(notation);
    if (!m) return { error: notation.trim() ? 'Format attendu : une case (H4 ou 4H), une espace, puis le mot.' : null, tiles: null as Placed[] | null, cells: [] as number[] };
    const coord = parseCoord(m[1]);
    if (!coord) return { error: 'Case inconnue : utilisez une lettre de A à O et un nombre de 1 à 15.', tiles: null, cells: [] };
    const word = m[2].replace(/[()]/g, '');
    const cells: number[] = [];
    const ts: Placed[] = [];
    const free = slots.map((s) => ({ ...s }));
    for (let k = 0; k < word.length; k++) {
      const r: number = coord.dir === 'V' ? coord.row + k : coord.row;
      const c: number = coord.dir === 'H' ? coord.col + k : coord.col;
      if (r >= SIZE || c >= SIZE) return { error: 'Le mot sort du plateau.', tiles: null, cells: [] };
      const i = r * SIZE + c;
      const ch = word[k];
      if (board[i] !== '.') {
        if (board[i].toUpperCase() !== ch.toUpperCase()) return { error: `La case ${m[1].toUpperCase()}+${k} contient déjà un ${board[i].toUpperCase()}.`, tiles: null, cells: [] };
        continue;
      }
      const L = ch.toUpperCase();
      const wantBlank = ch !== L;
      let idx = wantBlank ? -1 : free.findIndex((s) => s.letter === L);
      let blank = false;
      if (idx < 0) {
        idx = free.findIndex((s) => s.letter === '?');
        blank = true;
      }
      if (idx < 0) return { error: `Il n’y a pas de « ${L} » sur votre chevalet.`, tiles: null, cells: [] };
      ts.push({ slotId: free[idx].id, letter: L, blank });
      cells.push(i);
      free.splice(idx, 1);
    }
    return { error: null, tiles: ts, cells };
  }, [notation, board, slots]);

  const applyNotation = useCallback(() => {
    const { tiles: ts, cells } = notationPreview;
    if (!ts || !cells.length) return false;
    const m = new Map<number, Placed>();
    cells.forEach((c, k) => m.set(c, ts[k]));
    setPlaced(m);
    setOrder(cells);
    setNotation('');
    return true;
  }, [notationPreview]);

  const ghost = useMemo(() => {
    if (!notationPreview.tiles) return undefined;
    const g = new Map<number, OverlayTile>();
    notationPreview.cells.forEach((c, k) => g.set(c, { letter: notationPreview.tiles![k].letter, blank: notationPreview.tiles![k].blank }));
    return g;
  }, [notationPreview]);

  /** Pose à évaluer : la notation saisie si elle est complète, sinon les pions posés. */
  const pendingTiles = useCallback((): PlacedTile[] => {
    if (notationPreview.tiles && notationPreview.cells.length) {
      return notationPreview.cells.map((c, k) => ({
        r: Math.floor(c / SIZE),
        c: c % SIZE,
        letter: notationPreview.tiles![k].letter,
        blank: notationPreview.tiles![k].blank,
      }));
    }
    return tiles;
  }, [notationPreview, tiles]);

  const provisional = useMemo(() => {
    const m = new Map<number, OverlayTile>();
    placed.forEach((p, i) => m.set(i, { letter: p.letter, blank: p.blank }));
    return m;
  }, [placed]);

  const boardProps: Partial<BoardProps> = {
    provisional,
    ghost,
    cursor: enabled && cursor && cursor.index >= 0 ? cursor : null,
    onCellClick,
    onCellDrop,
    onProvisionalClick: enabled ? removeCell : undefined,
    interactive: enabled,
  };

  const rackProps = {
    slots,
    used,
    selected,
    onSelect: enabled ? (id: number) => setSelected((s) => (s === id ? null : id)) : undefined,
    onShuffle: shuffleRack,
    onSort: sortRack,
  };

  const jokerModal = (
    <Modal open={!!jokerFor} title="Quelle lettre pour le joker ?" onClose={() => setJokerFor(null)}>
      <JokerPicker
        onPick={(L) => {
          if (jokerFor) placeAt(jokerFor.cell, jokerFor.slotId, L, true);
          setJokerFor(null);
        }}
      />
    </Modal>
  );

  return {
    tiles,
    result,
    message,
    boardProps,
    rackProps,
    jokerModal,
    notation,
    setNotation,
    notationError: notationPreview.error,
    applyNotation,
    pendingTiles,
    reset,
    clearPlaced,
    hasTiles: tiles.length > 0,
  };
}

function JokerPicker({ onPick }: { onPick: (l: string) => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const L = e.key.toUpperCase();
      if (L.length === 1 && L >= 'A' && L <= 'Z') {
        e.preventDefault();
        onPick(L);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onPick]);
  return (
    <div className="mdl-jokergrid">
      {'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((l) => (
        <button key={l} type="button" className="mdl-jokergrid__btn" onClick={() => onPick(l)}>
          {l}
        </button>
      ))}
    </div>
  );
}
