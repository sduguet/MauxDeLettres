/**
 * Historique des résultats : puzzles, parties, exercices, erreurs typées, niveau (type Elo), calibration.
 */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Level, ThemeId } from '../engine/puzzles';
import type { ErrorKind } from '../engine/analysis';
import type { TrapKind } from '../engine/traps';
import { today } from '../lib/dates';

export type ExerciseKind =
  | 'tirages' | 'raccords' | 'validite' | 'casesChaudes' | 'analyse' | 'classique'
  | 'paliers' | 'semaineOds' | 'revision' | 'duplicate' | 'dimanche' | 'puzzle';

export interface PuzzleRecord {
  date: string;
  kind: 'daily' | 'dimanche' | 'perso';
  level: Level;
  theme?: ThemeId;
  pct: number;
  score: number;
  top: number;
  played: string;
  topWord: string;
  hints: number;
  revealed: boolean;
  rating: number;
  /** Clé du puzzle (rejouer le corrigé). */
  puzzleId: string;
}

export interface DuplicateRecord {
  date: string;
  moves: number;
  total: number;
  top: number;
  pct: number;
  losses: Partial<Record<ErrorKind | 'autre', { points: number; count: number }>>;
  tops: number;
  bingosFound: number;
  bingosTotal: number;
  kind: 'express' | 'dimanche';
}

export interface ExerciseLog {
  date: string;
  kind: ExerciseKind;
  correct: number;
  total: number;
  ms?: number;
  detail?: string;
}

/** Événements fins qui nourrissent le profil de faiblesses. */
export type WeaknessKind = ErrorKind | `piege:${TrapKind}` | 'raccord' | 'benjamin' | 'anagramme' | 'septPlusUn' | 'casesChaudes' | 'strategie';

export interface WeaknessEvent {
  date: string;
  kind: WeaknessKind;
  /** Points perdus, ou 1 pour une erreur d'exercice de mots. */
  weight: number;
  /** Lettre chère concernée, pour le profil (« scrabbles avec un W »). */
  letter?: string;
}

export interface BingoEvent {
  date: string;
  type: 'sec' | 'septPlusUn' | 'joker';
  found: boolean;
}

export interface CalibrationEvent {
  date: string;
  sure: boolean;
  correct: boolean;
}

interface ProgressState {
  puzzles: PuzzleRecord[];
  duplicates: DuplicateRecord[];
  exercises: ExerciseLog[];
  weaknesses: WeaknessEvent[];
  bingos: BingoEvent[];
  anagramSpeed: { date: string; secondsPerWord: number }[];
  calibration: CalibrationEvent[];
  rating: number;
  ratingHistory: { date: string; rating: number }[];
  milestones: Record<string, string>;
  analyseHistory: string[];
  tiragesCursor: Record<string, number>;
  lastExerciseResults: Partial<Record<ExerciseKind, string>>;
  /** Propositions invalides mais plausibles, reprises comme pièges en Validité éclair. */
  personalTraps: string[];

  addPuzzle: (r: PuzzleRecord) => void;
  addDuplicate: (r: DuplicateRecord) => void;
  logExercise: (l: Omit<ExerciseLog, 'date'>, summary?: string) => void;
  addWeakness: (w: Omit<WeaknessEvent, 'date'>) => void;
  addBingo: (b: Omit<BingoEvent, 'date'>) => void;
  addAnagramSpeed: (secondsPerWord: number) => void;
  addCalibration: (c: Omit<CalibrationEvent, 'date'>) => void;
  updateRating: (puzzleRating: number, pct: number) => void;
  setMilestone: (id: string) => void;
  pushAnalyse: (rack: string) => void;
  setCursor: (mode: string, value: number) => void;
  addPersonalTraps: (words: string[]) => void;
}

const cap = <T,>(arr: T[], n = 600) => (arr.length > n ? arr.slice(arr.length - n) : arr);

export function levelForRating(r: number): Level {
  return r < 1300 ? 'initie' : r < 1700 ? 'club' : 'serie';
}

/** Difficulté d'un puzzle sur l'échelle du niveau (l'indice brut du moteur est décalé). */
export const puzzleDifficulty = (raw: number) => raw + 200;

export const useProgress = create<ProgressState>()(
  persist(
    (set) => ({
      puzzles: [],
      duplicates: [],
      exercises: [],
      weaknesses: [],
      bingos: [],
      anagramSpeed: [],
      calibration: [],
      rating: 1350,
      ratingHistory: [],
      milestones: {},
      analyseHistory: [],
      tiragesCursor: {},
      lastExerciseResults: {},
      personalTraps: [],

      addPuzzle: (r) => set((s) => ({ puzzles: cap([...s.puzzles, r], 400) })),
      addDuplicate: (r) => set((s) => ({ duplicates: cap([...s.duplicates, r], 200) })),
      logExercise: (l, summary) =>
        set((s) => ({
          exercises: cap([...s.exercises, { ...l, date: today() }], 1500),
          lastExerciseResults: summary ? { ...s.lastExerciseResults, [l.kind]: `${today()}|${summary}` } : s.lastExerciseResults,
        })),
      addWeakness: (w) => set((s) => ({ weaknesses: cap([...s.weaknesses, { ...w, date: today() }], 1500) })),
      addBingo: (b) => set((s) => ({ bingos: cap([...s.bingos, { ...b, date: today() }], 1500) })),
      addAnagramSpeed: (secondsPerWord) =>
        set((s) => ({ anagramSpeed: cap([...s.anagramSpeed, { date: today(), secondsPerWord }], 800) })),
      addCalibration: (c) => set((s) => ({ calibration: cap([...s.calibration, { ...c, date: today() }], 1500) })),
      updateRating: (puzzleRating, pct) =>
        set((s) => {
          const expected = 1 / (1 + 10 ** ((puzzleRating - s.rating) / 400));
          const result = pct >= 90 ? 1 : pct < 60 ? 0 : (pct - 60) / 30;
          const rating = Math.round(Math.max(800, Math.min(2200, s.rating + 40 * (result - expected))));
          return { rating, ratingHistory: cap([...s.ratingHistory, { date: today(), rating }], 400) };
        }),
      setMilestone: (id) => set((s) => (s.milestones[id] ? s : { milestones: { ...s.milestones, [id]: today() } })),
      pushAnalyse: (rack) => set((s) => ({ analyseHistory: [rack, ...s.analyseHistory.filter((r) => r !== rack)].slice(0, 10) })),
      setCursor: (mode, value) => set((s) => ({ tiragesCursor: { ...s.tiragesCursor, [mode]: value } })),
      addPersonalTraps: (words) =>
        set((s) => ({ personalTraps: cap([...s.personalTraps.filter((w) => !words.includes(w)), ...words], 200) })),
    }),
    { name: 'mdl-progress', version: 1 },
  ),
);
