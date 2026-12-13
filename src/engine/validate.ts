/**
 * Validation et calcul du score d'une pose saisie par la joueuse.
 */
import type { Dawg } from './dawg';
import { BINGO_BONUS, LETTER_VALUES, RACK_SIZE } from './letters';
import {
  CENTER, LETTER_MULT, SIZE, WORD_MULT, idx, isBlankTile, isBoardEmpty, type Dir, type Move, type PlacedTile,
} from './board';

export interface FormedWord {
  word: string;
  valid: boolean;
  score: number;
  main: boolean;
}

export interface PlacementResult {
  ok: boolean;
  /** Erreur de structure (pose impossible), indépendante du dictionnaire. */
  error?: string;
  words: FormedWord[];
  score: number;
  move?: Move;
  bingo: boolean;
}

const val = (ch: string) => (isBlankTile(ch) ? 0 : LETTER_VALUES[ch] ?? 0);

export function evaluatePlacement(dawg: Dawg, board: string, tiles: PlacedTile[]): PlacementResult {
  const fail = (error: string): PlacementResult => ({ ok: false, error, words: [], score: 0, bingo: false });
  if (tiles.length === 0) return fail('Posez au moins une lettre.');
  const positions = new Set<number>();
  for (const t of tiles) {
    const i = idx(t.r, t.c);
    if (t.r < 0 || t.r >= SIZE || t.c < 0 || t.c >= SIZE) return fail('Lettre hors du plateau.');
    if (board[i] !== '.') return fail('Une case est déjà occupée.');
    if (positions.has(i)) return fail('Deux lettres sur la même case.');
    positions.add(i);
  }
  const grid = board.split('');
  for (const t of tiles) grid[idx(t.r, t.c)] = t.blank ? t.letter.toLowerCase() : t.letter.toUpperCase();
  const at = (r: number, c: number) => (r < 0 || c < 0 || r >= SIZE || c >= SIZE ? '.' : grid[r * SIZE + c]);

  const sameRow = tiles.every((t) => t.r === tiles[0].r);
  const sameCol = tiles.every((t) => t.c === tiles[0].c);
  if (!sameRow && !sameCol) return fail('Les lettres doivent être sur une même ligne ou une même colonne.');

  let dir: Dir;
  if (tiles.length === 1) {
    const { r, c } = tiles[0];
    const horiz = at(r, c - 1) !== '.' || at(r, c + 1) !== '.';
    const vert = at(r - 1, c) !== '.' || at(r + 1, c) !== '.';
    dir = horiz || !vert ? 'H' : 'V';
  } else {
    dir = sameRow ? 'H' : 'V';
  }
  const dr = dir === 'V' ? 1 : 0;
  const dc = dir === 'H' ? 1 : 0;

  // Étendue du mot principal.
  const sorted = [...tiles].sort((a, b) => (dir === 'H' ? a.c - b.c : a.r - b.r));
  let r0 = sorted[0].r;
  let c0 = sorted[0].c;
  while (at(r0 - dr, c0 - dc) !== '.') {
    r0 -= dr;
    c0 -= dc;
  }
  const last = sorted[sorted.length - 1];
  let r1 = last.r;
  let c1 = last.c;
  while (at(r1 + dr, c1 + dc) !== '.') {
    r1 += dr;
    c1 += dc;
  }
  // Continuité : aucune case vide entre la première et la dernière lettre posée.
  for (let r = sorted[0].r, c = sorted[0].c; r <= last.r && c <= last.c; r += dr, c += dc) {
    if (at(r, c) === '.') return fail('Les lettres posées doivent former un mot continu.');
    if (dr === 0 && dc === 0) break;
  }

  const empty = isBoardEmpty(board);
  if (empty) {
    if (!positions.has(CENTER)) return fail('Le premier mot doit passer par l’étoile centrale (H8).');
    if (tiles.length < 2) return fail('Le premier mot doit faire au moins deux lettres.');
  } else {
    const touches = tiles.some(
      (t) =>
        board[idx(t.r, t.c)] === '.' &&
        [[-1, 0], [1, 0], [0, -1], [0, 1]].some(([a, b]) => {
          const rr = t.r + a;
          const cc = t.c + b;
          return rr >= 0 && cc >= 0 && rr < SIZE && cc < SIZE && board[rr * SIZE + cc] !== '.';
        }),
    );
    if (!touches) return fail('Le mot doit toucher une lettre déjà posée.');
  }

  const words: FormedWord[] = [];
  // Mot principal.
  let mainWord = '';
  let sum = 0;
  let mult = 1;
  for (let r = r0, c = c0; ; r += dr, c += dc) {
    const i = r * SIZE + c;
    const ch = grid[i];
    mainWord += ch;
    if (positions.has(i)) {
      sum += val(ch) * LETTER_MULT[i];
      mult *= WORD_MULT[i];
    } else sum += val(ch);
    if (r === r1 && c === c1) break;
  }
  let total = 0;
  if (mainWord.length >= 2) {
    const s = sum * mult;
    total += s;
    words.push({ word: mainWord, valid: dawg.has(mainWord.toUpperCase()), score: s, main: true });
  }
  // Mots croisés.
  const pr = dc;
  const pc = dr;
  for (const t of sorted) {
    let ra = t.r;
    let ca = t.c;
    while (at(ra - pr, ca - pc) !== '.') {
      ra -= pr;
      ca -= pc;
    }
    let rb = t.r;
    let cb = t.c;
    while (at(rb + pr, cb + pc) !== '.') {
      rb += pr;
      cb += pc;
    }
    if (ra === rb && ca === cb) continue;
    let w = '';
    let s = 0;
    let m = 1;
    for (let r = ra, c = ca; ; r += pr, c += pc) {
      const i = r * SIZE + c;
      const ch = grid[i];
      w += ch;
      if (r === t.r && c === t.c) {
        s += val(ch) * LETTER_MULT[i];
        m *= WORD_MULT[i];
      } else s += val(ch);
      if (r === rb && c === cb) break;
    }
    total += s * m;
    words.push({ word: w, valid: dawg.has(w.toUpperCase()), score: s * m, main: false });
  }
  if (words.length === 0) return fail('Le mot doit faire au moins deux lettres.');
  const bingo = tiles.length === RACK_SIZE;
  if (bingo) total += BINGO_BONUS;
  const mainOrFirst = words[0];
  // Pour une lettre seule qui ne forme qu'un mot vertical, le coup est noté verticalement.
  let move: Move;
  if (mainWord.length >= 2) move = { row: r0, col: c0, dir, word: mainWord, score: total };
  else {
    const t = tiles[0];
    let ra = t.r;
    let ca = t.c;
    while (at(ra - pr, ca - pc) !== '.') {
      ra -= pr;
      ca -= pc;
    }
    move = { row: ra, col: ca, dir: dir === 'H' ? 'V' : 'H', word: mainOrFirst.word, score: total };
  }
  return { ok: words.every((w) => w.valid), words, score: total, move, bingo };
}

/** Recalcule le score d'un coup (Move) sur un plateau. */
export function scoreMove(dawg: Dawg, board: string, move: Move): PlacementResult {
  const tiles: PlacedTile[] = [];
  for (let k = 0; k < move.word.length; k++) {
    const r = move.dir === 'V' ? move.row + k : move.row;
    const c = move.dir === 'H' ? move.col + k : move.col;
    const i = idx(r, c);
    if (board[i] === '.') {
      const ch = move.word[k];
      tiles.push({ r, c, letter: ch.toUpperCase(), blank: isBlankTile(ch) });
    } else if (board[i].toUpperCase() !== move.word[k].toUpperCase()) {
      return { ok: false, error: 'Le mot ne correspond pas aux lettres du plateau.', words: [], score: 0, bingo: false };
    }
  }
  return evaluatePlacement(dawg, board, tiles);
}
