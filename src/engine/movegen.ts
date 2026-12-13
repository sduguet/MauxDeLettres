/**
 * Générateur exhaustif de coups (algorithme d'Appel & Jacobson sur DAWG).
 * Renvoie tous les coups légaux pour un plateau et un tirage, triés par score décroissant.
 */
import { Dawg, ROOT } from './dawg';
import { BINGO_BONUS, LETTER_VALUES, RACK_SIZE } from './letters';
import { CENTER, LETTER_MULT, SIZE, WORD_MULT, isBoardEmpty, type Move } from './board';

const ALL = (1 << 26) - 1;
const VALUES = Array.from({ length: 26 }, (_, i) => LETTER_VALUES[String.fromCharCode(65 + i)]);

interface Grid {
  /** Lettre 0-25 ou -1 pour une case vide. */
  letters: Int8Array;
  /** 1 si le jeton est un joker. */
  blanks: Uint8Array;
}

function toGrid(board: string, transpose: boolean): Grid {
  const letters = new Int8Array(SIZE * SIZE).fill(-1);
  const blanks = new Uint8Array(SIZE * SIZE);
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      const ch = board[transpose ? c * SIZE + r : r * SIZE + c];
      if (ch === '.') continue;
      const i = r * SIZE + c;
      if (ch >= 'a' && ch <= 'z') {
        letters[i] = ch.charCodeAt(0) - 97;
        blanks[i] = 1;
      } else {
        letters[i] = ch.charCodeAt(0) - 65;
      }
    }
  }
  return { letters, blanks };
}

export interface GenOptions {
  /** Ne garder que les coups posant au moins ce nombre de jetons. */
  minTiles?: number;
}

