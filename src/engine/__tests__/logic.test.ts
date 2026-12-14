import { describe, expect, it } from 'vitest';
import { currentStreak } from '../../store/streak';
import { buildSeance, weaknessProfile } from '../../lib/seance';
import { useNotebook, dueEntries } from '../../store/notebook';
import { fitLetters } from '../../components/WordGames';
import { addDays, today } from '../../lib/dates';
import { extraLetters } from '../anagram';

describe('flamme', () => {
  it('compte les jours joués consécutifs, gels compris, sans compter les gels', () => {
    const d = today();
    const played = [addDays(d, -3), addDays(d, -1), d];
    expect(currentStreak(played, [addDays(d, -2)], d)).toBe(3);
    expect(currentStreak(played, [], d)).toBe(2);
    // Pas encore joué aujourd'hui : la série d'hier tient toujours.
    expect(currentStreak([addDays(d, -2), addDays(d, -1)], [], d)).toBe(2);
  });
});

describe('carnet', () => {
  it('suit les intervalles J+1, J+3, J+7, J+21, J+60 puis maîtrisé ; un raté renvoie à J+1', () => {
    const nb = useNotebook.getState();
    nb.add('RATINES', 'puzzle');
    let e = useNotebook.getState().entries.RATINES;
    expect(e.due).toBe(addDays(today(), 1));
    const steps = [3, 7, 21, 60];
    for (const s of steps) {
      expect(useNotebook.getState().review('RATINES', true).nextIn).toBe(s);
    }
    expect(useNotebook.getState().review('RATINES', true).nextIn).toBeNull();
    e = useNotebook.getState().entries.RATINES;
    expect(e.mastered).toBe(true);
    nb.add('KAWA', 'validite');
    useNotebook.getState().review('KAWA', true);
    expect(useNotebook.getState().review('KAWA', false).nextIn).toBe(1);
    expect(useNotebook.getState().entries.KAWA.stage).toBe(0);
    // « Au bluff » : juste mais pas sûre → revu vite, sans avancer.
    expect(useNotebook.getState().review('KAWA', true, true).nextIn).toBe(1);
    expect(dueEntries(useNotebook.getState().entries, addDays(today(), 1)).map((x) => x.word)).toContain('KAWA');
  });
});

describe('séance', () => {
  it('commence par le carnet, cible la plus grosse faiblesse, puis le thème du jour', () => {
    const events = [
      { date: today(), kind: 'scrabble' as const, weight: 50 },
      { date: today(), kind: 'scrabble' as const, weight: 60 },
      { date: today(), kind: 'caseChere' as const, weight: 10 },
    ];
    expect(weaknessProfile(events)[0].group).toBe('scrabble');
    const s = buildSeance({ due: 4, events, lastFocus: null });
    expect(s.steps[0].exercise).toBe('revision');
    expect(s.steps[1].exercise).toBe('tirages');
    const minutes = s.steps.reduce((a, b) => a + b.minutes, 0);
    expect(minutes).toBeGreaterThanOrEqual(5);
    expect(minutes).toBeLessThanOrEqual(12);
    // Pas le même exercice ciblé deux jours de suite.
    const s2 = buildSeance({ due: 0, events, lastFocus: { date: addDays(today(), -1), exercise: 'tirages' } });
    expect(s2.steps[0].exercise).not.toBe('tirages');
  });
});

describe('saisie des anagrammes', () => {
  it('reconnaît les lettres exactes, le joker et la lettre en plus', () => {
    expect(fitLetters('RATINES', 'AEINRST', false)).toBe('');
    expect(fitLetters('RATINES', 'AEINRS?', false)).toBe('');
    expect(fitLetters('RATINEES', 'AEINRST', false)).toBeNull();
    expect(fitLetters('RENTRAIS', 'AEINRST', true)).toBe('R');
    expect(fitLetters('RATINES', 'AEINRST', true)).toBeNull();
  });
});

describe('lettre ajoutée avec joker', () => {
  it('le joker couvre une lettre, la lettre ajoutée reste unique', () => {
    expect(extraLetters('RENTRAIS', 'AEINRST')).toBe('R');
    expect(extraLetters('RENTRAIS', 'AEINRS?').length).toBe(1);
  });
});
