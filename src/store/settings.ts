import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Level } from '../engine/puzzles';

export type TextSize = 'normal' | 'grand' | 'tres-grand';

export interface Settings {
  textSize: TextSize;
  contrast: 'normal' | 'high';
  motion: 'normal' | 'reduced';
  timerEnabled: boolean;
  /** Secondes par coup en Duplicate. */
  duplicateSeconds: number;
  /** 0 = sans chrono. */
  validitySeconds: number;
  hotSpotSeconds: number;
  tiragesSeconds: number;
  showProvisionalScore: boolean;
  showTopValue: boolean;
  allowDuplicateCorrection: boolean;
  confidence: boolean;
  /** null = niveau suggéré automatiquement. */
  fixedLevel: Level | null;
  streakThreshold: boolean;
  sound: boolean;
  notationOpen: boolean;
  welcomed: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  textSize: 'normal',
  contrast: 'normal',
  motion: 'normal',
  timerEnabled: false,
  duplicateSeconds: 180,
  validitySeconds: 0,
  hotSpotSeconds: 0,
  tiragesSeconds: 0,
  showProvisionalScore: true,
  showTopValue: true,
  allowDuplicateCorrection: false,
  confidence: false,
  fixedLevel: null,
  streakThreshold: false,
  sound: false,
  notationOpen: false,
  welcomed: false,
};

interface SettingsStore extends Settings {
  set: (patch: Partial<Settings>) => void;
  reset: () => void;
}

export const useSettings = create<SettingsStore>()(
  persist(
    (set) => ({
      ...DEFAULT_SETTINGS,
      set: (patch) => set(patch),
      reset: () => set(DEFAULT_SETTINGS),
    }),
    {
      name: 'mdl-settings',
      version: 2,
      // v2 : nouvelle maquette, la taille « Normale » (16 px) devient la référence.
      migrate: (persisted, version) => {
        const s = (persisted ?? {}) as Partial<Settings>;
        if (version < 2 && s.textSize === 'grand') s.textSize = 'normal';
        return s as SettingsStore;
      },
    },
  ),
);
