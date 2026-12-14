/**
 * Évaluation stratégique (Classique) : valeur du reliquat, ouverture de cases chères, échange.
 * Heuristique pédagogique, inspirée des tables de reliquat usuelles, pas un moteur de simulation.
 */
import type { Dawg } from './dawg';
import { VOWELS } from './letters';
import { PREMIUMS, SIZE, applyMove, placedTiles, rackLettersUsed, removeFromRack, type Move } from './board';

const LEAVE_BASE: Record<string, number> = {
  '?': 24, S: 8, E: 4, R: 3, X: 3, N: 2, T: 2, L: 1.5, I: 1, A: 1, Z: 1.5, D: 0.5, C: 0.5, M: 0.5, P: 0, O: -0.5,
  U: -1.5, H: -1, B: -2, F: -2, G: -2, J: -2.5, K: -4, Y: -3, V: -4.5, W: -6, Q: -7,
};

export function leaveValue(leave: string): number {
  if (!leave) return 0;
  let v = 0;
  const counts = new Map<string, number>();
  for (const ch of leave) {
    const n = (counts.get(ch) ?? 0) + 1;
    counts.set(ch, n);
    v += LEAVE_BASE[ch] ?? 0;
    if (n >= 2 && ch !== '?') v -= ch === 'E' ? 1.5 * (n - 1) : 3 * (n - 1);
  }
  if (leave.includes('Q') && !leave.includes('U') && !leave.includes('?')) v -= 4;
  const real = [...leave].filter((c) => c !== '?');
  const vowels = real.filter((c) => VOWELS.has(c)).length;
  const cons = real.length - vowels;
  if (real.length >= 2) {
    if (vowels === 0) v -= 2 + real.length;
    if (cons === 0) v -= 3 + real.length;
    const imbalance = Math.abs(vowels - cons) - 1;
    if (imbalance > 0) v -= imbalance * 1.5;
  }
  return Math.round(v * 10) / 10;
}

/** Cases « mot compte triple » devenues accessibles (adjacentes à une lettre) après le coup. */
export function openedTripleWords(board: string, move: Move): number {
  const after = applyMove(board, move);
  const near = (b: string, i: number) => {
    const r = Math.floor(i / SIZE);
    const c = i % SIZE;
    for (let d = 1; d <= 2; d++) {
      for (const [dr, dc] of [[-d, 0], [d, 0], [0, -d], [0, d]]) {
        const rr = r + dr;
        const cc = c + dc;
        if (rr >= 0 && cc >= 0 && rr < SIZE && cc < SIZE && b[rr * SIZE + cc] !== '.') return true;
      }
    }
    return false;
  };
  let n = 0;
  PREMIUMS.forEach((p, i) => {
    if (p === 'MT' && after[i] === '.' && near(after, i) && !near(board, i)) n++;
  });
  return n;
}

export interface StrategicOption {
  kind: 'coup' | 'echange';
  move?: Move;
  /** Lettres échangées (pour un échange). */
  exchange?: string;
  score: number;
  leave: string;
  leaveValue: number;
  opened: number;
  equity: number;
}

export function evaluateMove(board: string, rack: string, move: Move): StrategicOption {
  const leave = removeFromRack(rack, rackLettersUsed(board, move)) ?? '';
  const lv = leaveValue(leave);
  const opened = openedTripleWords(board, move);
  return { kind: 'coup', move, score: move.score, leave, leaveValue: lv, opened, equity: move.score + lv - opened * 6 };
}

/** Meilleur échange : garder le sous-ensemble du tirage ayant la meilleure valeur de reliquat. */
export function bestExchange(rack: string): StrategicOption {
  const letters = rack.split('');
  let best = { keep: '', value: -Infinity };
  const n = letters.length;
  for (let mask = 0; mask < 1 << n; mask++) {
    if (mask === (1 << n) - 1) continue; // il faut échanger au moins une lettre
    let keep = '';
    for (let i = 0; i < n; i++) if (mask & (1 << i)) keep += letters[i];
    const value = leaveValue(keep);
    if (value > best.value) best = { keep, value };
  }
  const exchange = removeFromRack(rack, best.keep.split('')) ?? rack;
  // Un échange coûte un tour : pénalité forfaitaire, compensée par un bon reliquat.
  return { kind: 'echange', exchange, score: 0, leave: best.keep, leaveValue: best.value, opened: 0, equity: best.value + 8 };
}

export function explainOption(o: StrategicOption, board: string): string[] {
  const out: string[] = [];
  if (o.kind === 'echange') {
    out.push(`Échanger ${o.exchange} et garder ${o.leave || 'rien'} : on renonce aux points de ce tour pour repartir avec un meilleur tirage.`);
  } else if (o.move) {
    const tiles = placedTiles(board, o.move);
    out.push(`${o.score} points en posant ${tiles.length} lettre${tiles.length > 1 ? 's' : ''}.`);
  }
  if (o.leave) {
    const q = o.leaveValue >= 6 ? 'excellent' : o.leaveValue >= 2 ? 'bon' : o.leaveValue >= -2 ? 'correct' : o.leaveValue >= -6 ? 'médiocre' : 'mauvais';
    out.push(`Reliquat ${o.leave} : ${q} (${o.leaveValue > 0 ? '+' : ''}${o.leaveValue}).`);
  } else if (o.kind === 'coup') out.push('Vide le chevalet.');
  if (o.opened > 0) out.push(`Ouvre ${o.opened} case${o.opened > 1 ? 's' : ''} mot compte triple à l'adversaire.`);
  return out;
}

/** `bagCount` : lettres restant dans le sac ; l'échange n'est permis que s'il en reste au moins 7. */
export function buildStrategicChoices(_dawg: Dawg, board: string, rack: string, moves: Move[], bagCount = 100): StrategicOption[] {
  const evaluated = moves.slice(0, 400).map((m) => evaluateMove(board, rack, m));
  const byScore = evaluated[0];
  const byEquity = [...evaluated].sort((a, b) => b.equity - a.equity)[0];
  const safe = [...evaluated].filter((o) => o.opened === 0).sort((a, b) => b.equity - a.equity)[0];
  const greedyLeave = [...evaluated].sort((a, b) => b.leaveValue - a.leaveValue || b.score - a.score)[0];
  const exch = bagCount >= 7 ? bestExchange(rack) : undefined;
  const options: StrategicOption[] = [];
  const add = (o?: StrategicOption) => {
    if (!o) return;
    if (options.some((x) => x.kind === o.kind && x.move?.word === o.move?.word && x.move?.row === o.move?.row && x.move?.col === o.move?.col && x.exchange === o.exchange)) return;
    options.push(o);
  };
  add(byEquity);
  add(byScore);
  add(safe);
  add(exch);
  add(greedyLeave);
  return options.slice(0, 4);
}