export function generateMoves(dawg: Dawg, board: string, rack: string, opts: GenOptions = {}): Move[] {
  const rackCounts = new Int8Array(27);
  for (const ch of rack) {
    if (ch === '?') rackCounts[26]++;
    else rackCounts[ch.charCodeAt(0) - 65]++;
  }
  const rackSize = rack.length;
  const empty = isBoardEmpty(board);
  const moves: Move[] = [];
  const seenSingles = new Set<string>();
  const minTiles = opts.minTiles ?? 1;
  const E = dawg.edges;

  for (const transpose of [false, true]) {
    const { letters, blanks } = toGrid(board, transpose);
    const at = (r: number, c: number) => letters[r * SIZE + c];

    // Contrôles croisés (perpendiculaires) et scores croisés.
    const crossMask = new Int32Array(SIZE * SIZE);
    const crossScore = new Int16Array(SIZE * SIZE);
    const anchor = new Uint8Array(SIZE * SIZE);
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const i = r * SIZE + c;
        if (letters[i] >= 0) continue;
        const hasUp = r > 0 && at(r - 1, c) >= 0;
        const hasDown = r < SIZE - 1 && at(r + 1, c) >= 0;
        const hasLeft = c > 0 && at(r, c - 1) >= 0;
        const hasRight = c < SIZE - 1 && at(r, c + 1) >= 0;
        if (hasUp || hasDown || hasLeft || hasRight) anchor[i] = 1;
        if (!hasUp && !hasDown) {
          crossMask[i] = ALL;
          crossScore[i] = -1;
          continue;
        }
        let top = r;
        while (top > 0 && at(top - 1, c) >= 0) top--;
        let bottom = r;
        while (bottom < SIZE - 1 && at(bottom + 1, c) >= 0) bottom++;
        let sum = 0;
        let node = ROOT;
        let ok = true;
        for (let rr = top; rr < r; rr++) {
          const k = rr * SIZE + c;
          if (!blanks[k]) sum += VALUES[letters[k]];
          const e = dawg.edge(node, letters[k]);
          if (e < 0) {
            ok = false;
            break;
          }
          node = E[e] >>> 7;
        }
        for (let rr = r + 1; rr <= bottom; rr++) {
          const k = rr * SIZE + c;
          if (!blanks[k]) sum += VALUES[letters[k]];
        }
        crossScore[i] = sum;
        let mask = 0;
        if (ok && node !== 0) {
          for (let e = node; ; e++) {
            const v = E[e];
            const l = v & 31;
            let good: boolean;
            if (r === bottom) {
              good = (v & 32) !== 0;
            } else {
              let n2 = v >>> 7;
              let last = -1;
              for (let rr = r + 1; rr <= bottom; rr++) {
                last = dawg.edge(n2, letters[rr * SIZE + c]);
                if (last < 0) break;
                n2 = E[last] >>> 7;
              }
              good = last >= 0 && (E[last] & 32) !== 0;
            }
            if (good) mask |= 1 << l;
            if (v & 64) break;
          }
        }
        crossMask[i] = mask;
      }
    }
    if (empty) anchor[CENTER] = 1;

    // État courant de la pose.
    const wordLetters = new Int8Array(SIZE);
    const wordBlank = new Uint8Array(SIZE);
    let row = 0;
    let anchorCol = 0;

    const record = (startCol: number, endCol: number, tilesPlaced: number) => {
      if (tilesPlaced < minTiles) return;
      let wordSum = 0;
      let wordMult = 1;
      let crossTotal = 0;
      let word = '';
      for (let c = startCol; c <= endCol; c++) {
        const i = row * SIZE + c;
        const l = wordLetters[c];
        const blank = wordBlank[c];
        word += String.fromCharCode((blank ? 97 : 65) + l);
        if (letters[i] >= 0) {
          if (!blank) wordSum += VALUES[l];
        } else {
          const pi = transpose ? c * SIZE + row : i;
          const v = blank ? 0 : VALUES[l];
          const lm = LETTER_MULT[pi];
          const wm = WORD_MULT[pi];
          wordSum += v * lm;
          wordMult *= wm;
          if (crossScore[i] >= 0) crossTotal += (crossScore[i] + v * lm) * wm;
        }
      }
      const score = wordSum * wordMult + crossTotal + (tilesPlaced === RACK_SIZE && rackSize >= RACK_SIZE ? BINGO_BONUS : 0);
      const move: Move = transpose
        ? { row: startCol, col: row, dir: 'V', word, score }
        : { row, col: startCol, dir: 'H', word, score };
      if (tilesPlaced === 1) {
        let pos = -1;
        for (let c = startCol; c <= endCol; c++) if (letters[row * SIZE + c] < 0) pos = c;
        const real = transpose ? pos * SIZE + row : row * SIZE + pos;
        const key = `${real}:${word[pos - startCol]}`;
        if (seenSingles.has(key)) return;
        seenSingles.add(key);
      }
      moves.push(move);
    };

    const extendRight = (node: number, col: number, startCol: number, isWord: boolean, tilesPlaced: number) => {
      if (col >= SIZE) {
        if (isWord && col > anchorCol) record(startCol, col - 1, tilesPlaced);
        return;
      }
      const i = row * SIZE + col;
      const existing = letters[i];
      if (existing < 0) {
        if (isWord && col > anchorCol) record(startCol, col - 1, tilesPlaced);
        if (node === 0) return;
        const mask = crossMask[i];
        if (mask === 0) return;
        for (let e = node; ; e++) {
          const v = E[e];
          const l = v & 31;
          if (mask & (1 << l)) {
            const child = v >>> 7;
            const fin = (v & 32) !== 0;
            if (rackCounts[l] > 0) {
              rackCounts[l]--;
              wordLetters[col] = l;
              wordBlank[col] = 0;
              extendRight(child, col + 1, startCol, fin, tilesPlaced + 1);
              rackCounts[l]++;
            }
            if (rackCounts[26] > 0) {
              rackCounts[26]--;
              wordLetters[col] = l;
              wordBlank[col] = 1;
              extendRight(child, col + 1, startCol, fin, tilesPlaced + 1);
              rackCounts[26]++;
            }
          }
          if (v & 64) break;
        }
      } else {
        if (node === 0) return;
        const e = dawg.edge(node, existing);
        if (e < 0) return;
        const v = E[e];
        wordLetters[col] = existing;
        wordBlank[col] = blanks[i];
        extendRight(v >>> 7, col + 1, startCol, (v & 32) !== 0, tilesPlaced);
      }
    };

    const leftPart = (node: number, len: number, limit: number) => {
      // Les lettres de la partie gauche occupent anchorCol-len .. anchorCol-1.
      extendRight(node, anchorCol, anchorCol - len, false, len);
      if (limit <= 0 || node === 0) return;
      for (let e = node; ; e++) {
        const v = E[e];
        const l = v & 31;
        const child = v >>> 7;
        if (child !== 0) {
          const tryPlace = (blank: number) => {
            // Décale la partie gauche d'un cran : on reconstruit en ajoutant à droite.
            for (let k = anchorCol - len - 1; k < anchorCol - 1; k++) {
              wordLetters[k] = wordLetters[k + 1];
              wordBlank[k] = wordBlank[k + 1];
            }
            wordLetters[anchorCol - 1] = l;
            wordBlank[anchorCol - 1] = blank;
            leftPart(child, len + 1, limit - 1);
            for (let k = anchorCol - 1; k > anchorCol - len - 1; k--) {
              wordLetters[k] = wordLetters[k - 1];
              wordBlank[k] = wordBlank[k - 1];
            }
          };
          if (rackCounts[l] > 0) {
            rackCounts[l]--;
            tryPlace(0);
            rackCounts[l]++;
          }
          if (rackCounts[26] > 0) {
            rackCounts[26]--;
            tryPlace(1);
            rackCounts[26]++;
          }
        }
        if (v & 64) break;
      }
    };

    for (row = 0; row < SIZE; row++) {
      for (anchorCol = 0; anchorCol < SIZE; anchorCol++) {
        const i = row * SIZE + anchorCol;
        if (!anchor[i]) continue;
        if (anchorCol > 0 && letters[i - 1] >= 0) {
          // Préfixe déjà posé à gauche de l'ancre.
          let start = anchorCol - 1;
          while (start > 0 && letters[row * SIZE + start - 1] >= 0) start--;
          let node = ROOT;
          let ok = true;
          for (let c = start; c < anchorCol; c++) {
            const e = dawg.edge(node, letters[row * SIZE + c]);
            if (e < 0) {
              ok = false;
              break;
            }
            wordLetters[c] = letters[row * SIZE + c];
            wordBlank[c] = blanks[row * SIZE + c];
            node = E[e] >>> 7;
          }
          if (ok && node !== 0) extendRight(node, anchorCol, start, false, 0);
        } else {
          let limit = 0;
          let c = anchorCol - 1;
          while (c >= 0 && letters[row * SIZE + c] < 0 && !anchor[row * SIZE + c]) {
            limit++;
            c--;
          }
          leftPart(ROOT, 0, Math.min(limit, rackSize - 1));
        }
      }
    }
  }

  moves.sort((a, b) => b.score - a.score || a.word.localeCompare(b.word));
  return moves;
}
