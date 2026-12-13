/** Règles du Scrabble francophone : valeurs et répartition des 102 jetons. */

export const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
export const BLANK = '?';

export const LETTER_VALUES: Record<string, number> = {
  A: 1, B: 3, C: 3, D: 2, E: 1, F: 4, G: 2, H: 4, I: 1, J: 8, K: 10, L: 1, M: 2,
  N: 1, O: 1, P: 3, Q: 8, R: 1, S: 1, T: 1, U: 1, V: 4, W: 10, X: 10, Y: 10, Z: 10,
  '?': 0,
};

export const DISTRIBUTION: Record<string, number> = {
  A: 9, B: 2, C: 2, D: 3, E: 15, F: 2, G: 2, H: 2, I: 8, J: 1, K: 1, L: 5, M: 3,
  N: 6, O: 6, P: 2, Q: 1, R: 6, S: 6, T: 6, U: 6, V: 2, W: 1, X: 1, Y: 1, Z: 1,
  '?': 2,
};

export const TOTAL_TILES = 102;
export const RACK_SIZE = 7;
export const BINGO_BONUS = 50;

/** Le Y compte comme voyelle pour la règle du tirage en Duplicate. */
export const VOWELS = new Set(['A', 'E', 'I', 'O', 'U', 'Y']);
export const EXPENSIVE = new Set(['J', 'K', 'Q', 'W', 'X', 'Y', 'Z']);

export const letterIndex = (ch: string): number => ch.charCodeAt(0) - 65;
export const indexLetter = (i: number): string => String.fromCharCode(65 + i);

export const isVowel = (ch: string) => VOWELS.has(ch);

/** Normalise une saisie libre : majuscules, sans accents, « ? » ou « * » pour le joker. */
export function normalizeLetters(input: string, allowBlank = true): string {
  const s = input
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/œ/gi, 'OE')
    .replace(/æ/gi, 'AE')
    .toUpperCase()
    .replace(/\*/g, '?');
  return [...s].filter((c) => (c >= 'A' && c <= 'Z') || (allowBlank && c === '?')).join('');
}

/** Lettres d'un tirage triées, joker en fin. */
export function sortRack(rack: string): string {
  return [...rack].sort((a, b) => (a === BLANK ? 1 : b === BLANK ? -1 : a < b ? -1 : a > b ? 1 : 0)).join('');
}

export function alphagram(word: string): string {
  return [...word].sort().join('');
}

/** Nombre de combinaisons C(n, k). */
export function binom(n: number, k: number): number {
  if (k < 0 || k > n) return 0;
  let r = 1;
  for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i;
  return r;
}

/** Probabilité de tirer exactement ce multiensemble de lettres (sans joker) depuis un sac plein. */
export function rackProbability(letters: string): number {
  const counts = new Map<string, number>();
  for (const c of letters) counts.set(c, (counts.get(c) ?? 0) + 1);
  let ways = 1;
  for (const [c, k] of counts) ways *= binom(DISTRIBUTION[c] ?? 0, k);
  return ways / binom(TOTAL_TILES, letters.length);
}
