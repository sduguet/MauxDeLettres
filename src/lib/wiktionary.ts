/**
 * Définitions courtes depuis le Wiktionnaire (API publique, CORS ouvert), avec cache local.
 * Les mots ODS sont sans accents : on cherche la page dont le titre, une fois désaccentué, correspond.
 */
const CACHE_KEY = 'mdl-definitions';
const MAX_CACHE = 400;
const API = 'https://fr.wiktionary.org/w/api.php';

export interface Definition {
  title: string;
  lines: string[];
  url: string;
}

type Cache = Record<string, Definition | null>;

function readCache(): Cache {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY) ?? '{}');
  } catch {
    return {};
  }
}

function writeCache(c: Cache) {
  const keys = Object.keys(c);
  if (keys.length > MAX_CACHE) for (const k of keys.slice(0, keys.length - MAX_CACHE)) delete c[k];
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(c));
  } catch {
    /* stockage plein : tant pis pour le cache */
  }
}

const fold = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/œ/g, 'oe').replace(/æ/g, 'ae').toUpperCase().replace(/[^A-Z]/g, '');

export const wiktionaryUrl = (title: string) => `https://fr.wiktionary.org/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}`;

/** Nettoie une ligne de wikicode en texte lisible. */
export function cleanWikitext(line: string): string {
  let s = line.replace(/^#+\s*/, '');
  // Modèles de registre / domaine : {{familier|fr}} → (Familier)
  s = s.replace(/\{\{(lien|l)\|([^|}]+)[^}]*\}\}/g, '$2');
  s = s.replace(/\{\{w\|([^|}]+)[^}]*\}\}/g, '$1');
  s = s.replace(/\{\{term\|([^|}]+)[^}]*\}\}/g, '($1)');
  s = s.replace(/\{\{([a-zéèêàçûôî -]+)\|fr\}\}/gi, (_m, t: string) => `(${t.charAt(0).toUpperCase()}${t.slice(1)})`);
  s = s.replace(/\{\{[^{}]*\}\}/g, '');
  s = s.replace(/\[\[(?:[^\]|]*\|)?([^\]]+)\]\]/g, '$1');
  s = s.replace(/'''?/g, '');
  s = s.replace(/<[^>]+>/g, '');
  s = s.replace(/\s+/g, ' ').replace(/\s([,.;:])/g, '$1').replace(/^\(\)\s*/, '').trim();
  return s;
}

export function extractDefinitions(wikitext: string, max = 2): string[] {
  const start = wikitext.search(/==\s*\{\{langue\|fr\}\}\s*==/);
  if (start < 0) return [];
  const rest = wikitext.slice(start + 10);
  const end = rest.search(/\n==\s*\{\{langue\|/);
  const section = end >= 0 ? rest.slice(0, end) : rest;
  const out: string[] = [];
  for (const line of section.split('\n')) {
    if (/^#(?![*:#])/.test(line)) {
      const clean = cleanWikitext(line);
      if (clean.length > 1) out.push(clean);
      if (out.length >= max) break;
    }
  }
  return out;
}

async function apiGet(params: Record<string, string>, signal?: AbortSignal) {
  const qs = new URLSearchParams({ ...params, format: 'json', origin: '*' });
  const res = await fetch(`${API}?${qs}`, { signal });
  if (!res.ok) throw new Error(`Wiktionnaire : HTTP ${res.status}`);
  return res.json();
}

export async function fetchDefinition(word: string, signal?: AbortSignal): Promise<Definition | null> {
  const key = word.toUpperCase();
  const cache = readCache();
  if (key in cache) return cache[key];
  const search = await apiGet({ action: 'query', list: 'search', srsearch: key.toLowerCase(), srlimit: '15', srnamespace: '0' }, signal);
  const titles: string[] = (search?.query?.search ?? []).map((r: { title: string }) => r.title);
  const candidates = titles.filter((t) => fold(t) === key);
  // On privilégie les noms communs (minuscule) aux noms propres.
  candidates.sort((a, b) => Number(a[0] !== a[0].toLowerCase()) - Number(b[0] !== b[0].toLowerCase()));
  let def: Definition | null = null;
  for (const title of candidates.slice(0, 3)) {
    const page = await apiGet({ action: 'parse', page: title, prop: 'wikitext', redirects: '1' }, signal);
    const text: string | undefined = page?.parse?.wikitext?.['*'];
    if (!text) continue;
    const lines = extractDefinitions(text);
    if (lines.length) {
      def = { title, lines, url: wiktionaryUrl(title) };
      break;
    }
  }
  const c = readCache();
  c[key] = def;
  writeCache(c);
  return def;
}
