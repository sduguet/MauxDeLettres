/** Recherche d'anagrammes, de « plus une lettre » et de rallonges sur le DAWG. */
import { Dawg, ROOT } from './dawg';
import { ALPHABET } from './letters';

function countsOf(letters: string): Int8Array {
  const counts = new Int8Array(27);
  for (const ch of letters) {
    if (ch === '?') counts[26]++;
    else counts[ch.charCodeAt(0) - 65]++;
  }
  return counts;
}

/**
 * Mots formables avec les lettres (joker « ? » accepté).
 * exact = true : toutes les lettres doivent être utilisées.
 */
export function anagrams(dawg: Dawg, letters: string, opts: { exact?: boolean; minLength?: number } = {}): string[] {
  const counts = countsOf(letters);
  const total = letters.length;
  const minLength = opts.exact ? total : (opts.minLength ?? 2);
  const out = new Set<string>();
  const buf: number[] = [];
  const E = dawg.edges;
  const rec = (node: number) => {
    for (let e = node; ; e++) {
      const v = E[e];
      const l = v & 31;
      const useReal = counts[l] > 0;
      const useBlank = !useReal && counts[26] > 0;
      if (useReal || useBlank) {
        if (useReal) counts[l]--;
        else counts[26]--;
        buf.push(65 + l);
        if (v & 32 && buf.length >= minLength && (!opts.exact || buf.length === total)) out.add(String.fromCharCode(...buf));
        const child = v >>> 7;
        if (child && buf.length < total) rec(child);
        buf.pop();
        if (useReal) counts[l]++;
        else counts[26]++;
        // Si la lettre réelle a été utilisée, essayer aussi le joker pour cette lettre n'apporte pas de nouveau mot.
      }
      if (v & 64) break;
    }
  };
  rec(ROOT);
  return [...out].sort((a, b) => b.length - a.length || a.localeCompare(b));
}

/** Différence de multiensembles : lettres de `word` qui ne sont pas dans `letters`. */
export function extraLetters(word: string, letters: string): string {
  const arr = letters.split('');
  const unmatched: string[] = [];
  for (const ch of word) {
    const i = arr.indexOf(ch);
    if (i >= 0) arr.splice(i, 1);
    else unmatched.push(ch);
  }
  // Les jokers du tirage couvrent autant de lettres non trouvées.
  const blanks = arr.filter((c) => c === '?').length;
  return unmatched.slice(blanks).join('');
}

export interface PlusOne {
  word: string;
  /** Lettre ajoutée. */
  letter: string;
}

/** Mots de n+1 lettres formés avec toutes les lettres + une lettre quelconque (7+1, 6+1). */
export function plusOne(dawg: Dawg, letters: string): PlusOne[] {
  const words = anagrams(dawg, letters + '?', { exact: true });
  return words
    .map((word) => ({ word, letter: extraLetters(word, letters) }))
    .filter((p) => p.letter.length === 1)
    .sort((a, b) => a.letter.localeCompare(b.letter) || a.word.localeCompare(b.word));
}

export interface Hooks {
  front: string[];
  back: string[];
  /** Benjamins : rallonges de 3 lettres devant le mot. */
  benjamins: string[];
}

export function hooks(dawg: Dawg, word: string): Hooks {
  const front: string[] = [];
  const back: string[] = [];
  for (const L of ALPHABET) {
    if (dawg.has(L + word)) front.push(L);
    if (dawg.has(word + L)) back.push(L);
  }
  const benjamins: string[] = [];
  const E = dawg.edges;
  const prefix: number[] = [];
  const rec = (node: number) => {
    for (let e = node; ; e++) {
      const v = E[e];
      prefix.push(65 + (v & 31));
      const child = v >>> 7;
      if (prefix.length === 3) {
        if (child) {
          const end = dawg.walk(word, child);
          if (end >= 0 && Dawg.isFinal(E[end])) benjamins.push(String.fromCharCode(...prefix));
        }
      } else if (child) rec(child);
      prefix.pop();
      if (v & 64) break;
    }
  };
  rec(ROOT);
  return { front, back, benjamins };
}

/** Toutes les rallonges d'une lettre en tête ou en queue, avec le mot formé. */
export function hookWords(word: string, h: Hooks): string[] {
  return [...h.front.map((l) => l + word), ...h.back.map((l) => word + l), ...h.benjamins.map((b) => b + word)];
}
