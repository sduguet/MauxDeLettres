/**
 * Séance du jour ciblée : profil de faiblesses (14 derniers jours) → prescription de 5 à 10 minutes.
 */
import type { Seance, SeanceStep } from '../store/daily';
import type { WeaknessEvent } from '../store/progress';
import { addDays, parseKey, today } from './dates';
import { THEMES, themeForDay } from '../engine/puzzles';

type Ex = SeanceStep['exercise'];

const EX_LABEL: Record<Ex, string> = {
  revision: 'Révision du carnet',
  tirages: 'Tirages fréquents',
  raccords: 'Raccords et benjamins',
  validite: 'Validité éclair',
  casesChaudes: 'Chasse aux cases chaudes',
  classique: 'Puzzles de Classique',
  paliers: 'Parcours de vocabulaire',
  duplicate: 'Duplicate express',
};

const DEFAULTS: Record<Ex, { items: number; minutes: number }> = {
  revision: { items: 8, minutes: 2 },
  tirages: { items: 3, minutes: 3 },
  raccords: { items: 5, minutes: 3 },
  validite: { items: 12, minutes: 2 },
  casesChaudes: { items: 2, minutes: 3 },
  classique: { items: 2, minutes: 3 },
  paliers: { items: 10, minutes: 3 },
  duplicate: { items: 5, minutes: 8 },
};

interface Profile {
  group: 'scrabble' | 'cases' | 'mots' | 'raccords' | 'strategie' | 'placement';
  weight: number;
  count: number;
  letters: Map<string, number>;
}

export function weaknessProfile(events: WeaknessEvent[], day = today()): Profile[] {
  const since = addDays(day, -14);
  const groups = new Map<Profile['group'], Profile>();
  for (const e of events) {
    if (e.date < since) continue;
    let g: Profile['group'];
    if (e.kind === 'scrabble' || e.kind === 'anagramme' || e.kind === 'septPlusUn') g = 'scrabble';
    else if (e.kind === 'caseChere' || e.kind === 'casesChaudes') g = 'cases';
    else if (e.kind === 'motInconnu' || e.kind.startsWith('piege:')) g = 'mots';
    else if (e.kind === 'raccord' || e.kind === 'benjamin') g = 'raccords';
    else if (e.kind === 'strategie') g = 'strategie';
    else g = 'placement';
    const p = groups.get(g) ?? { group: g, weight: 0, count: 0, letters: new Map() };
    // Les points perdus en partie et les erreurs d'exercice n'ont pas la même échelle : on normalise.
    p.weight += e.weight > 5 ? e.weight / 10 : e.weight;
    p.count++;
    if (e.letter) p.letters.set(e.letter, (p.letters.get(e.letter) ?? 0) + 1);
    groups.set(g, p);
  }
  return [...groups.values()].sort((a, b) => b.weight - a.weight);
}

function reasonFor(p: Profile): { exercise: Ex; param?: string; reason: string } {
  const topLetter = [...p.letters.entries()].sort((a, b) => b[1] - a[1])[0];
  const withLetter = topLetter && topLetter[1] >= 2 ? `, notamment avec un ${topLetter[0]}` : '';
  switch (p.group) {
    case 'scrabble':
      return {
        exercise: 'tirages',
        param: p.count % 2 ? '7+1' : '7',
        reason: `Parce que vous avez manqué ${p.count} scrabble${p.count > 1 ? 's' : ''} ces deux dernières semaines${withLetter}.`,
      };
    case 'cases':
      return { exercise: 'casesChaudes', reason: `Parce que les cases chères vous ont coûté des points ${p.count} fois ces deux dernières semaines.` };
    case 'mots':
      return { exercise: 'validite', reason: `Parce que ${p.count} mot${p.count > 1 ? 's' : ''} douteux vous ${p.count > 1 ? 'ont' : 'a'} piégée récemment.` };
    case 'raccords':
      return { exercise: 'raccords', reason: `Parce que ${p.count} raccord${p.count > 1 ? 's vous ont' : ' vous a'} échappé récemment.` };
    case 'strategie':
      return { exercise: 'classique', reason: 'Parce que le choix du reliquat vous a fait hésiter récemment.' };
    case 'placement':
      return { exercise: 'casesChaudes', reason: 'Parce que certains de vos bons mots auraient rapporté plus ailleurs.' };
  }
}

