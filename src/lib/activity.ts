/** Actions transversales : régularité, jalons. */
import { useStreak } from '../store/streak';
import { useSettings } from '../store/settings';
import { useProgress } from '../store/progress';
import { useNotebook } from '../store/notebook';
import { useDaily } from '../store/daily';
import { PALIERS } from './paliers';

export function markDayFromPuzzle(pct: number) {
  if (useSettings.getState().streakThreshold && pct < 80) return false;
  return useStreak.getState().markPlayed();
}

export function markDayFromSeance() {
  return useStreak.getState().markPlayed();
}

/** Recalcule les jalons de compétence atteints. */
export function checkMilestones() {
  const p = useProgress.getState();
  const nb = useNotebook.getState();
  const d = useDaily.getState();
  const set = p.setMilestone;
  const mastered = Object.values(nb.entries).filter((e) => e.mastered).length;
  if (mastered >= 10) set('carnet10');
  if (mastered >= 100) set('carnet100');
  if (p.puzzles.some((x) => x.level === 'serie' && x.pct >= 100 && !String(x.puzzleId ?? '').startsWith('dimanche:'))) set('serie100');
  if (p.puzzles.filter((x) => x.pct >= 100).length >= 10) set('tops10');
  const sec = p.bingos.filter((b) => b.found).length;
  if (sec >= 100) set('scrabbles100');
  if (sec >= 1000) set('scrabbles1000');
  for (const pal of PALIERS) {
    const m = d.mastery[pal.id];
    if (!m) continue;
    // La taille réelle d'un palier est calculée à l'affichage ; ici on marque le seuil sur les mots vus.
    const ok = Object.values(m).filter((x) => x.streak >= 2).length;
    if (pal.id === 'deux' && ok >= 81) set('deuxLettres');
  }
  const recentDup = p.duplicates.slice(-5);
  if (recentDup.length >= 5 && recentDup.reduce((s, x) => s + x.pct, 0) / recentDup.length >= 85) set('duplicate85');
}

export const MILESTONES: { id: string; label: string }[] = [
  { id: 'deuxLettres', label: 'Tous les mots de deux lettres maîtrisés' },
  { id: 'carnet10', label: '10 mots du carnet maîtrisés' },
  { id: 'carnet100', label: '100 mots du carnet maîtrisés' },
  { id: 'tops10', label: '10 puzzles résolus au top' },
  { id: 'serie100', label: 'Un puzzle « Série » à 100 %' },
  { id: 'scrabbles100', label: '100 scrabbles trouvés aux tirages' },
  { id: 'scrabbles1000', label: '1 000 scrabbles trouvés aux tirages' },
  { id: 'duplicate85', label: '85 % de moyenne sur 5 Duplicate express' },
];
