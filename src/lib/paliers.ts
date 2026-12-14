/**
 * Parcours de vocabulaire par paliers. Toutes les listes sont calculées depuis le dictionnaire,
 * jamais saisies à la main (fiabilité).
 */
import type { Lexicon } from '../engine/lexicon';

export interface Palier {
  id: string;
  parcours: string;
  label: string;
  description: string;
  build: (lex: Lexicon) => string[];
}

export const PARCOURS: { id: string; label: string; description: string }[] = [
  { id: 'petits', label: 'Les petits mots', description: 'Ils permettent de jouer en parallèle et de placer les lettres chères.' },
  { id: 'cheres', label: 'Les lettres chères', description: 'K, W, X, Y, Z, J et Q : les mots courts qui rapportent gros.' },
  { id: 'conjugaisons', label: 'Conjugaisons rares', description: 'Passés simples et subjonctifs imparfaits, sources de scrabbles inattendus.' },
  { id: 'affixes', label: 'Préfixes et suffixes', description: 'Les rallonges qui transforment un mot posé.' },
  { id: 'themes', label: 'Packs thématiques', description: 'Des familles de mots à part, et les listes ajoutées pour vous.' },
];

const has = (w: string, letters: string) => [...letters].some((l) => w.includes(l));

function capByFrequency(lex: Lexicon, words: string[], n: number, key: (w: string) => string = (w) => w): string[] {
  const rank = (w: string) => lex.freqRank.get(key(w)) ?? 1e9;
  return [...words].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b)).slice(0, n).sort();
}

