#!/usr/bin/env node
/**
 * Construit les fichiers lexicaux servis par l'application (public/dict/) :
 *  - ods9.dawg : graphe acyclique de mots minimal (DAWG) des mots de 2 à 15 lettres ;
 *  - frequents.txt : mots ODS classés du plus fréquent au moins fréquent (usage courant) ;
 *  - entrants.txt / sortants.txt : différences ODS8 → ODS9 ;
 *  - meta.json : version et statistiques.
 *
 * Format binaire du DAWG : tableau Uint32 little-endian. Un nœud est une suite contiguë
 * d'arêtes triées par lettre. Arête = (premièreArêteDuFils << 7) | (dernière << 6) | (finDeMot << 5) | lettre (0-25).
 * L'index 0 est réservé (nœud sans fils). La racine commence à l'index 1.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const dataDir = path.join(root, 'data');
const outDir = path.join(root, 'public', 'dict');
fs.mkdirSync(outDir, { recursive: true });

const readList = (f) =>
  fs.readFileSync(path.join(dataDir, f), 'utf8').split(/\r?\n/).map((w) => w.trim().toUpperCase()).filter((w) => /^[A-Z]+$/.test(w));

const allWords = [...new Set(readList('ods9.txt'))].sort();
const words = allWords.filter((w) => w.length >= 2 && w.length <= 15);

// ---------- Construction incrémentale (Daciuk et al.) ----------
let nextId = 0;
const newNode = () => ({ id: nextId++, final: false, edges: new Map(), key: null });
const register = new Map();
const rootNode = newNode();

function signature(node) {
  let s = node.final ? '1' : '0';
  for (const [ch, child] of node.edges) s += ch + child.id + ',';
  return s;
}

function replaceOrRegister(node) {
  const entries = [...node.edges.entries()];
  const [lastCh, child] = entries[entries.length - 1];
  if (child.edges.size > 0) replaceOrRegister(child);
  const sig = signature(child);
  const existing = register.get(sig);
  if (existing) node.edges.set(lastCh, existing);
  else register.set(sig, child);
}

let prev = '';
for (const w of words) {
  if (w <= prev) throw new Error(`Liste non triée : ${prev} / ${w}`);
  let i = 0;
  let node = rootNode;
  while (i < w.length && node.edges.has(w[i])) {
    node = node.edges.get(w[i]);
    i++;
  }
  if (node.edges.size > 0) replaceOrRegister(node);
  for (; i < w.length; i++) {
    const n = newNode();
    node.edges.set(w[i], n);
    node = n;
  }
  node.final = true;
  prev = w;
}
replaceOrRegister(rootNode);

// ---------- Sérialisation ----------
const offsets = new Map(); // node.id -> index de la première arête
const order = [];
let cursor = 1;
const stack = [rootNode];
const seen = new Set([rootNode.id]);
while (stack.length) {
  const n = stack.pop();
  if (n.edges.size === 0) continue;
  offsets.set(n.id, cursor);
  cursor += n.edges.size;
  order.push(n);
  for (const child of n.edges.values()) {
    if (!seen.has(child.id)) {
      seen.add(child.id);
      stack.push(child);
    }
  }
}
const buf = new Uint32Array(cursor);
for (const n of order) {
  const base = offsets.get(n.id);
  const entries = [...n.edges.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1));
  entries.forEach(([ch, child], k) => {
    const childIdx = child.edges.size ? offsets.get(child.id) : 0;
    if (childIdx >= 2 ** 25) throw new Error('DAWG trop grand');
    buf[base + k] =
      ((childIdx << 7) >>> 0) | ((k === entries.length - 1 ? 1 : 0) << 6) | ((child.final ? 1 : 0) << 5) | (ch.charCodeAt(0) - 65);
  });
}
const dawgBytes = Buffer.from(buf.buffer);
fs.writeFileSync(path.join(outDir, 'ods9.dawg'), dawgBytes);

// ---------- Vérification : relire tous les mots ----------
function isWord(w) {
  let node = 1;
  let final = false;
  for (const ch of w) {
    if (node === 0) return false;
    const l = ch.charCodeAt(0) - 65;
    let found = -1;
    for (let e = node; ; e++) {
      const v = buf[e];
      if ((v & 31) === l) { found = e; break; }
      if (v & 64) break;
    }
    if (found < 0) return false;
    final = (buf[found] & 32) !== 0;
    node = buf[found] >>> 7;
  }
  return final;
}
for (const w of words) if (!isWord(w)) throw new Error(`Mot perdu : ${w}`);
for (const w of ['ZZZ', 'AAAA', 'SCRABBLEX', 'QUJ']) if (isWord(w)) throw new Error(`Faux positif : ${w}`);

// ---------- Fréquences ----------
const strip = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/œ/g, 'oe').replace(/æ/g, 'ae').toUpperCase();
const wordSet = new Set(words);
const freq = [];
const seenFreq = new Set();
for (const line of fs.readFileSync(path.join(dataDir, 'frequences-fr-50k.txt'), 'utf8').split(/\r?\n/)) {
  const w = strip(line.split(' ')[0] || '');
  if (w && wordSet.has(w) && !seenFreq.has(w)) {
    seenFreq.add(w);
    freq.push(w);
  }
}
fs.writeFileSync(path.join(outDir, 'frequents.txt'), freq.join('\n'));

const entrants = readList('ods9-entrants.txt').filter((w) => wordSet.has(w));
const sortants = readList('ods9-sortants.txt').filter((w) => !wordSet.has(w));
fs.writeFileSync(path.join(outDir, 'entrants.txt'), entrants.join('\n'));
fs.writeFileSync(path.join(outDir, 'sortants.txt'), sortants.join('\n'));

const hash = crypto.createHash('sha256').update(dawgBytes).digest('hex').slice(0, 12);
const meta = {
  edition: 'ODS9',
  hash,
  totalWords: allWords.length,
  playableWords: words.length,
  edges: cursor,
  frequent: freq.length,
  entrants: entrants.length,
  sortants: sortants.length,
};
fs.writeFileSync(path.join(outDir, 'meta.json'), JSON.stringify(meta, null, 2));
console.log(meta, `${(dawgBytes.length / 1024).toFixed(0)} Ko`);