function themeStep(day: string): { exercise: Ex; param?: string; reason: string } {
  const theme = themeForDay(parseKey(day).getDay());
  const label = THEMES[theme].label.toLowerCase();
  const dayName = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'][parseKey(day).getDay()];
  const r = `Thème du ${dayName} : ${label}.`;
  switch (theme) {
    case 'scrabbles':
      return { exercise: 'tirages', param: '7', reason: r };
    case 'casesCheres':
      return { exercise: 'casesChaudes', reason: r };
    case 'raccords':
      return { exercise: 'raccords', reason: r };
    case 'petitsMots':
      return { exercise: 'paliers', param: 'petits', reason: r };
    case 'lettresCheres':
      return { exercise: 'paliers', param: 'cheres', reason: r };
    case 'joker':
      return { exercise: 'classique', reason: `Thème du samedi : la stratégie en Classique.` };
    default:
      return { exercise: 'validite', reason: 'Pour garder l’œil sur les mots douteux.' };
  }
}

export function buildSeance(opts: {
  day?: string;
  due: number;
  events: WeaknessEvent[];
  lastFocus: { date: string; exercise: string } | null;
  short?: boolean;
}): Seance {
  const day = opts.day ?? today();
  const steps: SeanceStep[] = [];
  const push = (exercise: Ex, reason: string, param?: string, items?: number) => {
    const d = DEFAULTS[exercise];
    const n = items ?? (opts.short ? Math.max(1, Math.ceil(d.items * 0.6)) : d.items);
    const minutes = Math.max(1, Math.round((d.minutes * n) / d.items));
    steps.push({ id: `${exercise}-${steps.length}`, exercise, label: EX_LABEL[exercise] + (param && exercise === 'tirages' ? ` · ${param === '7' ? '7 lettres' : param}` : ''), minutes, reason, param, items: n });
  };
  if (opts.due > 0) {
    const n = Math.min(opts.due, opts.short ? 5 : 8);
    push('revision', `${n} mot${n > 1 ? 's' : ''} à revoir aujourd’hui.`, undefined, n);
  }
  const profile = weaknessProfile(opts.events, day);
  const yesterday = addDays(day, -1);
  let focus = profile.map(reasonFor).find((f) => !(opts.lastFocus?.date === yesterday && opts.lastFocus.exercise === f.exercise));
  if (!focus) focus = { exercise: 'tirages', param: '7', reason: 'Pour entretenir vos automatismes de scrabble.' };
  push(focus.exercise, focus.reason, focus.param);
  const theme = themeStep(day);
  // Le thème du jour n'est ajouté que s'il varie l'exercice (sinon deux fois le même exercice à la suite).
  if (!opts.short && theme.exercise !== focus.exercise) push(theme.exercise, theme.reason, theme.param);
  else if (!opts.short && steps.length < 3) push('validite', 'Pour garder l’œil sur les mots douteux.');
  return { date: day, steps, done: [], finished: false, short: !!opts.short };
}

export const EXERCISE_LABELS = EX_LABEL;

/** Alternatives proposées pour remplacer une étape. */
export function alternatives(step: SeanceStep): SeanceStep[] {
  const pool: { exercise: Ex; param?: string }[] = [
    { exercise: 'tirages', param: '7' },
    { exercise: 'tirages', param: '7+1' },
    { exercise: 'raccords' },
    { exercise: 'validite' },
    { exercise: 'casesChaudes' },
    { exercise: 'classique' },
    { exercise: 'paliers', param: 'petits' },
  ];
  return pool
    .filter((p) => !(p.exercise === step.exercise && p.param === step.param) && p.exercise !== 'revision')
    .slice(0, 7)
    .map((p, i) => {
      const d = DEFAULTS[p.exercise];
      return {
        id: `${p.exercise}-alt${i}-${Date.now() % 1000}`,
        exercise: p.exercise,
        param: p.param,
        label: EX_LABEL[p.exercise] + (p.param && p.exercise === 'tirages' ? ` · ${p.param === '7' ? '7 lettres' : p.param}` : ''),
        minutes: d.minutes,
        items: d.items,
        reason: 'Étape choisie par vous.',
      };
    });
}
