/**
 * Contenu ajouté depuis l'Atelier (puzzles, tirages, listes de mots).
 * Il peut aussi être livré avec l'application dans public/contenu.json (chargé au démarrage).
 */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Level } from '../engine/puzzles';

export interface CustomPuzzle {
  id: string;
  title: string;
  board: string;
  rack: string;
  level: Level;
  /** Date de programmation comme puzzle du jour (facultatif). */
  date?: string;
  comment?: string;
}

export interface CustomRack {
  id: string;
  letters: string;
  note?: string;
}

export interface CustomList {
  id: string;
  name: string;
  words: string[];
}

export interface ContentFile {
  format: 'maux-de-lettres-contenu';
  version: 1;
  puzzles: CustomPuzzle[];
  racks: CustomRack[];
  lists: CustomList[];
}

interface ContentState {
  puzzles: CustomPuzzle[];
  racks: CustomRack[];
  lists: CustomList[];
  /** Contenu livré avec l'application (lecture seule). */
  bundled: Omit<ContentFile, 'format' | 'version'>;
  upsertPuzzle: (p: CustomPuzzle) => void;
  removePuzzle: (id: string) => void;
  upsertRack: (r: CustomRack) => void;
  removeRack: (id: string) => void;
  upsertList: (l: CustomList) => void;
  removeList: (id: string) => void;
  importContent: (f: ContentFile, mode: 'replace' | 'keep') => { added: number; skipped: number };
  setBundled: (b: Omit<ContentFile, 'format' | 'version'>) => void;
}

const upsert = <T extends { id: string }>(arr: T[], item: T) => {
  const i = arr.findIndex((x) => x.id === item.id);
  if (i < 0) return [...arr, item];
  const copy = [...arr];
  copy[i] = item;
  return copy;
};

export const newId = () => Math.random().toString(36).slice(2, 10);

export const useContent = create<ContentState>()(
  persist(
    (set, get) => ({
      puzzles: [],
      racks: [],
      lists: [],
      bundled: { puzzles: [], racks: [], lists: [] },
      upsertPuzzle: (p) => set((s) => ({ puzzles: upsert(s.puzzles, p) })),
      removePuzzle: (id) => set((s) => ({ puzzles: s.puzzles.filter((p) => p.id !== id) })),
      upsertRack: (r) => set((s) => ({ racks: upsert(s.racks, r) })),
      removeRack: (id) => set((s) => ({ racks: s.racks.filter((r) => r.id !== id) })),
      upsertList: (l) => set((s) => ({ lists: upsert(s.lists, l) })),
      removeList: (id) => set((s) => ({ lists: s.lists.filter((l) => l.id !== id) })),
      importContent: (f, mode) => {
        let added = 0;
        let skipped = 0;
        const s = get();
        const merge = <T extends { id: string }>(cur: T[], incoming: T[]) => {
          let out = [...cur];
          for (const item of incoming) {
            const exists = out.some((x) => x.id === item.id);
            if (exists && mode === 'keep') {
              skipped++;
              continue;
            }
            out = upsert(out, item);
            added++;
          }
          return out;
        };
        set({ puzzles: merge(s.puzzles, f.puzzles ?? []), racks: merge(s.racks, f.racks ?? []), lists: merge(s.lists, f.lists ?? []) });
        return { added, skipped };
      },
      setBundled: (bundled) => set({ bundled }),
    }),
    { name: 'mdl-content', version: 1, partialize: (s) => ({ puzzles: s.puzzles, racks: s.racks, lists: s.lists }) },
  ),
);

export function isContentFile(x: unknown): x is ContentFile {
  const f = x as ContentFile;
  return !!f && f.format === 'maux-de-lettres-contenu' && Array.isArray(f.puzzles) && Array.isArray(f.racks) && Array.isArray(f.lists);
}

/** Toutes les sources : contenu local + contenu livré. */
export function allPuzzles(s: Pick<ContentState, 'puzzles' | 'bundled'>): CustomPuzzle[] {
  return [...s.bundled.puzzles.filter((b) => !s.puzzles.some((p) => p.id === b.id)), ...s.puzzles];
}
export function allLists(s: Pick<ContentState, 'lists' | 'bundled'>): CustomList[] {
  return [...s.bundled.lists.filter((b) => !s.lists.some((p) => p.id === b.id)), ...s.lists];
}
export function allRacks(s: Pick<ContentState, 'racks' | 'bundled'>): CustomRack[] {
  return [...s.bundled.racks.filter((b) => !s.racks.some((p) => p.id === b.id)), ...s.racks];
}
