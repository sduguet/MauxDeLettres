/**
 * Génération de faux mots plausibles (« pièges ») pour la validité éclair.
 * Chaque piège part d'un mot valide et applique une transformation typique des erreurs de joueurs.
 */
import type { Lexicon } from './lexicon';
import { pick, type Rng } from './rng';

export type TrapKind = 'pluriel' | 'feminin' | 'conjugaison' | 'graphie';

export const TRAP_LABELS: Record<TrapKind, string> = {
  pluriel: 'pluriel inexistant',
  feminin: 'féminin inexistant',
  conjugaison: 'conjugaison fautive',
  graphie: 'graphie voisine',
};

export interface Trap {
  word: string;
  kind: TrapKind;
  /** Mot valide dont le piège est dérivé. */
  from: string;
}

type Rule = [kind: TrapKind, from: RegExp, to: string];

const RULES: Rule[] = [
  // Pluriels
  ['pluriel', /AU$/, 'AUS'],
  ['pluriel', /EU$/, 'EUS'],
  ['pluriel', /OU$/, 'OUX'],
  ['pluriel', /AL$/, 'AUX'],
  ['pluriel', /AIL$/, 'AUX'],
  ['pluriel', /([^SXZ])$/, '$1S'],
  ['pluriel', /AUX$/, 'ALS'],
  ['pluriel', /EAU$/, 'EAUS'],
  // Féminins
  ['feminin', /([^E])$/, '$1E'],
  ['feminin', /EUR$/, 'EUSE'],
  ['feminin', /EUR$/, 'RICE'],
  ['feminin', /IF$/, 'IVE'],
  ['feminin', /ER$/, 'ERE'],
  ['feminin', /IEN$/, 'IENNE'],
  ['feminin', /ET$/, 'ETTE'],
  ['feminin', /EL$/, 'ELLE'],
  ['feminin', /ON$/, 'ONNE'],
  ['feminin', /X$/, 'SE'],
  // Conjugaisons
  ['conjugaison', /ER$/, 'ASSIONS'],
  ['conjugaison', /IR$/, 'ISSONS'],
  ['conjugaison', /IR$/, 'IMES'],
  ['conjugaison', /RE$/, 'UMES'],
  ['conjugaison', /ER$/, 'AMES'],
  ['conjugaison', /ER$/, 'ERAIENT'],
  ['conjugaison', /IR$/, 'IRENT'],
  ['conjugaison', /RE$/, 'SIONS'],
  ['conjugaison', /ER$/, 'ANT'],
  ['conjugaison', /IR$/, 'ISSAIT'],
  ['conjugaison', /RE$/, 'RAIT'],
  ['conjugaison', /OIR$/, 'OYONS'],
  ['conjugaison', /ENDRE$/, 'ENDIT'],
  ['conjugaison', /AITRE$/, 'AISSIT'],
  // Graphies voisines
  ['graphie', /([BCDFGLMNPRST])\1/, '$1'],
  ['graphie', /([AEIOU])([BCDFGLMNPRT])([AEIOU])/, '$1$2$2$3'],
  ['graphie', /PH/, 'F'],
  ['graphie', /F/, 'PH'],
  ['graphie', /Y/, 'I'],
  ['graphie', /I([^N])/, 'Y$1'],
  ['graphie', /K/, 'C'],
  ['graphie', /QU/, 'K'],
  ['graphie', /AN/, 'EN'],
  ['graphie', /EN/, 'AN'],
  ['graphie', /AI/, 'E'],
  ['graphie', /S([AEIOU])/, 'Z$1'],
  ['graphie', /Z/, 'S'],
  ['graphie', /OU/, 'OO'],
  ['graphie', /EAU/, 'AU'],
  ['graphie', /TH/, 'T'],
  ['graphie', /([AEIOU])T([AEIOU])/, '$1TH$2'],
  ['graphie', /CK/, 'K'],
  ['graphie', /W/, 'OU'],
];

export function makeTrap(lex: Lexicon, rng: Rng, source: string, kinds?: TrapKind[]): Trap | null {
  const candidates = RULES.filter(([k, re]) => (!kinds || kinds.includes(k)) && re.test(source));
  for (let attempt = 0; attempt < 6 && candidates.length; attempt++) {
    const [kind, re, to] = pick(rng, candidates);
    const word = source.replace(re, to);
    if (word !== source && word.length >= 2 && word.length <= 15 && !lex.has(word)) return { word, kind, from: source };
  }
  return null;
}

/** Produit un piège à partir de sources aléatoires (essaie plusieurs mots). */
export function randomTrap(lex: Lexicon, rng: Rng, sources: readonly string[], kinds?: TrapKind[]): Trap | null {
  for (let i = 0; i < 40; i++) {
    const t = makeTrap(lex, rng, pick(rng, sources), kinds);
    if (t) return t;
  }
  return null;
}