export const PALIERS: Palier[] = [
  {
    id: 'deux',
    parcours: 'petits',
    label: 'Mots de 2 lettres',
    description: 'Les 81 mots de deux lettres de l’ODS.',
    build: (lex) => lex.wordsOfLength(2),
  },
  {
    id: 'trois-a',
    parcours: 'petits',
    label: 'Mots de 3 lettres (A–E)',
    description: 'Les mots de trois lettres qui commencent par A à E.',
    build: (lex) => lex.wordsOfLength(3).filter((w) => w[0] <= 'E'),
  },
  {
    id: 'trois-b',
    parcours: 'petits',
    label: 'Mots de 3 lettres (F–O)',
    description: 'Les mots de trois lettres qui commencent par F à O.',
    build: (lex) => lex.wordsOfLength(3).filter((w) => w[0] >= 'F' && w[0] <= 'O'),
  },
  {
    id: 'trois-c',
    parcours: 'petits',
    label: 'Mots de 3 lettres (P–Z)',
    description: 'Les mots de trois lettres qui commencent par P à Z.',
    build: (lex) => lex.wordsOfLength(3).filter((w) => w[0] >= 'P'),
  },
  {
    id: 'kw',
    parcours: 'cheres',
    label: 'K et W (2 à 4 lettres)',
    description: 'Les mots courts avec un K ou un W.',
    build: (lex) => [2, 3, 4].flatMap((n) => lex.wordsOfLength(n).filter((w) => has(w, 'KW'))),
  },
  {
    id: 'x',
    parcours: 'cheres',
    label: 'X (2 à 4 lettres)',
    description: 'Les mots courts avec un X.',
    build: (lex) => [2, 3, 4].flatMap((n) => lex.wordsOfLength(n).filter((w) => w.includes('X'))),
  },
  {
    id: 'yz',
    parcours: 'cheres',
    label: 'Y et Z (2 à 4 lettres)',
    description: 'Les mots courts avec un Y ou un Z.',
    build: (lex) => [2, 3, 4].flatMap((n) => lex.wordsOfLength(n).filter((w) => has(w, 'YZ'))),
  },
  {
    id: 'jq',
    parcours: 'cheres',
    label: 'J et Q (2 à 4 lettres)',
    description: 'Les mots courts avec un J ou un Q.',
    build: (lex) => [2, 3, 4].flatMap((n) => lex.wordsOfLength(n).filter((w) => has(w, 'JQ'))),
  },
  {
    id: 'ps-ames',
    parcours: 'conjugaisons',
    label: 'Passé simple en -ÂMES / -ÂTES',
    description: 'Nous aimâmes, vous chantâtes… pour les verbes courants.',
    build: (lex) => {
      const out: string[] = [];
      for (const n of [5, 6, 7, 8]) {
        for (const w of lex.wordsOfLength(n)) {
          const m = /^(.+)(AMES|ATES)$/.exec(w);
          if (m && lex.has(m[1] + 'ER')) out.push(w);
        }
      }
      return capByFrequency(lex, out, 120, (w) => w.slice(0, -4) + 'ER');
    },
  },
  {
    id: 'ps-imes',
    parcours: 'conjugaisons',
    label: 'Passé simple en -ÎMES / -ÎTES / -ÛMES',
    description: 'Nous finîmes, vous prîtes, nous voulûmes…',
    build: (lex) => {
      const out: string[] = [];
      for (const n of [4, 5, 6, 7, 8]) {
        for (const w of lex.wordsOfLength(n)) {
          const m = /^(.+)(IMES|ITES|UMES|UTES)$/.exec(w);
          if (!m) continue;
          const stem = m[1];
          if (lex.has(stem + 'IR') || lex.has(stem + 'RE') || lex.has(stem + 'OIR') || lex.has(stem + 'IRE')) out.push(w);
        }
      }
      const base = (w: string) => {
        const stem = w.slice(0, -4);
        return ['IR', 'RE', 'OIR', 'IRE'].map((e) => stem + e).find((x) => lex.freqRank.has(x)) ?? w;
      };
      return capByFrequency(lex, out, 120, base);
    },
  },
  {
    id: 'subj',
    parcours: 'conjugaisons',
    label: 'Subjonctif imparfait en -ASSE',
    description: 'Que j’aimasse, que tu chantasses… des sept et huit lettres utiles.',
    build: (lex) => {
      const out: string[] = [];
      for (const n of [6, 7, 8]) {
        for (const w of lex.wordsOfLength(n)) {
          const m = /^(.+)(ASSE|ASSES)$/.exec(w);
          if (m && lex.has(m[1] + 'ER')) out.push(w);
        }
      }
      return capByFrequency(lex, out, 120, (w) => w.replace(/ASSES?$/, 'ER'));
    },
  },
  {
    id: 'pluriels-x',
    parcours: 'affixes',
    label: 'Pluriels en X',
    description: 'Bijoux, cailloux, landaus ou landaux ? Les pluriels en X.',
    build: (lex) =>
      [3, 4, 5, 6, 7, 8].flatMap((n) =>
        lex.wordsOfLength(n).filter((w) => w.endsWith('X') && /(AU|EU|OU)X$/.test(w) && lex.has(w.slice(0, -1))),
      ),
  },
  {
    id: 're-verbes',
    parcours: 'affixes',
    label: 'Verbes en RE-',
    description: 'Les verbes courants qui acceptent le préfixe RE- (et ceux qui le refusent).',
    build: (lex) => {
      const out: string[] = [];
      for (const n of [6, 7, 8, 9]) for (const w of lex.wordsOfLength(n)) if (w.startsWith('RE') && /(ER|IR|RE)$/.test(w) && lex.has(w.slice(2))) out.push(w);
      return capByFrequency(lex, out, 150, (w) => w.slice(2));
    },
  },
  {
    id: 'q-sans-u',
    parcours: 'themes',
    label: 'Q sans U',
    description: 'Les mots où le Q n’est pas suivi d’un U : COQ, QAT, FAQIR…',
    build: (lex) => [2, 3, 4, 5, 6, 7, 8].flatMap((n) => lex.wordsOfLength(n).filter((w) => /Q(?!U)/.test(w))),
  },
  {
    id: 'sans-voyelle',
    parcours: 'themes',
    label: 'Mots sans voyelle',
    description: 'Les mots sans A, E, I, O, U ni Y : précieux en fin de partie.',
    build: (lex) => [2, 3, 4, 5, 6].flatMap((n) => lex.wordsOfLength(n).filter((w) => !/[AEIOUY]/.test(w))),
  },
];

const cache = new Map<string, string[]>();

export function palierWords(lex: Lexicon, p: Palier): string[] {
  let l = cache.get(p.id);
  if (!l) {
    l = [...new Set(p.build(lex))].sort();
    if (!p.id.startsWith('perso:')) cache.set(p.id, l);
  }
  return l;
}

export function customPalier(list: { id: string; name: string; words: string[] }): Palier {
  return {
    id: `perso:${list.id}`,
    parcours: 'themes',
    label: list.name,
    description: 'Liste ajoutée pour vous dans l’Atelier.',
    build: (lex) => list.words.map((w) => w.toUpperCase()).filter((w) => lex.has(w)),
  };
}

export function masteryPct(words: string[], mastery: Record<string, { streak: number }> | undefined): number {
  if (!words.length) return 0;
  const ok = words.filter((w) => (mastery?.[w]?.streak ?? 0) >= 2).length;
  return Math.round((ok / words.length) * 100);
}
