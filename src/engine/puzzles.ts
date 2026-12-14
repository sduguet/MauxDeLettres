/**
 * Génération de positions : puzzle quotidien (niveaux, thèmes), cases chaudes, Classique, parties.
 * Tout est déterministe à partir d'une graine : même date → même puzzle.
 */
import { EMPTY_BOARD, applyMove, moveCells, placedTiles, rackLettersUsed, removeFromRack, type Move } from './board';
import { bagMinusBoard, drawDuplicate, drawN, fullBag } from './bag';
import { generateMoves } from './movegen';
import type { Lexicon } from './lexicon';
import { makeRng, type Rng } from './rng';
import { describeMove } from './analysis';
import { EXPENSIVE, LETTER_VALUES } from './letters';
import { buildStrategicChoices, type StrategicOption } from './strategy';

export type Level = 'initie' | 'club' | 'serie';
export type ThemeId = 'scrabbles' | 'casesCheres' | 'raccords' | 'lettresCheres' | 'petitsMots' | 'joker' | 'dimanche';

export const LEVEL_LABELS: Record<Level, string> = { initie: 'Initié', club: 'Club', serie: 'Série' };

export const THEMES: Record<ThemeId, { label: string; description: string }> = {
  scrabbles: { label: 'Scrabbles secs', description: 'Le top est un scrabble : cherchez le mot de sept lettres.' },
  casesCheres: { label: 'Cases chères', description: 'Le top passe par une case mot compte double ou triple, ou place une lettre chère sur une case lettre.' },
  raccords: { label: 'Raccords', description: 'Le top forme plusieurs mots à la fois : regardez les rallonges.' },
  lettresCheres: { label: 'Lettres chères', description: 'Le tirage contient une lettre chère (J, K, Q, W, X, Y, Z) : placez-la au mieux.' },
  petitsMots: { label: 'Petits mots, gros points', description: 'Le top est un mot court bien placé.' },
  joker: { label: 'Le joker', description: 'Le tirage contient un joker : il vaut de l’or.' },
  dimanche: { label: 'Grand puzzle du dimanche', description: 'Cinq coups enchaînés, avec corrigé commenté.' },
};

/** Thème du jour selon le jour de la semaine (0 = dimanche). */
export function themeForDay(day: number): ThemeId {
  return (['dimanche', 'scrabbles', 'casesCheres', 'raccords', 'petitsMots', 'lettresCheres', 'joker'] as ThemeId[])[day];
}

export interface GamePosition {
  board: string;
  bag: string[];
  leave: string;
  moveNumber: number;
  history: Move[];
}

/** Simule une partie de Duplicate (on joue le top à chaque coup) et renvoie toutes les positions. */
export function simulateGame(lex: Lexicon, rng: Rng, maxMoves: number, start?: GamePosition): { positions: GamePosition[]; racks: string[] } {
  let board = start?.board ?? EMPTY_BOARD;
  let bag = start?.bag ?? fullBag();
  let leave = start?.leave ?? '';
  let moveNumber = start?.moveNumber ?? 1;
  const history: Move[] = [...(start?.history ?? [])];
  const positions: GamePosition[] = [];
  const racks: string[] = [];
  for (let i = 0; i < maxMoves; i++) {
    positions.push({ board, bag: [...bag], leave, moveNumber, history: [...history] });
    const d = drawDuplicate(rng, bag, leave, moveNumber);
    if (!d) break;
    racks.push(d.rack);
    const moves = generateMoves(lex.dawg, board, d.rack);
    if (!moves.length) break;
    // Un peu de variété : parfois le 2ᵉ ou 3ᵉ meilleur coup, pour diversifier les grilles.
    const pickIdx = moves.length > 3 && rng() < 0.25 ? 1 + Math.floor(rng() * 2) : 0;
    const m = moves[pickIdx];
    const rest = removeFromRack(d.rack, rackLettersUsed(board, m)) ?? '';
    board = applyMove(board, m);
    history.push(m);
    bag = d.bag;
    leave = rest;
    moveNumber++;
  }
  return { positions, racks };
}

export interface PuzzleMetrics {
  topScore: number;
  bingo: boolean;
  bingoThrough: boolean;
  topCommon: boolean;
  nearCount: number;
  crossWords: number;
  topLength: number;
  usesWordMult: boolean;
  heavyPremium: boolean;
  rating: number;
}

export function measure(lex: Lexicon, board: string, moves: Move[]): PuzzleMetrics {
  const top = moves[0];
  const info = describeMove(lex.dawg, board, top);
  const word = top.word.toUpperCase();
  const topCommon = lex.isCommon(word);
  const nearCount = moves.filter((m) => m.score >= top.score * 0.9).length;
  let rating = 1000;
  if (info.bingo) rating += 200;
  if (info.bingoThrough) rating += 100;
  if (!topCommon) rating += 250;
  if (nearCount <= 1) rating += 100;
  if (nearCount >= 4) rating -= 120;
  if (info.crossWords >= 2) rating += 100;
  if (word.length <= 3) rating -= 50;
  return {
    topScore: top.score,
    bingo: info.bingo,
    bingoThrough: info.bingoThrough,
    topCommon,
    nearCount,
    crossWords: info.crossWords,
    topLength: word.length,
    usesWordMult: info.wordMultipliers.length > 0,
    heavyPremium: info.heavyOnPremium.length > 0,
    rating,
  };
}

