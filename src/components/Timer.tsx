/** Chronomètre calme : barre qui se vide, jamais rouge, jamais bloquant. */
import { useCallback, useEffect, useRef, useState } from 'react';

export function useCountdown(seconds: number, active: boolean, resetKey: unknown) {
  const [remaining, setRemaining] = useState(seconds * 1000);
  const [paused, setPaused] = useState(false);
  const last = useRef<number | null>(null);
  const announced = useRef(false);

  useEffect(() => {
    setRemaining(seconds * 1000);
    setPaused(false);
    announced.current = false;
    last.current = null;
  }, [seconds, resetKey]);

  useEffect(() => {
    if (!active || paused || seconds <= 0) {
      last.current = null;
      return;
    }
    const id = setInterval(() => {
      const now = performance.now();
      const dt = last.current === null ? 0 : now - last.current;
      last.current = now;
      setRemaining((r) => Math.max(0, r - dt));
    }, 250);
    return () => clearInterval(id);
  }, [active, paused, seconds]);

  const togglePause = useCallback(() => setPaused((p) => !p), []);
  return { remaining, total: seconds * 1000, paused, togglePause, expired: seconds > 0 && remaining <= 0, enabled: seconds > 0 };
}

export function Timer({
  remaining,
  total,
  paused,
  onPause,
}: {
  remaining: number;
  total: number;
  paused: boolean;
  onPause?: () => void;
}) {
  if (total <= 0) return null;
  const pct = Math.max(0, (remaining / total) * 100);
  const s = Math.ceil(remaining / 1000);
  const low = remaining / total <= 0.2;
  return (
    <div className="mdl-timer" role="timer" aria-live="off">
      <span className="mdl-timer__text">{remaining <= 0 ? 'Temps écoulé' : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`}</span>
      <span className="mdl-timer__track" aria-hidden>
        <span className={`mdl-timer__fill ${low ? 'is-low' : ''}`} style={{ width: `${pct}%` }} />
      </span>
      {onPause && remaining > 0 && (
        <button type="button" className="mdl-btn mdl-btn--secondary mdl-btn--md" onClick={onPause}>
          {paused ? '▶ Reprendre' : '❚❚ Pause'} <kbd className="mdl-kbd">3</kbd>
        </button>
      )}
    </div>
  );
}
