/** Sac de jetons et règles de tirage du Duplicate. */
import { DISTRIBUTION, RACK_SIZE, VOWELS } from './letters';
import type { Rng } from './rng';

export function fullBag(): string[] {
  const bag: string[] = [];
  for (const [ch, n] of Object.entries(DISTRIBUTION)) for (let i = 0; i < n; i++) bag.push(ch);
  return bag;
}

/** Retire du sac les lettres présentes sur le plateau (jokers en minuscules → « ? »). */
export function bagMinusBoard(board: string, rack = ''): string[] {
  const bag = fullBag();
  const remove = (ch: string) => {
    const i = bag.indexOf(ch);
    if (i >= 0) bag.splice(i, 1);
  };
  for (const ch of board) {
    if (ch === '.') continue;
    remove(ch >= 'a' && ch <= 'z' ? '?' : ch);
  }
  for (const ch of rack) remove(ch);
  return bag;
}

const countVC = (letters: string[]) => {
  let v = 0;
  let c = 0;
  for (const ch of letters) {
    if (ch === '?') continue;
    if (VOWELS.has(ch)) v++;
    else c++;
  }
  return { v, c };
};

/**
 * Règle du Duplicate : jusqu'au 15ᵉ coup, le tirage doit contenir au moins 2 voyelles et 2 consonnes
 * (au-delà : au moins 1 de chaque). Les jokers ne comptent ni comme voyelle ni comme consonne.
 * Si le tirage ne convient pas, toutes les lettres sont remises dans le sac et l'on retire.
 */
export function rackIsValid(letters: string[], moveNumber: number, bagLeft: number): boolean {
  const need = moveNumber <= 15 ? 2 : 1;
  const { v, c } = countVC(letters);
  if (v >= need && c >= need) return true;
  // Si le sac ne permet plus de satisfaire la règle, on accepte.
  return bagLeft + letters.length < RACK_SIZE;
}

/**
 * Complète un reliquat jusqu'à 7 lettres en respectant la règle du Duplicate.
 * Renvoie le nouveau tirage et le sac restant (sans modifier l'entrée).
 */
export function drawDuplicate(rng: Rng, bagIn: string[], leave: string, moveNumber: number): { rack: string; bag: string[] } | null {
  // 1er essai : reliquat + complément.
  const first = drawN(rng, bagIn, Math.max(0, RACK_SIZE - leave.length));
  const rack = leave + first.rack;
  if (rack.length === 0) return null;
  if (rackIsValid(rack.split(''), moveNumber, first.bag.length)) return { rack, bag: first.bag };
  // Rejet : toutes les lettres retournent dans le sac, on retire 7 lettres neuves.
  const all = [...bagIn, ...leave.split('')];
  for (let attempt = 0; attempt < 500; attempt++) {
    const d = drawN(rng, all, RACK_SIZE);
    if (rackIsValid(d.rack.split(''), moveNumber, d.bag.length)) return d;
  }
  return null;
}

/** Tirage aléatoire simple de n lettres (sans contrainte). */
export function drawN(rng: Rng, bagIn: string[], n: number): { rack: string; bag: string[] } {
  const bag = [...bagIn];
  const letters: string[] = [];
  while (letters.length < n && bag.length) {
    const i = Math.floor(rng() * bag.length);
    letters.push(bag[i]);
    bag.splice(i, 1);
  }
  return { rack: letters.join(''), bag };
}
