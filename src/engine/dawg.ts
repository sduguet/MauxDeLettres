/**
 * Graphe acyclique de mots (DAWG) compact, produit par scripts/build-dict.mjs.
 * Arête = (premièreArêteDuFils << 7) | (dernière << 6) | (finDeMot << 5) | lettre.
 * Un « nœud » est l'index de sa première arête ; 0 = aucun fils.
 */
export const ROOT = 1;

export class Dawg {
  readonly edges: Uint32Array;

  constructor(edges: Uint32Array) {
    this.edges = edges;
  }

  static fromBuffer(buf: ArrayBuffer): Dawg {
    return new Dawg(new Uint32Array(buf));
  }

  /** Index de l'arête portant la lettre l depuis le nœud, ou -1. */
  edge(node: number, l: number): number {
    if (node === 0) return -1;
    const a = this.edges;
    for (let e = node; ; e++) {
      const v = a[e];
      const el = v & 31;
      if (el === l) return e;
      if (el > l || v & 64) return -1;
    }
  }

  static child(v: number): number {
    return v >>> 7;
  }
  static isFinal(v: number): boolean {
    return (v & 32) !== 0;
  }
  static letter(v: number): number {
    return v & 31;
  }
  static isLast(v: number): boolean {
    return (v & 64) !== 0;
  }

  /** Suit une chaîne depuis un nœud. Renvoie l'arête finale (ou -1). */
  walk(word: string, from = ROOT): number {
    let node = from;
    let e = -1;
    for (let i = 0; i < word.length; i++) {
      e = this.edge(node, word.charCodeAt(i) - 65);
      if (e < 0) return -1;
      node = this.edges[e] >>> 7;
    }
    return e;
  }

  has(word: string): boolean {
    if (word.length === 0) return false;
    const e = this.walk(word);
    return e >= 0 && (this.edges[e] & 32) !== 0;
  }

  /** Nœud atteint après un préfixe (0 si aucun prolongement, -1 si préfixe absent). */
  nodeAfter(prefix: string): number {
    if (prefix.length === 0) return ROOT;
    const e = this.walk(prefix);
    return e < 0 ? -1 : this.edges[e] >>> 7;
  }

  /** Énumère tous les mots (optionnellement d'une longueur donnée). */
  *words(length?: number): Generator<string> {
    const a = this.edges;
    const buf: number[] = [];
    function* rec(node: number): Generator<string> {
      for (let e = node; ; e++) {
        const v = a[e];
        buf.push(65 + (v & 31));
        if (v & 32 && (length === undefined || buf.length === length)) yield String.fromCharCode(...buf);
        const c = v >>> 7;
        if (c && (length === undefined || buf.length < length)) yield* rec(c);
        buf.pop();
        if (v & 64) break;
      }
    }
    yield* rec(ROOT);
  }
}
