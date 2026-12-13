import { describe, expect, it } from 'vitest';
import { loadDawg, loadList } from './helpers';
import { Lexicon } from '../lexicon';
import { generateClassique, generateHotSpots, generatePuzzle, themeForDay, type Level } from '../puzzles';
import { scoreMove } from '../validate';
import { anagrams, hooks, plusOne } from '../anagram';
import { makeRng } from '../rng';
import { randomTrap } from '../traps';
import { leaveValue } from '../strategy';

const lex = new Lexicon(loadDawg(), loadList('frequents.txt'), loadList('entrants.txt'), loadList('sortants.txt'));

describe('puzzles', () => {
  it('génère des puzzles quotidiens déterministes pour chaque niveau et thème', () => {
    for (const level of ['initie', 'club', 'serie'] as Level[]) {
      for (let day = 0; day < 7; day++) {
        const t0 = performance.now();
        const theme = themeForDay(day);
        const p = generatePuzzle(lex, `2026-12-${10 + day}:${level}`, level, theme);
        const dt = performance.now() - t0;
        expect(p.moves.length).toBeGreaterThan(0);
        const check = scoreMove(lex.dawg, p.board, p.moves[0]);
        expect(check.ok).toBe(true);
        expect(check.score).toBe(p.moves[0].score);
        const again = generatePuzzle(lex, `2026-12-${10 + day}:${level}`, level, theme);
        expect(again.rack).toBe(p.rack);
        expect(again.board).toBe(p.board);
        console.log(level, theme, p.rack, p.moves[0].word, p.moves[0].score, p.metrics.rating, `${dt.toFixed(0)} ms`);
      }
    }
  }, 300_000);

  it('cases chaudes et classique', () => {
    const h = generateHotSpots(lex, 'hs1');
    expect(h.zones.length).toBe(3);
    const c = generateClassique(lex, 'cl1');
    expect(c.options.length).toBeGreaterThanOrEqual(3);
    console.log(c.rack, c.options.map((o) => `${o.kind} ${o.move?.word ?? o.exchange} ${o.score} ${o.leave} ${o.equity}`));
  }, 120_000);
});

describe('anagrammes et raccords', () => {
  it('trouve les anagrammes et les 7+1', () => {
    const a = anagrams(lex.dawg, 'AEINRST', { exact: true });
    expect(a).toContain('ENTRAIS');
    expect(a).toContain('RESINAT');
    const p = plusOne(lex.dawg, 'AEINRST');
    expect(p.length).toBeGreaterThan(20);
    expect(p.every((x) => x.word.length === 8 && x.letter.length === 1)).toBe(true);
    const j = anagrams(lex.dawg, 'AEINRS?', { exact: true });
    expect(j.length).toBeGreaterThan(a.length);
  });
  it('raccords et benjamins', () => {
    const h = hooks(lex.dawg, 'AIME');
    expect(hooks(lex.dawg, 'ANE').front).toContain('C');

    expect(h.back).toContain('R');
    const b = hooks(lex.dawg, 'TIRER');
    expect(b.benjamins).toContain('PRE');
  });
  it('pièges invalides', () => {
    const rng = makeRng(3);
    const src = lex.wordsOfLength(6);
    for (let i = 0; i < 50; i++) {
      const t = randomTrap(lex, rng, src)!;
      expect(t).not.toBeNull();
      expect(lex.has(t.word)).toBe(false);
    }
  });
  it('valeurs de reliquat', () => {
    expect(leaveValue('ES?')).toBeGreaterThan(leaveValue('UUV'));
    expect(leaveValue('Q')).toBeLessThan(0);
  });
});
