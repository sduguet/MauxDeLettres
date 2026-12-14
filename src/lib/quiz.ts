/** Génération des questions de mots : validité, tirages fréquents. */
import type { Lexicon } from '../engine/lexicon';
import { randomTrap, type Trap } from '../engine/traps';
import { pick, shuffle, type Rng } from '../engine/rng';
import { plusOne } from '../engine/anagram';
import { rackProbability } from '../engine/letters';
import { anagrams } from '../engine/anagram';

export interface ValidityQuestion {
  word: string;
  valid: boolean;
  trap?: Trap;
  origin: 'valide' | 'piege' | 'perso' | 'sortant' | 'entrant';
  /** Forme correcte d'où vient le piège. */
  from?: string;
}

let midPool: string[] | null = null;
let rarePool: string[] | null = null;
let trapSources: string[] | null = null;

function pools(lex: Lexicon) {
  if (!midPool) {
    const freq = [...lex.freqRank.entries()];
    midPool = freq.filter(([w, r]) => r > 4000 && w.length >= 4 && w.length <= 8).map(([w]) => w);
    trapSources = freq.filter(([w, r]) => r < 15000 && w.length >= 4 && w.length <= 8).map(([w]) => w);
    rarePool = [4, 5, 6, 7].flatMap((n) => lex.wordsOfLength(n).filter((w) => !lex.freqRank.has(w)));
  }
  return { midPool: midPool!, rarePool: rarePool!, trapSources: trapSources! };
}

export function validityQuestions(
  lex: Lexicon,
  rng: Rng,
  n: number,
  opts: { personalTraps?: string[]; validPool?: string[]; trapPool?: string[]; includeOds?: boolean } = {},
): ValidityQuestion[] {
  const p = pools(lex);
  const out: ValidityQuestion[] = [];
  const seen = new Set<string>();
  const personal = shuffle(rng, opts.personalTraps ?? []).slice(0, Math.ceil(n / 5));
  for (const w of personal) {
    if (!lex.has(w) && !seen.has(w)) {
      seen.add(w);
      out.push({ word: w, valid: false, origin: 'perso' });
    }
  }
  let guard = 0;
  while (out.length < n && guard++ < n * 20) {
    const wantValid = rng() < 0.5;
    if (wantValid) {
      const pool = opts.validPool ?? (rng() < 0.55 ? p.midPool : p.rarePool);
      const w = pick(rng, pool);
      if (!seen.has(w) && lex.has(w)) {
        seen.add(w);
        out.push({ word: w, valid: true, origin: opts.includeOds && lex.entrants.has(w) ? 'entrant' : 'valide' });
      }
    } else {
      if (opts.includeOds && lex.sortants.length && rng() < 0.15) {
        const w = pick(rng, lex.sortants);
        if (!seen.has(w)) {
          seen.add(w);
          out.push({ word: w, valid: false, origin: 'sortant' });
          continue;
        }
      }
      const t = randomTrap(lex, rng, opts.trapPool ?? p.trapSources);
      if (t && !seen.has(t.word)) {
        seen.add(t.word);
        out.push({ word: t.word, valid: false, trap: t, origin: 'piege', from: t.from });
      }
    }
  }
  return shuffle(rng, out);
}

// ---------- Tirages fréquents ----------

export type TirageMode = '7' | '8' | '6+1' | '7+1';

export interface TirageItem {
  letters: string;
  /** Mots exacts (anagrammes) ou mots de n+1 lettres pour les modes « + 1 ». */
  solutions: { word: string; letter?: string }[];
  prob: number;
}

const plusOneCache = new Map<string, TirageItem[]>();

/** Liste ordonnée par probabilité de tirage décroissante, rang = cursor. */
export function tirageAt(lex: Lexicon, mode: TirageMode, index: number): TirageItem {
  if (mode === '7' || mode === '8') {
    const n = mode === '7' ? 7 : 8;
    const list = lex.rankedBingoRacks(n);
    const e = list[index % list.length];
    return { letters: e.alpha, solutions: e.words.map((word) => ({ word })), prob: e.prob };
  }
  let list = plusOneCache.get(mode);
  if (!list) {
    const n = mode === '6+1' ? 7 : 8;
    const source = lex.rankedBingoRacks(n).slice(0, 600);
    const seen = new Set<string>();
    const items: TirageItem[] = [];
    for (const e of source) {
      for (let k = 0; k < e.alpha.length; k++) {
        const base = e.alpha.slice(0, k) + e.alpha.slice(k + 1);
        if (seen.has(base)) continue;
        seen.add(base);
        items.push({ letters: base, solutions: [], prob: rackProbability(base) });
      }
    }
    items.sort((a, b) => b.prob - a.prob || a.letters.localeCompare(b.letters));
    list = items.slice(0, 1500);
    plusOneCache.set(mode, list);
  }
  const item = list[index % list.length];
  if (!item.solutions.length) item.solutions = plusOne(lex.dawg, item.letters).map((p) => ({ word: p.word, letter: p.letter }));
  return item;
}

/** Tirage de 8 lettres probable mais sans solution (pour l'option « Il n'y en a pas »). */
export function noSolutionRack(lex: Lexicon, rng: Rng): TirageItem | null {
  const list = lex.rankedBingoRacks(8).slice(0, 400);
  for (let i = 0; i < 50; i++) {
    const e = pick(rng, list);
    // On change une lettre pour casser le mot.
    const letters = e.alpha.split('');
    const k = Math.floor(rng() * letters.length);
    letters[k] = pick(rng, 'AEIRSTNLOUCDMP'.split(''));
    const alpha = letters.sort().join('');
    if (alpha === e.alpha) continue;
    if (anagrams(lex.dawg, alpha, { exact: true }).length === 0 && rackProbability(alpha) > 0) return { letters: alpha, solutions: [], prob: rackProbability(alpha) };
  }
  return null;
}
