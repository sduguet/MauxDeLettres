/** Explications pédagogiques d'un coup et classement des erreurs. */
import type { Dawg } from './dawg';
import { EXPENSIVE, LETTER_VALUES, RACK_SIZE } from './letters';
import { PREMIUMS, coordLabel, isBlankTile, moveCoord, placedTiles, type Move } from './board';
import { scoreMove, type FormedWord } from './validate';

export interface MoveInsight {
  coord: string;
  words: FormedWord[];
  tilesPlaced: number;
  bingo: boolean;
  /** Scrabble utilisant une lettre du plateau (7+1, 7+2…). */
  bingoThrough: boolean;
  wordMultipliers: { label: string; coord: string }[];
  heavyOnPremium: { letter: string; premium: string; coord: string; points: number }[];
  usesBlank: boolean;
  crossWords: number;
  reasons: string[];
}

const PREMIUM_NAMES: Record<string, string> = {
  MT: 'mot compte triple',
  MD: 'mot compte double',
  LT: 'lettre compte triple',
  LD: 'lettre compte double',
};

export function describeMove(dawg: Dawg, board: string, move: Move): MoveInsight {
  const res = scoreMove(dawg, board, move);
  const tiles = placedTiles(board, move);
  const bingo = tiles.length === RACK_SIZE;
  const bingoThrough = bingo && move.word.length > RACK_SIZE;
  const wordMultipliers: MoveInsight['wordMultipliers'] = [];
  const heavyOnPremium: MoveInsight['heavyOnPremium'] = [];
  for (const t of tiles) {
    const p = PREMIUMS[t.r * 15 + t.c];
    const coord = coordLabel(t.r, t.c, 'H');
    if (p === 'MT' || p === 'MD') wordMultipliers.push({ label: PREMIUM_NAMES[p], coord });
    if ((p === 'LT' || p === 'LD') && !t.blank && (LETTER_VALUES[t.letter] ?? 0) >= 4) {
      heavyOnPremium.push({ letter: t.letter, premium: PREMIUM_NAMES[p], coord, points: LETTER_VALUES[t.letter] * (p === 'LT' ? 3 : 2) });
    }
  }
  const crossWords = res.words.filter((w) => !w.main).length;
  const usesBlank = tiles.some((t) => t.blank);
  const reasons: string[] = [];
  if (bingo) {
    reasons.push(
      bingoThrough
        ? `Scrabble en ${move.word.length - (move.word.length - RACK_SIZE)}+${move.word.length - RACK_SIZE} : les 7 lettres du tirage s'appuient sur le plateau (+50 points de prime).`
        : 'Scrabble : les 7 lettres du tirage sont posées, prime de 50 points.',
    );
  }
  for (const m of wordMultipliers) reasons.push(`Atteint la case ${m.label} (${m.coord}).`);
  for (const h of heavyOnPremium) reasons.push(`Place le ${h.letter} sur une ${h.premium} (${h.coord}) : ${h.points} points pour cette lettre.`);
  if (crossWords > 0) {
    const others = res.words.filter((w) => !w.main).map((w) => w.word.toUpperCase());
    reasons.push(
      crossWords === 1
        ? `Raccord : forme aussi ${others[0]}.`
        : `Joue en parallèle : forme aussi ${others.join(', ')} (${crossWords} mots en plus).`,
    );
  }
  if (usesBlank && !bingo) reasons.push('Utilise un joker (lettre sans valeur).');
  if (reasons.length === 0) reasons.push('Le meilleur rapport entre lettres chères et cases bonus disponibles.');
  return {
    coord: moveCoord(move),
    words: res.words,
    tilesPlaced: tiles.length,
    bingo,
    bingoThrough,
    wordMultipliers,
    heavyOnPremium,
    usesBlank,
    crossWords,
    reasons,
  };
}

export type ErrorKind = 'scrabble' | 'caseChere' | 'motInconnu' | 'placement';

export const ERROR_LABELS: Record<ErrorKind, string> = {
  scrabble: 'Scrabble manqué',
  caseChere: 'Case chère ratée',
  motInconnu: 'Mot inconnu ou refusé',
  placement: 'Mauvais placement',
};

/**
 * Classe la perte de points d'un coup joué par rapport au top.
 * played = null si la joueuse a passé ou proposé un coup invalide.
 */
export function classifyLoss(
  dawg: Dawg,
  board: string,
  top: Move,
  played: Move | null,
  isCommon: (w: string) => boolean,
): ErrorKind | null {
  if (played && played.score >= top.score) return null;
  const topInfo = describeMove(dawg, board, top);
  if (topInfo.bingo && (!played || placedTiles(board, played).length < RACK_SIZE)) return 'scrabble';
  if (!played) return 'motInconnu';
  const sameLetters = sortedWord(played.word) === sortedWord(top.word);
  if (sameLetters) return 'placement';
  const playedInfo = describeMove(dawg, board, played);
  const topPremium = topInfo.wordMultipliers.length + topInfo.heavyOnPremium.length;
  const playedPremium = playedInfo.wordMultipliers.length + playedInfo.heavyOnPremium.length;
  if (topPremium > playedPremium) return 'caseChere';
  if (!isCommon(top.word.toUpperCase()) && played.score < top.score * 0.8) return 'motInconnu';
  return 'placement';
}

const sortedWord = (w: string) => [...w.toUpperCase()].sort().join('');

export function hasExpensive(rack: string): boolean {
  return [...rack].some((c) => EXPENSIVE.has(c));
}

export function blankCount(word: string): number {
  return [...word].filter(isBlankTile).length;
}
