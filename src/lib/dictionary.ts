/**
 * Chargement du dictionnaire (fil principal + worker), avec mise en cache durable (Cache Storage).
 */
import { create } from 'zustand';
import { Dawg } from '../engine/dawg';
import { Lexicon } from '../engine/lexicon';
import type { EngineApi } from '../workers/engine.worker';

export interface DictMeta {
  edition: string;
  hash: string;
  totalWords: number;
  playableWords: number;
}

interface DictState {
  status: 'idle' | 'loading' | 'ready' | 'error';
  progress: number | null;
  error: string | null;
  meta: DictMeta | null;
}

export const useDictionary = create<DictState>(() => ({ status: 'idle', progress: 0, error: null, meta: null }));

let lexicon: Lexicon | null = null;
let worker: Worker | null = null;
let workerReady: Promise<void> | null = null;
let loading: Promise<void> | null = null;

export function getLexicon(): Lexicon {
  if (!lexicon) throw new Error('Dictionnaire non chargé');
  return lexicon;
}

export const isDictionaryReady = () => lexicon !== null;

async function fetchCached(cache: Cache | null, url: string, onProgress?: (p: number | null) => void): Promise<Response> {
  if (cache) {
    const hit = await cache.match(url);
    if (hit) {
      onProgress?.(1);
      return hit;
    }
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} : HTTP ${res.status}`);
  let body: ArrayBuffer;
  const total = Number(res.headers.get('content-length')) || 0;
  if (onProgress && res.body && total) {
    const reader = res.body.getReader();
    const chunks: Uint8Array[] = [];
    let received = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      received += value.length;
      onProgress(Math.min(0.99, received / total));
    }
    const all = new Uint8Array(received);
    let o = 0;
    for (const c of chunks) {
      all.set(c, o);
      o += c.length;
    }
    body = all.buffer;
  } else {
    onProgress?.(null);
    body = await res.arrayBuffer();
  }
  const copy = new Response(body, { headers: { 'content-type': res.headers.get('content-type') ?? 'application/octet-stream' } });
  if (cache) await cache.put(url, copy.clone()).catch(() => undefined);
  return copy;
}

export function loadDictionary(): Promise<void> {
  if (loading) return loading;
  useDictionary.setState({ status: 'loading', progress: 0, error: null });
  loading = (async () => {
    const metaRes = await fetch('/dict/meta.json', { cache: 'no-cache' }).catch(() => null);
    let meta: DictMeta | null = metaRes && metaRes.ok ? await metaRes.json() : null;
    let cache: Cache | null = null;
    if ('caches' in window) {
      try {
        const name = `mdl-dict-${meta?.hash ?? 'hors-ligne'}`;
        if (meta) {
          for (const k of await caches.keys()) if (k.startsWith('mdl-dict-') && k !== name) await caches.delete(k);
          cache = await caches.open(name);
        } else {
          // Hors connexion : on reprend le dernier dictionnaire en cache.
          const keys = (await caches.keys()).filter((k) => k.startsWith('mdl-dict-'));
          if (keys.length) cache = await caches.open(keys[0]);
        }
      } catch {
        cache = null;
      }
    }
    const dawgRes = await fetchCached(cache, '/dict/ods9.dawg', (p) => useDictionary.setState({ progress: p }));
    const dawgBuf = await dawgRes.arrayBuffer();
    const text = async (u: string) => (await (await fetchCached(cache, u)).text()).split('\n').filter(Boolean);
    const [frequent, entrants, sortants] = await Promise.all([text('/dict/frequents.txt'), text('/dict/entrants.txt'), text('/dict/sortants.txt')]);
    if (!meta) meta = { edition: 'ODS9', hash: 'hors-ligne', totalWords: 0, playableWords: 0 };
    lexicon = new Lexicon(new Dawg(new Uint32Array(dawgBuf)), frequent, entrants, sortants);
    worker = new Worker(new URL('../workers/engine.worker.ts', import.meta.url), { type: 'module' });
    workerReady = new Promise<void>((resolve, reject) => {
      const w = worker!;
      const onMsg = (e: MessageEvent) => {
        if (e.data?.type === 'ready') {
          w.removeEventListener('message', onMsg);
          resolve();
        }
      };
      w.addEventListener('message', onMsg);
      w.addEventListener('error', (e) => reject(new Error(e.message || 'Erreur du moteur de calcul')));
    });
    worker.addEventListener('message', onWorkerMessage);
    worker.postMessage({ type: 'init', dawg: dawgBuf.slice(0), frequent, entrants, sortants });
    useDictionary.setState({ status: 'ready', progress: 1, meta });
  })().catch((err) => {
    loading = null;
    useDictionary.setState({ status: 'error', error: err instanceof Error ? err.message : String(err) });
    throw err;
  });
  return loading;
}

let nextId = 1;
const pending = new Map<number, { resolve: (v: unknown) => void; reject: (e: Error) => void }>();

function onWorkerMessage(e: MessageEvent) {
  const { id, result, error } = e.data ?? {};
  if (!id) return;
  const p = pending.get(id);
  if (!p) return;
  pending.delete(id);
  if (error) p.reject(new Error(error));
  else p.resolve(result);
}

/** Appelle une fonction du moteur dans le worker. */
export async function engine<K extends keyof EngineApi>(fn: K, ...args: Parameters<EngineApi[K]>): Promise<ReturnType<EngineApi[K]>> {
  await loadDictionary();
  await workerReady;
  const id = nextId++;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve: resolve as (v: unknown) => void, reject });
    worker!.postMessage({ id, fn, args });
  });
}