function fitsLevel(m: PuzzleMetrics, level: Level): boolean {
  switch (level) {
    case 'initie':
      return (m.topCommon || m.nearCount >= 3) && m.rating <= 1250 && !m.bingoThrough;
    case 'club':
      return m.rating >= 1050 && m.rating <= 1450;
    case 'serie':
      return m.rating >= 1300;
  }
}

function fitsTheme(m: PuzzleMetrics, theme: ThemeId | undefined, rack: string, top: Move, board: string): boolean {
  if (!theme || theme === 'dimanche') return true;
  switch (theme) {
    case 'scrabbles':
      // « Sec » : sans joker.
      return m.bingo && !rack.includes('?');
    case 'casesCheres':
      return m.usesWordMult || m.heavyPremium;
    case 'raccords':
      return m.crossWords >= 1;
    case 'lettresCheres':
      return placedTiles(board, top).some((t) => !t.blank && EXPENSIVE.has(t.letter)) && [...rack].some((c) => EXPENSIVE.has(c));
    case 'petitsMots':
      return m.topLength <= 4 && m.topScore >= 25;
    case 'joker':
      return rack.includes('?');
  }
}

export interface Puzzle {
  id: string;
  board: string;
  rack: string;
  level: Level;
  theme?: ThemeId;
  moveNumber: number;
  /** Les meilleurs coups (au plus 60), triés. */
  moves: Move[];
  metrics: PuzzleMetrics;
  /** Dernier coup joué avant la position (pour le surligner). */
  lastMove?: Move;
}

export function generatePuzzle(lex: Lexicon, seed: string, level: Level, theme?: ThemeId): Puzzle {
  const rng = makeRng(seed);
  let fallback: Puzzle | null = null;
  let fallbackScore = -Infinity;
  for (let game = 0; game < 8; game++) {
    const { positions } = simulateGame(lex, rng, 4 + Math.floor(rng() * 10));
    // On essaie plusieurs tirages sur les dernières positions de la partie.
    const candidates = positions.slice(Math.max(1, positions.length - 4));
    for (const pos of candidates) {
      for (let k = 0; k < 4; k++) {
        let rack: string;
        if (theme === 'joker' && k < 3) {
          const bag = pos.bag.filter((c) => c !== '?');
          const hasBlank = pos.bag.includes('?') || pos.leave.includes('?');
          if (!hasBlank) break;
          // On garde tout le reliquat et on y ajoute le joker du sac (le reliquat compte au plus 6 lettres).
          const leave = pos.leave.includes('?') ? pos.leave : pos.leave + '?';
          if (leave.length > 7) continue;
          rack = leave + drawN(rng, bag, 7 - leave.length).rack;
        } else {
          const d = drawDuplicate(rng, pos.bag, pos.leave, pos.moveNumber);
          if (!d) continue;
          rack = d.rack;
        }
        const moves = generateMoves(lex.dawg, pos.board, rack);
        if (!moves.length) continue;
        const metrics = measure(lex, pos.board, moves);
        const puzzle: Puzzle = {
          id: seed,
          board: pos.board,
          rack,
          level,
          theme,
          moveNumber: pos.moveNumber,
          moves: dedupeMoves(moves).slice(0, 60),
          metrics,
          lastMove: pos.history[pos.history.length - 1],
        };
        const lv = fitsLevel(metrics, level);
        const th = fitsTheme(metrics, theme, rack, moves[0], pos.board);
        if (lv && th) return puzzle;
        const score = (th ? 2 : 0) + (lv ? 1 : 0) - Math.abs(metrics.rating - ({ initie: 1000, club: 1250, serie: 1500 } as const)[level]) / 1000;
        if (score > fallbackScore) {
          fallback = puzzle;
          fallbackScore = score;
        }
      }
    }
  }
  return fallback!;
}

