/// <reference lib="webworker" />
/**
 * Worker de calcul : génération de coups et de positions, hors du fil principal.
 */
import { Dawg } from '../engine/dawg';
import { Lexicon } from '../engine/lexicon';
import { generateMoves } from '../engine/movegen';
import {
  dedupeMoves, generateClassique, generateDuplicateGame, generateHotSpots, generatePuzzle, measure,
} from '../engine/puzzles';
import type { Move } from '../engine/board';

let lex: Lexicon | null = null;

const api = {
  moves(board: string, rack: string, limit = 60): Move[] {
    return dedupeMoves(generateMoves(lex!.dawg, board, rack)).slice(0, limit);
  },
  puzzle: (seed: string, level: Parameters<typeof generatePuzzle>[2], theme?: Parameters<typeof generatePuzzle>[3]) =>
    generatePuzzle(lex!, seed, level, theme),
  hotSpots: (seed: string) => generateHotSpots(lex!, seed),
  classique: (seed: string) => generateClassique(lex!, seed),
  duplicate: (seed: string, steps: number, skip = 0) => generateDuplicateGame(lex!, seed, steps, skip),
  /** Coups et difficulté d'une position saisie (atelier). */
  analysePosition(board: string, rack: string) {
    const moves = dedupeMoves(generateMoves(lex!.dawg, board, rack));
    return { moves: moves.slice(0, 60), metrics: moves.length ? measure(lex!, board, moves) : null };
  },
};

export type EngineApi = typeof api;

self.onmessage = (e: MessageEvent) => {
  const msg = e.data;
  if (msg.type === 'init') {
    lex = new Lexicon(new Dawg(new Uint32Array(msg.dawg)), msg.frequent, msg.entrants, msg.sortants);
    (self as unknown as Worker).postMessage({ type: 'ready' });
    return;
  }
  const { id, fn, args } = msg as { id: number; fn: keyof EngineApi; args: unknown[] };
  try {
    if (!lex) throw new Error('Dictionnaire non chargé');
    const result = (api[fn] as (...a: unknown[]) => unknown)(...args);
    (self as unknown as Worker).postMessage({ id, result });
  } catch (err) {
    (self as unknown as Worker).postMessage({ id, error: err instanceof Error ? err.message : String(err) });
  }
};
