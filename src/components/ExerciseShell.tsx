/** Gabarit commun des exercices : en-tête, consigne, zone, actions. */
import { useRef, type ReactNode } from 'react';
import { useBlocker, useNavigate } from 'react-router';
import { Button, Confirm } from './ui';
import { useSettings } from '../store/settings';

export interface ShellProps {
  title: string;
  level?: string;
  prompt?: ReactNode;
  progress?: ReactNode;
  layout: 'board' | 'center';
  board?: ReactNode;
  children: ReactNode;
  actions?: ReactNode;
  feedback?: ReactNode;
  /** Demande une confirmation avant de quitter. */
  guardQuit?: boolean;
  onQuit?: () => void;
  quitLabel?: string;
  quitTo?: string;
  topRight?: ReactNode;
  blurred?: boolean;
}

export function ExerciseShell({
  title,
  level,
  prompt,
  progress,
  layout,
  board,
  children,
  actions,
  feedback,
  guardQuit,
  onQuit,
  quitLabel = '← Quitter',
  quitTo = '/',
  topRight,
}: ShellProps) {
  const navigate = useNavigate();
  const guardRef = useRef(!!guardQuit);
  guardRef.current = !!guardQuit;
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      guardRef.current && nextLocation.pathname !== currentLocation.pathname && !(nextLocation.state as { leave?: boolean } | null)?.leave,
  );
  const quit = () => (onQuit ? onQuit() : navigate(quitTo));
  const head = (
    <>
      <div className="mdl-ex__top">
        <Button variant="ghost" onClick={quit}>
          {quitLabel}
        </Button>
        <div className="mdl-ex__progress">{topRight ?? progress}</div>
      </div>
      <div className="mdl-ex__eyebrow">
        {title}
        {level && ` · ${level}`}
      </div>
      {prompt && <div className="mdl-ex__prompt">{prompt}</div>}
    </>
  );
  return (
    <div className={`mdl-ex mdl-ex--${layout}`}>
      {layout === 'board' ? (
        <>
          <div className="mdl-ex__boardzone">{board}</div>
          <aside className="mdl-ex__panel">
            {head}
            <div className="mdl-ex__panelbody">{children}</div>
            {feedback && <div className="mdl-ex__feedback">{feedback}</div>}
            {actions && <div className="mdl-ex__actions">{actions}</div>}
          </aside>
        </>
      ) : (
        <div className="mdl-ex__center">
          {head}
          {layout === 'center' && progress && topRight && <div className="mdl-ex__subprogress">{progress}</div>}
          <div className="mdl-ex__stage">{children}</div>
          {feedback && <div className="mdl-ex__feedback">{feedback}</div>}
          {actions && <div className="mdl-ex__actions mdl-ex__actions--row">{actions}</div>}
        </div>
      )}
      <Confirm
        open={blocker.state === 'blocked'}
        title="Quitter l’exercice ?"
        confirmLabel="Quitter"
        cancelLabel="Rester"
        onCancel={() => blocker.reset?.()}
        onConfirm={() => blocker.proceed?.()}
      >
        Votre progression dans cet exercice ne sera pas enregistrée.
      </Confirm>
    </div>
  );
}

/** Contrôle segmenté « sûre / pas sûre », facultatif. */
export function ConfidenceToggle({ value, onChange }: { value: boolean | null; onChange: (v: boolean | null) => void }) {
  const enabled = useSettings((s) => s.confidence);
  if (!enabled) return null;
  return (
    <div className="mdl-confidence">
      <span className="mdl-confidence__label">Avant de valider (facultatif) :</span>
      <div className="mdl-confidence__row" role="radiogroup" aria-label="Confiance">
        <button type="button" role="radio" aria-checked={value === true} className={`mdl-confidence__btn ${value === true ? 'is-active' : ''}`} onClick={() => onChange(value === true ? null : true)}>
          Je suis sûre
        </button>
        <button type="button" role="radio" aria-checked={value === false} className={`mdl-confidence__btn ${value === false ? 'is-active' : ''}`} onClick={() => onChange(value === false ? null : false)}>
          Je ne suis pas sûre
        </button>
      </div>
    </div>
  );
}

export function appreciation(pct: number): string {
  if (pct >= 95) return 'Remarquable.';
  if (pct >= 85) return 'Très belle partie.';
  if (pct >= 70) return 'Bonne partie.';
  if (pct >= 50) return 'Partie correcte : le corrigé vous montrera où gagner des points.';
  return 'Partie difficile. Les coups manqués sont dans votre carnet.';
}

export function ResultSummary({
  eyebrow,
  big,
  sub,
  pct,
  phrase,
  facts,
  actions,
  children,
}: {
  eyebrow: string;
  big: string;
  sub?: string;
  pct?: number;
  phrase?: string;
  facts?: ReactNode[];
  actions?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <section className="mdl-result">
      <div className="mdl-result__eyebrow">{eyebrow}</div>
      <div className="mdl-result__head">
        <div className="mdl-result__big">{big}</div>
        <div>
          {sub && <div className="mdl-result__sub">{sub}</div>}
          {phrase && <div className="mdl-result__phrase">{phrase}</div>}
        </div>
      </div>
      {pct !== undefined && (
        <div className="mdl-progress__track mdl-result__bar" aria-hidden>
          <div className="mdl-progress__fill" style={{ width: `${Math.min(100, pct)}%` }} />
        </div>
      )}
      {facts && facts.length > 0 && (
        <ul className="mdl-result__facts">
          {facts.map((f, i) => (
            <li key={i}>{f}</li>
          ))}
        </ul>
      )}
      {children}
      {actions && <div className="mdl-result__actions">{actions}</div>}
    </section>
  );
}
