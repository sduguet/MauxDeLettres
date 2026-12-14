/** Enregistre les conséquences pédagogiques d'un coup joué : faiblesses, scrabbles, carnet, calibration. */
import type { RoundResult } from '../components/MoveRound';
import { classifyLoss, type ErrorKind } from '../engine/analysis';
import { placedTiles, type Move } from '../engine/board';
import { EXPENSIVE, RACK_SIZE } from '../engine/letters';
import { getLexicon } from './dictionary';
import { useProgress } from '../store/progress';
import { useNotebook, type NoteSource } from '../store/notebook';

export interface MoveOutcome {
  pct: number;
  loss: number;
  kind: ErrorKind | null;
  topIsBingo: boolean;
  foundBingo: boolean;
}

export function recordMoveOutcome(board: string, rack: string, moves: Move[], r: RoundResult, source: NoteSource): MoveOutcome {
  const top = moves[0];
  const lex = getLexicon();
  const pct = top ? Math.min(100, Math.round((r.score / top.score) * 100)) : 0;
  const loss = top ? Math.max(0, top.score - r.score) : 0;
  const played = r.invalidWord || r.revealed ? null : r.move;
  const topTiles = top ? placedTiles(board, top) : [];
  const topIsBingo = topTiles.length === RACK_SIZE;
  // Passe ou solution révélée : rien ne dit pourquoi le coup a échappé, sauf un scrabble manqué.
  const gaveUp = !r.invalidWord && !played;
  const kind: ErrorKind | null = !top
    ? null
    : gaveUp
      ? topIsBingo
        ? 'scrabble'
        : null
      : classifyLoss(lex.dawg, board, top, r.invalidWord ? null : played, (w) => lex.isCommon(w));
  const prog = useProgress.getState();
  const foundBingo = !!played && placedTiles(board, played).length === RACK_SIZE;
  if (kind && loss > 0) {
    const letter = topTiles.find((t) => !t.blank && EXPENSIVE.has(t.letter))?.letter;
    prog.addWeakness({ kind: r.invalidWord ? 'motInconnu' : kind, weight: loss, letter });
  }
  if (topIsBingo) {
    const type = rack.includes('?') ? 'joker' : top.word.length > RACK_SIZE ? 'septPlusUn' : 'sec';
    prog.addBingo({ type, found: foundBingo });
  }
  if (r.sure !== null) prog.addCalibration({ sure: r.sure, correct: pct >= 100 });
  const nb = useNotebook.getState();
  if (r.invalidWord) for (const w of r.invalidWord.split(', ')) nb.add(w, source, { trap: true, tags: ['piège'] });
  if (r.sure === false && pct >= 100 && top) nb.add(top.word.toUpperCase(), source, { tags: ['au bluff'], context: { board, rack } });
  return { pct, loss, kind, topIsBingo, foundBingo };
}
