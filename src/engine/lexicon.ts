/** Lexique : dictionnaire + listes dérivées (calculées paresseusement). */
import { Dawg } from './dawg';
import { alphagram, rackProbability } from './letters';

export class Lexicon {
  readonly dawg: Dawg;
  /** Rang de fréquence d'usage (0 = le plus courant) pour ~33 000 mots ODS. */
  readonly freqRank: Map<string, number>;
  readonly entrants: Set<string>;
  readonly sortants: string[];
  private byLength = new Map<number, string[]>();
  private alphagrams = new Map<number, Map<string, string[]>>();

  constructor(dawg: Dawg, frequent: string[], entrants: string[], sortants: string[]) {
    this.dawg = dawg;
    this.freqRank = new Map(frequent.map((w, i) => [w, i]));
    this.entrants = new Set(entrants);
    this.sortants = sortants;
  }

  has(word: string): boolean {
    return this.dawg.has(word);
  }

  isCommon(word: string, maxRank = 20000): boolean {
    const r = this.freqRank.get(word);
    return r !== undefined && r < maxRank;
  }

  wordsOfLength(n: number): string[] {
    let list = this.byLength.get(n);
    if (!list) {
      list = [...this.dawg.words(n)];
      this.byLength.set(n, list);
    }
    return list;
  }

  /** Index alphagramme → mots, pour une longueur donnée. */
  alphagramIndex(n: number): Map<string, string[]> {
    let idx = this.alphagrams.get(n);
    if (!idx) {
      idx = new Map();
      for (const w of this.wordsOfLength(n)) {
        const a = alphagram(w);
        const l = idx.get(a);
        if (l) l.push(w);
        else idx.set(a, [w]);
      }
      this.alphagrams.set(n, idx);
    }
    return idx;
  }

  private rankedCache = new Map<number, { alpha: string; prob: number; words: string[] }[]>();

  /** Tirages « scrabble » de n lettres classés par probabilité de tirage décroissante. */
  rankedBingoRacks(n: number): { alpha: string; prob: number; words: string[] }[] {
    let list = this.rankedCache.get(n);
    if (!list) {
      list = [...this.alphagramIndex(n).entries()]
        .map(([alpha, words]) => ({ alpha, prob: rackProbability(alpha), words }))
        .filter((x) => x.prob > 0)
        .sort((a, b) => b.prob - a.prob || a.alpha.localeCompare(b.alpha));
      this.rankedCache.set(n, list);
    }
    return list;
  }
}
