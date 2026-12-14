/**
 * Carnet intelligent : répétition espacée « invisible ».
 * Intervalles : J+1, J+3, J+7, J+21, J+60, puis maîtrisé. Un raté renvoie à J+1.
 */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { addDays, today } from '../lib/dates';

export const INTERVALS = [1, 3, 7, 21, 60];

export type NoteSource =
  | 'puzzle' | 'duplicate' | 'dimanche' | 'tirages' | 'raccords' | 'validite' | 'analyse'
  | 'paliers' | 'semaineOds' | 'manuel' | 'casesChaudes' | 'classique';

export const SOURCE_LABELS: Record<NoteSource, string> = {
  puzzle: 'Puzzle du jour',
  duplicate: 'Duplicate express',
  dimanche: 'Puzzle du dimanche',
  tirages: 'Tirages fréquents',
  raccords: 'Raccords',
  validite: 'Validité éclair',
  analyse: 'Analyse d’après-partie',
  paliers: 'Parcours de vocabulaire',
  semaineOds: 'Semaine ODS',
  manuel: 'Ajout manuel',
  casesChaudes: 'Cases chaudes',
  classique: 'Classique',
};

export interface NoteContext {
  /** Plateau et tirage d'origine, pour rejouer le coup sur la grille. */
  board?: string;
  rack?: string;
  /** Lettres d'un tirage (anagramme). */
  letters?: string;
}

export interface NoteEntry {
  word: string;
  addedAt: string;
  source: NoteSource;
  /** Mot invalide gardé comme piège (révisé en « valide ou pas »). */
  trap?: boolean;
  ods?: 'in' | 'out';
  tags: string[];
  stage: number;
  due: string;
  mastered: boolean;
  history: { date: string; ok: boolean; unsure?: boolean }[];
  context?: NoteContext;
}

interface NotebookState {
  entries: Record<string, NoteEntry>;
  add: (word: string, source: NoteSource, opts?: { trap?: boolean; ods?: 'in' | 'out'; tags?: string[]; context?: NoteContext }) => boolean;
  remove: (word: string) => NoteEntry | undefined;
  restore: (entry: NoteEntry) => void;
  review: (word: string, ok: boolean, unsure?: boolean) => { nextIn: number | null };
}

export const useNotebook = create<NotebookState>()(
  persist(
    (set, get) => ({
      entries: {},
      add: (word, source, opts = {}) => {
        const w = word.toUpperCase();
        const existing = get().entries[w];
        if (existing && !existing.mastered) {
          // Déjà au carnet : on le refait revenir rapidement.
          set((s) => ({ entries: { ...s.entries, [w]: { ...existing, due: addDays(today(), 1) < existing.due ? addDays(today(), 1) : existing.due } } }));
          return false;
        }
        const entry: NoteEntry = {
          word: w,
          addedAt: today(),
          source,
          trap: opts.trap,
          ods: opts.ods,
          tags: opts.tags ?? [],
          stage: 0,
          due: addDays(today(), 1),
          mastered: false,
          history: existing?.history ?? [],
          context: opts.context ?? existing?.context,
        };
        set((s) => ({ entries: { ...s.entries, [w]: entry } }));
        return true;
      },
      remove: (word) => {
        const w = word.toUpperCase();
        const e = get().entries[w];
        if (!e) return undefined;
        set((s) => {
          const entries = { ...s.entries };
          delete entries[w];
          return { entries };
        });
        return e;
      },
      restore: (entry) => set((s) => ({ entries: { ...s.entries, [entry.word]: entry } })),
      review: (word, ok, unsure) => {
        const e = get().entries[word];
        if (!e) return { nextIn: null };
        let stage = e.stage;
        let nextIn: number | null;
        let mastered = false;
        if (!ok) {
          stage = 0;
          nextIn = 1;
        } else if (unsure) {
          // Trouvé « au bluff » : on le revoit vite, sans avancer.
          nextIn = 1;
        } else {
          stage = e.stage + 1;
          if (stage >= INTERVALS.length) {
            mastered = true;
            nextIn = null;
          } else nextIn = INTERVALS[stage];
        }
        const entry: NoteEntry = {
          ...e,
          stage,
          mastered,
          due: nextIn === null ? e.due : addDays(today(), nextIn),
          history: [...e.history, { date: today(), ok, unsure }].slice(-30),
        };
        set((s) => ({ entries: { ...s.entries, [word]: entry } }));
        return { nextIn };
      },
    }),
    { name: 'mdl-notebook', version: 1 },
  ),
);

export function dueEntries(entries: Record<string, NoteEntry>, day = today()): NoteEntry[] {
  return Object.values(entries)
    .filter((e) => !e.mastered && e.due <= day)
    .sort((a, b) => a.due.localeCompare(b.due) || a.word.localeCompare(b.word));
}

export const MAX_REVIEW = 20;
