import { describe, expect, it } from 'vitest';
import { loadDawg } from './helpers';
import { generateMoves } from '../movegen';
import { evaluatePlacement, scoreMove } from '../validate';
import { EMPTY_BOARD, SIZE, applyMove, idx, moveKey, parseCoord, placedTiles, type Move, type PlacedTile } from '../board';
import { makeRng } from '../rng';
import { bagMinusBoard, drawDuplicate } from '../bag';
import { ROOT } from '../dawg';

const dawg = loadDawg();

function boardFrom(rows: Record<string, string>): string {
  // rows: { 'H4': 'MOT' } horizontal ; { '4H': 'MOT' } vertical
  let b = EMPTY_BOARD;
  for (const [coord, word] of Object.entries(rows)) {
    const p = parseCoord(coord)!;
    b = applyMove(b, { row: p.row, col: p.col, dir: p.dir, word, score: 0 });
  }
  return b;
}

/** Générateur naïf indépendant : motifs ligne par ligne + validation complète. */
function bruteForce(board: string, rack: string): Map<string, number> {
  const out = new Map<string, number>();
  const counts: Record<string, number> = {};
  for (const ch of rack) counts[ch] = (counts[ch] ?? 0) + 1;
  for (const dir of ['H', 'V'] as const) {
    for (let line = 0; line < SIZE; line++) {
      for (let start = 0; start < SIZE; start++) {
        const cellAt = (k: number) => (dir === 'H' ? idx(line, start + k) : idx(start + k, line));
        // le mot ne doit pas être précédé d'une lettre
        if (start > 0 && board[dir === 'H' ? idx(line, start - 1) : idx(start - 1, line)] !== '.') continue;
        const tiles: PlacedTile[] = [];
        const rec = (node: number, k: number, word: string) => {
          const pos = start + k;
          const endHere = (w: string) => {
            if (tiles.length === 0 || w.length < 2) return;
            const res = evaluatePlacement(dawg, board, tiles);
            if (res.ok && res.move) {
              const key = tiles.map((t) => `${t.r},${t.c},${t.blank ? t.letter.toLowerCase() : t.letter}`).sort().join('|');
              out.set(key, res.score);
            }
          };
          if (pos >= SIZE) return;
          const i = cellAt(k);
          const existing = board[i];
          if (existing !== '.') {
            const e = dawg.edge(node, existing.toUpperCase().charCodeAt(0) - 65);
            if (e < 0) return;
            const v = dawg.edges[e];
            const w = word + existing;
            const nextFree = pos + 1 >= SIZE || board[cellAt(k + 1)] === '.';
            if (v & 32 && nextFree) endHere2(w);
            rec(v >>> 7, k + 1, w);
            return;
          }
          if (node === 0) return;
          for (let e = node; ; e++) {
            const v = dawg.edges[e];
            const L = String.fromCharCode(65 + (v & 31));
            const options: [string, boolean][] = [];
            if (counts[L] > 0) options.push([L, false]);
            if (counts['?'] > 0) options.push(['?', true]);
            for (const [use, blank] of options) {
              counts[use]--;
              tiles.push({ r: dir === 'H' ? line : pos, c: dir === 'H' ? pos : line, letter: L, blank });
              const w = word + (blank ? L.toLowerCase() : L);
              const nextFree = pos + 1 >= SIZE || board[cellAt(k + 1)] === '.';
              if (v & 32 && nextFree) endHere2(w);
              rec(v >>> 7, k + 1, w);
              tiles.pop();
              counts[use]++;
            }
            if (v & 64) break;
          }
          function endHere2(w: string) {
            endHere(w);
          }
        };
        rec(ROOT, 0, '');
      }
    }
  }
  return out;
}

function moveSig(board: string, m: Move): string {
  return placedTiles(board, m)
    .map((t) => `${t.r},${t.c},${t.blank ? t.letter.toLowerCase() : t.letter}`)
    .sort()
    .join('|');
}

describe('dictionnaire', () => {
  it('reconnaît les mots de deux lettres et rejette les faux', () => {
    for (const w of ['AA', 'KA', 'WU', 'XI', 'QI', 'ZEN', 'SCRABBLE', 'WOK', 'ZOUK']) expect(dawg.has(w)).toBe(true);
    for (const w of ['AZ', 'QU', 'ZZ', 'SCRABBLEX', 'A', '']) expect(dawg.has(w)).toBe(false);
  });
});

describe('générateur de coups', () => {
  it('premier coup : passe par H8, scrabble compté', () => {
    const moves = generateMoves(dawg, EMPTY_BOARD, 'AEINRST');
    expect(moves.length).toBeGreaterThan(0);
    const top = moves[0];
    expect(top.word.length).toBe(7);
    // 7 lettres de valeur 1 = 7, mot compte double au centre = 14, + 50 ; une lettre peut tomber sur LD (+1 → 16)
    expect(top.score).toBeGreaterThanOrEqual(64);
    for (const m of moves) {
      const r = scoreMove(dawg, EMPTY_BOARD, m);
      expect(r.ok).toBe(true);
      expect(r.score).toBe(m.score);
    }
  });

  it('calcule un score connu', () => {
    // ZEN en H7 (horizontal ligne H, colonnes 7-9) : Z sur H7 (pas de bonus), E sur H8 (MD), N H9
    const res = scoreMove(dawg, EMPTY_BOARD, { row: 7, col: 6, dir: 'H', word: 'ZEN', score: 0 });
    expect(res.ok).toBe(true);
    expect(res.score).toBe((10 + 1 + 1) * 2);
  });

  it('cohérent avec le générateur naïf sur des positions aléatoires', () => {
    const rng = makeRng(42);
    let board = boardFrom({ H4: 'RAVIERES' });
    let bag = bagMinusBoard(board);
    let leave = '';
    for (let n = 2; n <= 7; n++) {
      const d = drawDuplicate(rng, bag, leave, n)!;
      bag = d.bag;
      const rack = d.rack;
      const moves = generateMoves(dawg, board, rack);
      const fast = new Map<string, number>();
      for (const m of moves) {
        const sig = moveSig(board, m);
        expect(fast.has(sig), `doublon ${moveKey(m)}`).toBe(false);
        fast.set(sig, m.score);
        const check = scoreMove(dawg, board, m);
        expect(check.ok, `invalide ${moveKey(m)}`).toBe(true);
        expect(check.score, moveKey(m)).toBe(m.score);
      }
      const slow = bruteForce(board, rack);
      for (const [sig, score] of slow) {
        expect(fast.get(sig), `manquant ${sig}`).toBe(score);
      }
      const extra = [...fast.keys()].filter((k) => !slow.has(k));
      expect(extra.slice(0, 5), `en trop sur ${board} / ${rack}`).toEqual([]);
      const top = moves[0];
      const used = placedTiles(board, top).map((t) => (t.blank ? '?' : t.letter));
      const arr = rack.split('');
      for (const u of used) arr.splice(arr.indexOf(u), 1);
      leave = arr.join('');
      board = applyMove(board, top);
    }
  }, 120_000);

  it('gère deux jokers', () => {
    const board = boardFrom({ H4: 'MAISON' });
    const moves = generateMoves(dawg, board, 'ER??STU');
    expect(moves.length).toBeGreaterThan(1000);
    for (const m of moves.slice(0, 300)) {
      const r = scoreMove(dawg, board, m);
      expect(r.ok).toBe(true);
      expect(r.score).toBe(m.score);
    }
  });
});
