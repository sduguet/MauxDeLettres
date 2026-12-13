import fs from 'node:fs';
import path from 'node:path';
import { Dawg } from '../dawg';

let cached: Dawg | null = null;
export function loadDawg(): Dawg {
  if (cached) return cached;
  const buf = fs.readFileSync(path.resolve(__dirname, '../../../public/dict/ods9.dawg'));
  const copy = new Uint8Array(buf.length);
  copy.set(buf);
  cached = Dawg.fromBuffer(copy.buffer);
  return cached;
}

export function loadList(name: string): string[] {
  return fs.readFileSync(path.resolve(__dirname, '../../../public/dict', name), 'utf8').split('\n').filter(Boolean);
}
