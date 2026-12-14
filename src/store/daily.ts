/**
 * Contenu du jour : puzzles générés (mis en cache), essais notés, séance du jour, maîtrise des paliers.
 */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Move } from '../engine/board';
import type { Level, Puzzle } from '../engine/puzzles';
import { addDays, today } from '../lib/dates';

export interface PuzzleAttempt {
  puzzleId: string;
  date: string;
  level: Level;
  move: Move | null;
  score: number;
  pct: number;
  hints: number;
  revealed: boolean;
  invalidWord?: string;
}

export interface SeanceStep {
  id: string;
  exercise: 'revision' | 'tirages' | 'raccords' | 'validite' | 'casesChaudes' | 'classique' | 'paliers' | 'duplicate';
  label: string;
  minutes: number;
  reason: string;
  /** Paramètre de l'exercice (mode de tirage, etc.). */
  param?: string;
  items: number;
}

export interface Seance {
  date: string;
  steps: SeanceStep[];
  done: { id: string; correct: number; total: number; summary: string }[];
  finished: boolean;
  short: boolean;
}

interface DailyState {
  /** Puzzles générés, clé = puzzleId. */
  puzzles: Record<string, Puzzle>;
  /** Premier essai noté de chaque puzzle. */
  attempts: Record<string, PuzzleAttempt>;
  seance: Seance | null;
  /** Dernier exercice ciblé proposé par la séance (pour varier d'un jour à l'autre). */
  lastSeanceFocus: { date: string; exercise: string } | null;
  /** Maîtrise des paliers : palier → mot → série de réussites à des jours différents. */
  mastery: Record<string, Record<string, { streak: number; last: string }>>;
  odsWeekStart: string | null;
  todayLevel: { date: string; level: Level } | null;
  setTodayLevel: (level: Level) => void;
  storePuzzle: (p: Puzzle) => void;
  storeAttempt: (a: PuzzleAttempt) => void;
  setSeance: (s: Seance | null) => void;
  completeStep: (id: string, correct: number, total: number, summary: string) => void;
  recordMastery: (palier: string, word: string, ok: boolean) => void;
  startOdsWeek: (day?: string) => void;
}

export const dailyPuzzleId = (date: string, level: Level) => `jour:${date}:${level}`;

export const useDaily = create<DailyState>()(
  persist(
    (set) => ({
      puzzles: {},
      attempts: {},
      seance: null,
      lastSeanceFocus: null,
      mastery: {},
      odsWeekStart: null,
      todayLevel: null,
      setTodayLevel: (level) => set({ todayLevel: { date: today(), level } }),
      storePuzzle: (p) =>
        set((s) => {
          const puzzles = { ...s.puzzles, [p.id]: p };
          // On garde les puzzles des 45 derniers jours et ceux qui ont un essai (pour revoir le corrigé).
          // Au-delà de 7 jours, on ne garde que les 10 meilleurs coups (assez pour revoir le corrigé) ;
          // au-delà d'un an, on oublie la position. Cela borne la taille du stockage local.
          const limit = addDays(today(), -45);
          const week = addDays(today(), -7);
          const year = addDays(today(), -365);
          for (const [id, pz] of Object.entries(puzzles)) {
            const date = id.split(':')[1] ?? '';
            if (!date || !pz) continue;
            if ((date < limit && !s.attempts[id]) || date < year) delete puzzles[id];
            else if (date < week && pz.moves.length > 10) puzzles[id] = { ...pz, moves: pz.moves.slice(0, 10) };
          }
          return { puzzles };
        }),
      storeAttempt: (a) => set((s) => (s.attempts[a.puzzleId] ? s : { attempts: { ...s.attempts, [a.puzzleId]: a } })),
      setSeance: (seance) => set({ seance }),
      completeStep: (id, correct, total, summary) =>
        set((s) => {
          if (!s.seance) return s;
          const done = [...s.seance.done.filter((d) => d.id !== id), { id, correct, total, summary }];
          const finished = s.seance.steps.every((st) => done.some((d) => d.id === st.id));
          return { seance: { ...s.seance, done, finished } };
        }),
      recordMastery: (palier, word, ok) =>
        set((s) => {
          const p = { ...(s.mastery[palier] ?? {}) };
          const cur = p[word] ?? { streak: 0, last: '' };
          const d = today();
          if (!ok) p[word] = { streak: 0, last: d };
          else if (cur.last !== d) p[word] = { streak: cur.streak + 1, last: d };
          else p[word] = { streak: Math.max(cur.streak, 1), last: d };
          return { mastery: { ...s.mastery, [palier]: p } };
        }),
      startOdsWeek: (day = today()) => set({ odsWeekStart: day }),
    }),
    { name: 'mdl-daily', version: 1 },
  ),
);
