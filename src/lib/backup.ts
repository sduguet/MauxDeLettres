/** Sauvegarde et restauration de la progression (fichier JSON). */
import { today } from './dates';

const KEYS = ['mdl-settings', 'mdl-progress', 'mdl-notebook', 'mdl-streak', 'mdl-daily', 'mdl-content'];

export function exportProgress(): string {
  const data: Record<string, unknown> = {};
  for (const k of KEYS) {
    const v = localStorage.getItem(k);
    if (v) data[k] = JSON.parse(v);
  }
  return JSON.stringify({ format: 'maux-de-lettres-sauvegarde', version: 1, date: today(), data }, null, 1);
}

export function importProgress(text: string): boolean {
  const parsed = JSON.parse(text);
  if (parsed?.format !== 'maux-de-lettres-sauvegarde' || typeof parsed.data !== 'object') return false;
  for (const k of KEYS) {
    if (parsed.data[k]) localStorage.setItem(k, JSON.stringify(parsed.data[k]));
  }
  return true;
}

export function resetAll() {
  for (const k of KEYS) localStorage.removeItem(k);
  localStorage.removeItem('mdl-definitions');
}

export function downloadFile(name: string, content: string) {
  const blob = new Blob([content], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function pickFile(): Promise<string | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json,.json';
    input.onchange = () => {
      const f = input.files?.[0];
      if (!f) return resolve(null);
      f.text().then(resolve, () => resolve(null));
    };
    input.click();
  });
}
