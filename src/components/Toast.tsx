import { useEffect, useRef, useState } from 'react';
import { create } from 'zustand';

interface ToastItem {
  id: number;
  text: string;
  undo?: () => void;
  persistent?: boolean;
}

interface ToastState {
  queue: ToastItem[];
  push: (t: Omit<ToastItem, 'id'>) => void;
  shift: () => void;
}

let n = 0;
export const useToasts = create<ToastState>((set) => ({
  queue: [],
  push: (t) => set((s) => ({ queue: [...s.queue, { ...t, id: ++n }] })),
  shift: () => set((s) => ({ queue: s.queue.slice(1) })),
}));

export const toast = (text: string, undo?: () => void) => useToasts.getState().push({ text, undo });

export function ToastHost() {
  const current = useToasts((s) => s.queue[0]);
  const shift = useToasts((s) => s.shift);
  const [paused, setPaused] = useState(false);
  const remaining = useRef(6000);
  useEffect(() => {
    remaining.current = 6000;
  }, [current?.id]);
  useEffect(() => {
    if (!current || paused || current.persistent) return;
    const start = Date.now();
    const t = setTimeout(shift, remaining.current);
    return () => {
      clearTimeout(t);
      remaining.current -= Date.now() - start;
    };
  }, [current, paused, shift]);
  if (!current) return <div role="status" aria-live="polite" className="sr-only" />;
  return (
    <div
      className="mdl-toast"
      role="status"
      aria-live="polite"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <span aria-hidden>✓</span>
      <span>{current.text}</span>
      {current.undo && (
        <button
          type="button"
          className="mdl-toast__undo"
          onClick={() => {
            current.undo?.();
            shift();
          }}
        >
          Annuler
        </button>
      )}
      <button type="button" className="mdl-toast__close" aria-label="Fermer" onClick={shift}>
        ×
      </button>
    </div>
  );
}
