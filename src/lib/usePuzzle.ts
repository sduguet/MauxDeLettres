/** Puzzle du jour : contenu programmé dans l'Atelier, sinon généré (déterministe) et mis en cache. */
import { useEffect, useState } from 'react';
import { engine } from './dictionary';
import { today, parseKey } from './dates';
import { useDaily, dailyPuzzleId } from '../store/daily';
import { useContent, allPuzzles } from '../store/content';
import { useSettings } from '../store/settings';
import { useProgress, levelForRating } from '../store/progress';
import { themeForDay, type Level, type Puzzle } from '../engine/puzzles';

export function useSuggestedLevel(): Level {
  const fixed = useSettings((s) => s.fixedLevel);
  const rating = useProgress((s) => s.rating);
  return fixed ?? levelForRating(rating);
}

/** Niveau du puzzle du jour : choix du jour, sinon niveau suggéré. */
export function useTodayLevel(): Level {
  const suggested = useSuggestedLevel();
  const todayLevel = useDaily((s) => s.todayLevel);
  return todayLevel && todayLevel.date === today() ? todayLevel.level : suggested;
}

const inflight = new Map<string, Promise<Puzzle>>();

/** Charge (ou génère une seule fois, même si deux écrans le demandent en même temps) le puzzle d'un jour. */
export function loadPuzzle(date: string, level: Level): Promise<Puzzle> {
  const id = dailyPuzzleId(date, level);
  const cached = useDaily.getState().puzzles[id];
  if (cached) return Promise.resolve(cached);
  let p = inflight.get(id);
  if (!p) {
    p = generatePuzzle(id, date, level).finally(() => inflight.delete(id));
    inflight.set(id, p);
  }
  return p;
}

async function generatePuzzle(id: string, date: string, level: Level): Promise<Puzzle> {
  const custom = allPuzzles(useContent.getState()).find((p) => p.date === date);
  let puzzle: Puzzle;
  if (custom) {
    const res = await engine('analysePosition', custom.board, custom.rack);
    if (!res.metrics) throw new Error('Ce puzzle programmé n’a aucun coup possible.');
    puzzle = { id, board: custom.board, rack: custom.rack, level, moveNumber: 0, moves: res.moves, metrics: res.metrics };
  } else {
    const theme = themeForDay(parseKey(date).getDay());
    puzzle = await engine('puzzle', `${date}:${level}`, level, theme === 'dimanche' ? undefined : theme);
    puzzle = { ...puzzle, id };
  }
  useDaily.getState().storePuzzle(puzzle);
  return puzzle;
}

export function usePuzzle(date: string, level: Level | null) {
  const id = level ? dailyPuzzleId(date, level) : null;
  const cached = useDaily((s) => (id ? s.puzzles[id] : undefined));
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!level || cached) return;
    let alive = true;
    setError(null);
    loadPuzzle(date, level).catch((e) => alive && setError(e instanceof Error ? e.message : String(e)));
    return () => {
      alive = false;
    };
  }, [date, level, cached]);
  return { puzzle: cached ?? null, error };
}
