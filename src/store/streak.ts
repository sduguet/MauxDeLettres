/**
 * Flamme bienveillante : jours joués, gels gagnés en jouant (1 tous les 7 jours joués, 2 au plus),
 * utilisés automatiquement pour couvrir un jour manqué.
 */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { addDays, daysBetween, today, weekStart } from '../lib/dates';

export const MAX_FREEZES = 2;

interface StreakState {
  played: string[];
  frozen: string[];
  freezes: number;
  playedSinceFreeze: number;
  lastReconciled: string | null;
  markPlayed: (day?: string) => boolean;
  reconcile: (day?: string) => void;
}

export const useStreak = create<StreakState>()(
  persist(
    (set, get) => ({
      played: [],
      frozen: [],
      freezes: 0,
      playedSinceFreeze: 0,
      lastReconciled: null,
      markPlayed: (day = today()) => {
        get().reconcile(day);
        const s = get();
        if (s.played.includes(day)) return false;
        let { freezes, playedSinceFreeze } = s;
        playedSinceFreeze += 1;
        if (playedSinceFreeze >= 7) {
          playedSinceFreeze = 0;
          freezes = Math.min(MAX_FREEZES, freezes + 1);
        }
        set({ played: [...s.played, day].slice(-800), freezes, playedSinceFreeze });
        return true;
      },
      /** Couvre les jours manqués depuis le dernier jour joué avec des gels, si disponibles. */
      reconcile: (day = today()) => {
        const s = get();
        if (s.lastReconciled === day) return;
        const lastPlayed = [...s.played, ...s.frozen].sort().pop();
        let { freezes } = s;
        const frozen = [...s.frozen];
        if (lastPlayed) {
          const gap = daysBetween(lastPlayed, day) - 1;
          // On ne gèle que si le trou est entièrement couvrable : sinon la série reprend simplement.
          if (gap > 0 && gap <= freezes) {
            for (let i = 1; i <= gap; i++) frozen.push(addDays(lastPlayed, i));
            freezes -= gap;
          }
        }
        set({ frozen: frozen.slice(-200), freezes, lastReconciled: day });
      },
    }),
    { name: 'mdl-streak', version: 1 },
  ),
);

/** Série en cours : jours consécutifs joués ou gelés se terminant aujourd'hui ou hier. */
export function currentStreak(played: string[], frozen: string[], day = today()): number {
  const set = new Set([...played, ...frozen]);
  let cursor = set.has(day) ? day : addDays(day, -1);
  let n = 0;
  while (set.has(cursor)) {
    if (played.includes(cursor)) n++;
    cursor = addDays(cursor, -1);
  }
  return n;
}

export function weekDays(day = today()): { day: string; state: 'joue' | 'gel' | 'manque' | 'avenir' }[] {
  const start = weekStart(day);
  const out: { day: string; state: 'joue' | 'gel' | 'manque' | 'avenir' }[] = [];
  const { played, frozen } = useStreak.getState();
  for (let i = 0; i < 7; i++) {
    const d = addDays(start, i);
    out.push({
      day: d,
      state: played.includes(d) ? 'joue' : frozen.includes(d) ? 'gel' : d > day ? 'avenir' : d === day ? 'avenir' : 'manque',
    });
  }
  return out;
}