/** Dédoublonne les coups identiques (même mot, même place) en gardant le meilleur score (jokers). */
export function dedupeMoves(moves: Move[]): Move[] {
  const seen = new Set<string>();
  const out: Move[] = [];
  for (const m of moves) {
    const key = `${m.dir}${m.row},${m.col}:${m.word.toUpperCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(m);
  }
  return out;
}

// ---------- Cases chaudes ----------

export interface HotSpotPuzzle {
  board: string;
  rack: string;
  /** Les trois emplacements rentables : cases posées et coup représentatif. */
  zones: { cells: number[]; move: Move }[];
}

export function generateHotSpots(lex: Lexicon, seed: string): HotSpotPuzzle {
  const rng = makeRng(seed);
  for (let attempt = 0; attempt < 10; attempt++) {
    const { positions } = simulateGame(lex, rng, 5 + Math.floor(rng() * 8));
    const pos = positions[positions.length - 1];
    const d = drawDuplicate(rng, pos.bag, pos.leave, pos.moveNumber);
    if (!d) continue;
    const moves = generateMoves(lex.dawg, pos.board, d.rack);
    const zones: HotSpotPuzzle['zones'] = [];
    const used = new Set<number>();
    for (const m of moves) {
      const cells = moveCells(m).filter((i) => pos.board[i] === '.');
      if (cells.some((c) => used.has(c))) continue;
      // Zones suffisamment éloignées les unes des autres.
      if (zones.some((z) => z.cells.some((a) => cells.some((b) => Math.abs((a % 15) - (b % 15)) + Math.abs(Math.floor(a / 15) - Math.floor(b / 15)) <= 1)))) continue;
      zones.push({ cells, move: m });
      cells.forEach((c) => used.add(c));
      if (zones.length === 3) break;
    }
    if (zones.length === 3) return { board: pos.board, rack: d.rack, zones };
  }
  throw new Error('Impossible de générer une grille de cases chaudes');
}

// ---------- Classique ----------

export interface ClassiquePuzzle {
  board: string;
  rack: string;
  options: StrategicOption[];
  bestIndex: number;
  scores: { me: number; opponent: number };
  bagCount: number;
}

export function generateClassique(lex: Lexicon, seed: string): ClassiquePuzzle {
  const rng = makeRng(seed);
  for (let attempt = 0; attempt < 12; attempt++) {
    const { positions } = simulateGame(lex, rng, 4 + Math.floor(rng() * 8));
    const pos = positions[positions.length - 1];
    // En Classique, le tirage n'est pas contrôlé : il peut être déséquilibré.
    const bag = bagMinusBoard(pos.board);
    const d = drawN(rng, bag, 7);
    const moves = dedupeMoves(generateMoves(lex.dawg, pos.board, d.rack));
    if (moves.length < 5) continue;
    const options = buildStrategicChoices(lex.dawg, pos.board, d.rack, moves, d.bag.length);
    if (options.length < 3) continue;
    let bestIndex = 0;
    options.forEach((o, i) => {
      if (o.equity > options[bestIndex].equity) bestIndex = i;
    });
    // On veut un vrai dilemme : le meilleur stratégique n'est pas toujours le plus gros score.
    const topScore = Math.max(...options.map((o) => o.score));
    if (options[bestIndex].score === topScore && rng() < 0.6) continue;
    const shuffled = options
      .map((o, i) => ({ o, i, k: rng() }))
      .sort((a, b) => a.k - b.k);
    const ordered = shuffled.map((x) => x.o);
    const total = pos.history.reduce((s, m) => s + m.score, 0);
    const me = Math.round(total * (0.45 + rng() * 0.1));
    return {
      board: pos.board,
      rack: d.rack,
      options: ordered,
      bestIndex: shuffled.findIndex((x) => x.i === bestIndex),
      scores: { me, opponent: total - me },
      bagCount: d.bag.length - 7,
    };
  }
  throw new Error('Impossible de générer un puzzle de Classique');
}

export const rackValue = (rack: string) => [...rack].reduce((s, c) => s + (LETTER_VALUES[c] ?? 0), 0);

// ---------- Parties de Duplicate (express, dimanche) ----------

export interface DuplicateStep {
  board: string;
  rack: string;
  moveNumber: number;
  /** Meilleurs coups dédoublonnés (au plus 40). Le premier est le top, joué ensuite. */
  moves: Move[];
}

/**
 * Prépare une partie complète : en Duplicate, la suite des tirages ne dépend que des tops joués,
 * donc toute la partie peut être calculée à l'avance.
 * skip = nombre de coups joués automatiquement avant la première étape (grand puzzle du dimanche).
 */
export function generateDuplicateGame(lex: Lexicon, seed: string, steps: number, skip = 0): DuplicateStep[] {
  const rng = makeRng(seed);
  let board = EMPTY_BOARD;
  let bag = fullBag();
  let leave = '';
  let moveNumber = 1;
  const out: DuplicateStep[] = [];
  while (out.length < steps) {
    const d = drawDuplicate(rng, bag, leave, moveNumber);
    if (!d) break;
    const moves = dedupeMoves(generateMoves(lex.dawg, board, d.rack));
    if (!moves.length) break;
    if (moveNumber > skip) out.push({ board, rack: d.rack, moveNumber, moves: moves.slice(0, 40) });
    const top = moves[0];
    leave = removeFromRack(d.rack, rackLettersUsed(board, top)) ?? '';
    board = applyMove(board, top);
    bag = d.bag;
    moveNumber++;
  }
  return out;
}
