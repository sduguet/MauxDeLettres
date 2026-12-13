/**
 * Plateau 15×15 représenté par une chaîne de 225 caractères :
 * « . » = case vide, majuscule = jeton, minuscule = joker représentant cette lettre.
 * Notation française : lignes A à O (de haut en bas), colonnes 1 à 15.
 * Un mot horizontal se note « ligne puis colonne » (H4), un mot vertical « colonne puis ligne » (4H).
 */
import { LETTER_VALUES } from './letters';

export const SIZE = 15;
export const CENTER = 7 * SIZE + 7;
export const EMPTY_BOARD = '.'.repeat(SIZE * SIZE);
export const ROW_LABELS = 'ABCDEFGHIJKLMNO';

export type Premium = '' | 'LD' | 'LT' | 'MD' | 'MT';
export type Dir = 'H' | 'V';

const TW = ['0,0', '0,7', '0,14', '7,0', '7,14', '14,0', '14,7', '14,14'];
const DW = [
  '1,1', '2,2', '3,3', '4,4', '10,10', '11,11', '12,12', '13,13',
  '1,13', '2,12', '3,11', '4,10', '10,4', '11,3', '12,2', '13,1', '7,7',
];
const TL = ['1,5', '1,9', '5,1', '5,5', '5,9', '5,13', '9,1', '9,5', '9,9', '9,13', '13,5', '13,9'];
const DL = [
  '0,3', '0,11', '2,6', '2,8', '3,0', '3,7', '3,14', '6,2', '6,6', '6,8', '6,12', '7,3',
  '7,11', '8,2', '8,6', '8,8', '8,12', '11,0', '11,7', '11,14', '12,6', '12,8', '14,3', '14,11',
];

export const PREMIUMS: Premium[] = (() => {
  const p: Premium[] = new Array(SIZE * SIZE).fill('');
  const set = (list: string[], v: Premium) =>
    list.forEach((s) => {
      const [r, c] = s.split(',').map(Number);
      p[r * SIZE + c] = v;
    });
  set(TW, 'MT');
  set(DW, 'MD');
  set(TL, 'LT');
  set(DL, 'LD');
  return p;
})();

/** Multiplicateurs de lettre et de mot par case. */
export const LETTER_MULT = PREMIUMS.map((p) => (p === 'LD' ? 2 : p === 'LT' ? 3 : 1));
export const WORD_MULT = PREMIUMS.map((p) => (p === 'MD' ? 2 : p === 'MT' ? 3 : 1));

export const idx = (r: number, c: number) => r * SIZE + c;
export const isEmptyCell = (ch: string) => ch === '.';
export const isBlankTile = (ch: string) => ch >= 'a' && ch <= 'z';
export const tileValue = (ch: string) => (isBlankTile(ch) || ch === '.' ? 0 : LETTER_VALUES[ch] ?? 0);

export function setCell(board: string, i: number, ch: string): string {
  return board.slice(0, i) + ch + board.slice(i + 1);
}

export function isBoardEmpty(board: string): boolean {
  return !/[A-Za-z]/.test(board);
}

export function tileCount(board: string): number {
  let n = 0;
  for (const ch of board) if (ch !== '.') n++;
  return n;
}

export interface Move {
  row: number;
  col: number;
  dir: Dir;
  /** Mot principal complet ; les jokers (posés ou déjà présents) sont en minuscules. */
  word: string;
  score: number;
}

export interface PlacedTile {
  r: number;
  c: number;
  /** Lettre en majuscule. */
  letter: string;
  blank: boolean;
}

export function moveCells(move: Move): number[] {
  const out: number[] = [];
  for (let k = 0; k < move.word.length; k++) {
    out.push(move.dir === 'H' ? idx(move.row, move.col + k) : idx(move.row + k, move.col));
  }
  return out;
}

/** Jetons effectivement posés par le coup (cases vides du plateau). */
export function placedTiles(board: string, move: Move): PlacedTile[] {
  const cells = moveCells(move);
  const out: PlacedTile[] = [];
  cells.forEach((i, k) => {
    if (board[i] === '.') {
      const ch = move.word[k];
      out.push({ r: Math.floor(i / SIZE), c: i % SIZE, letter: ch.toUpperCase(), blank: isBlankTile(ch) });
    }
  });
  return out;
}

export function applyMove(board: string, move: Move): string {
  const arr = board.split('');
  moveCells(move).forEach((i, k) => {
    if (arr[i] === '.') arr[i] = move.word[k];
  });
  return arr.join('');
}

export function coordLabel(row: number, col: number, dir: Dir): string {
  return dir === 'H' ? `${ROW_LABELS[row]}${col + 1}` : `${col + 1}${ROW_LABELS[row]}`;
}

export function moveCoord(move: Move): string {
  return coordLabel(move.row, move.col, move.dir);
}

/** Analyse une coordonnée française (« H4 » horizontal, « 4H » vertical). */
export function parseCoord(text: string): { row: number; col: number; dir: Dir } | null {
  const t = text.trim().toUpperCase();
  let m = /^([A-O])\s*(1[0-5]|[1-9])$/.exec(t);
  if (m) return { row: ROW_LABELS.indexOf(m[1]), col: Number(m[2]) - 1, dir: 'H' };
  m = /^(1[0-5]|[1-9])\s*([A-O])$/.exec(t);
  if (m) return { row: ROW_LABELS.indexOf(m[2]), col: Number(m[1]) - 1, dir: 'V' };
  return null;
}

/** Lettres consommées du chevalet (joker → « ? »). */
export function rackLettersUsed(board: string, move: Move): string[] {
  return placedTiles(board, move).map((t) => (t.blank ? '?' : t.letter));
}

/** Retire des lettres d'un tirage ; renvoie null si impossible. */
export function removeFromRack(rack: string, used: string[]): string | null {
  const arr = rack.split('');
  for (const u of used) {
    const i = arr.indexOf(u);
    if (i < 0) return null;
    arr.splice(i, 1);
  }
  return arr.join('');
}

export function moveKey(move: Move): string {
  return `${move.dir}${move.row},${move.col}:${move.word}`;
}

export function displayWord(word: string): string {
  return word.toUpperCase();
}
