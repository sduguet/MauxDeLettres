/** Primitives d'interface (boutons, cartes, badges, retours, barres, champs…). */
import { useEffect, useId, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

type BtnVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

export function Button({
  variant = 'secondary',
  size = 'md',
  kbd,
  icon,
  loading,
  className = '',
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: BtnVariant;
  size?: 'md' | 'lg' | 'icon';
  kbd?: string;
  icon?: ReactNode;
  loading?: boolean;
}) {
  return (
    <button
      type="button"
      className={`mdl-btn mdl-btn--${variant} mdl-btn--${size} ${className}`}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? <span className="mdl-spinner" aria-hidden /> : icon}
      {children}
      {kbd && <Kbd>{kbd}</Kbd>}
    </button>
  );
}

export const Kbd = ({ children }: { children: ReactNode }) => <kbd className="mdl-kbd">{children}</kbd>;

export function Card({ children, className = '', hero }: { children: ReactNode; className?: string; hero?: boolean }) {
  return <section className={`mdl-card ${hero ? 'mdl-card--hero' : ''} ${className}`}>{children}</section>;
}

export type BadgeVariant = 'neutral' | 'info' | 'success' | 'error' | 'warning' | 'ods-in' | 'ods-out' | 'level' | 'joker';

export function Badge({ variant = 'neutral', children }: { variant?: BadgeVariant; children: ReactNode }) {
  const icon = variant === 'success' ? '✓ ' : variant === 'error' ? '× ' : '';
  return (
    <span className={`mdl-badge mdl-badge--${variant}`}>
      {icon}
      {children}
    </span>
  );
}

export function Feedback({ kind, title, children }: { kind: 'success' | 'error' | 'info'; title: string; children?: ReactNode }) {
  const icon = kind === 'success' ? '✓' : kind === 'error' ? '×' : 'i';
  return (
    <div className={`mdl-feedback mdl-feedback--${kind}`} role="status" aria-live="polite">
      <span className="mdl-feedback__icon" aria-hidden>
        {icon}
      </span>
      <div>
        <strong>{title}</strong>
        {children && <div className="mdl-feedback__body">{children}</div>}
      </div>
    </div>
  );
}

export function ProgressBar({ value, max = 100, label, mark }: { value: number; max?: number; label?: string; mark?: number }) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return (
    <div className="mdl-progress">
      <div className="mdl-progress__track" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
        <div className="mdl-progress__fill" style={{ width: `${pct}%` }} />
        {mark !== undefined && <div className="mdl-progress__mark" style={{ left: `${mark}%` }} aria-hidden />}
      </div>
      {label && <span className="mdl-progress__label">{label}</span>}
    </div>
  );
}

export function StepsBar({ total, current, label }: { total: number; current: number; label?: string }) {
  return (
    <div className="mdl-steps">
      {label && <div className="mdl-steps__label">{label}</div>}
      <div className="mdl-steps__row" aria-hidden>
        {Array.from({ length: total }, (_, i) => (
          <span key={i} className={`mdl-steps__seg ${i < current ? 'is-done' : i === current ? 'is-current' : ''}`} />
        ))}
      </div>
    </div>
  );
}

export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: T; label: ReactNode; help?: string }[];
  value: T;
  onChange: (v: T) => void;
  label?: string;
}) {
  const name = useId();
  return (
    <div className="mdl-segmented" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <label key={String(o.value)} className={`mdl-segmented__opt ${o.value === value ? 'is-active' : ''}`}>
          <input type="radio" name={name} checked={o.value === value} onChange={() => onChange(o.value)} />
          <span className="mdl-segmented__label">{o.label}</span>
          {o.help && <span className="mdl-segmented__help">{o.help}</span>}
        </label>
      ))}
    </div>
  );
}

export function Switch({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  const id = useId();
  return (
    <div className="mdl-switch-row">
      <label htmlFor={id} className="mdl-switch-row__label">
        {label}
        {hint && <span className="mdl-hint">{hint}</span>}
      </label>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        className={`mdl-switch ${checked ? 'is-on' : ''}`}
        onClick={() => onChange(!checked)}
      >
        <span className="mdl-switch__track">
          <span className="mdl-switch__thumb" />
        </span>
        <span className="mdl-switch__state">{checked ? 'Activé' : 'Désactivé'}</span>
      </button>
    </div>
  );
}

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mdl-empty">
      <svg width="96" height="96" viewBox="0 0 96 96" aria-hidden>
        <rect x="16" y="16" width="64" height="64" rx="10" fill="none" stroke="var(--c-line-strong)" strokeWidth="3" />
        <text x="48" y="60" textAnchor="middle" fontSize="36" fontFamily="var(--font-tile)" fill="var(--c-line-strong)">
          M
        </text>
      </svg>
      <h2>{title}</h2>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}

export function Skeleton({ lines = 2 }: { lines?: number }) {
  return (
    <div className="mdl-skeleton" aria-hidden>
      {Array.from({ length: lines }, (_, i) => (
        <div key={i} className="mdl-skeleton__line" style={{ width: `${90 - i * 20}%` }} />
      ))}
    </div>
  );
}

export function Modal({
  open,
  title,
  onClose,
  children,
  actions,
  size = 'md',
  dismissable = true,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children?: ReactNode;
  actions?: ReactNode;
  size?: 'md' | 'lg';
  dismissable?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  // onClose est souvent une fonction recréée à chaque rendu : on la garde dans une référence
  // pour ne pas relancer l'effet (et voler le focus) à chaque rendu du parent.
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    const node = ref.current;
    const focusables = () =>
      Array.from(node?.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])') ?? []).filter(
        (el) => !el.hasAttribute('disabled'),
      );
    const initial = node?.querySelector<HTMLElement>('[data-autofocus]') ?? focusables()[0];
    initial?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && dismissable) {
        e.stopPropagation();
        closeRef.current();
      }
      if (e.key === 'Tab') {
        const f = focusables();
        if (!f.length) return;
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('keydown', onKey, true);
      prev?.focus?.();
    };
  }, [open, dismissable]);
  if (!open) return null;
  return createPortal(
    <div className="mdl-overlay" onMouseDown={(e) => e.target === e.currentTarget && dismissable && onClose()}>
      <div ref={ref} className={`mdl-modal mdl-modal--${size}`} role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <div className="mdl-modal__head">
          <h2 id={titleId}>{title}</h2>
          {dismissable && (
            <button type="button" className="mdl-btn mdl-btn--ghost mdl-modal__close" onClick={onClose}>
              Fermer ×
            </button>
          )}
        </div>
        <div className="mdl-modal__body">{children}</div>
        {actions && <div className="mdl-modal__actions">{actions}</div>}
      </div>
    </div>,
    document.body,
  );
}

export function Confirm({
  open,
  title,
  children,
  confirmLabel,
  cancelLabel = 'Annuler',
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  children?: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Modal
      open={open}
      title={title}
      onClose={onCancel}
      actions={
        <>
          <Button variant="secondary" onClick={onCancel} data-autofocus>
            {cancelLabel}
          </Button>
          <Button variant="primary" onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      {children}
    </Modal>
  );
}

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: { value: T; label: ReactNode }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div
      className="mdl-tabs"
      role="tablist"
      onKeyDown={(e) => {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        const i = tabs.findIndex((t) => t.value === value);
        const n = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
        onChange(n.value);
      }}
    >
      {tabs.map((t) => (
        <button
          key={t.value}
          type="button"
          role="tab"
          aria-selected={t.value === value}
          tabIndex={t.value === value ? 0 : -1}
          className={`mdl-tabs__tab ${t.value === value ? 'is-active' : ''}`}
          onClick={() => onChange(t.value)}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

export function LetterGrid({
  selected,
  onToggle,
  result,
  disabled,
}: {
  selected: Set<string>;
  onToggle: (l: string) => void;
  result?: { good: Set<string> };
  disabled?: boolean;
}) {
  return (
    <div className="mdl-lettergrid">
      {'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((l) => {
        const sel = selected.has(l);
        let state = '';
        if (result) {
          const good = result.good.has(l);
          state = sel && good ? 'is-good' : sel && !good ? 'is-bad' : !sel && good ? 'is-missed' : '';
        }
        return (
          <button
            key={l}
            type="button"
            aria-pressed={sel}
            disabled={disabled}
            className={`mdl-lettergrid__btn ${sel ? 'is-selected' : ''} ${state}`}
            onClick={() => onToggle(l)}
            aria-label={`${l}${state === 'is-good' ? ', juste' : state === 'is-bad' ? ', fausse' : state === 'is-missed' ? ', oubliée' : ''}`}
          >
            {l}
            {state === 'is-good' && <span className="mdl-lettergrid__mark">✓</span>}
            {state === 'is-bad' && <span className="mdl-lettergrid__mark">×</span>}
          </button>
        );
      })}
    </div>
  );
}

export function WordInput({
  value,
  onChange,
  onSubmit,
  label,
  maxLength = 15,
  disabled,
  autoFocus = true,
  allowBlank,
}: {
  value: string;
  onChange: (v: string) => void;
  onSubmit: () => void;
  label: string;
  maxLength?: number;
  disabled?: boolean;
  autoFocus?: boolean;
  allowBlank?: boolean;
}) {
  const id = useId();
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (autoFocus && !disabled) ref.current?.focus();
  }, [autoFocus, disabled]);
  return (
    <div className="mdl-field">
      <label htmlFor={id} className="mdl-field__label">
        {label}
      </label>
      <input
        ref={ref}
        id={id}
        className="mdl-wordinput"
        value={value}
        maxLength={maxLength}
        disabled={disabled}
        autoComplete="off"
        spellCheck={false}
        autoCapitalize="characters"
        onChange={(e) => {
          const v = e.target.value
            .normalize('NFD')
            .replace(/[̀-ͯ]/g, '')
            .toUpperCase()
            .replace(allowBlank ? /[^A-Z?* ]/g : /[^A-Z]/g, '');
          onChange(v);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            onSubmit();
          }
        }}
      />
    </div>
  );
}

/** Champ libellé. Avec `group` (choix multiples comme Segmented), rend un fieldset : pas de label imbriqué. */
export function Field({ label, children, hint, group }: { label: string; children: ReactNode; hint?: string; group?: boolean }) {
  if (group)
    return (
      <fieldset className="mdl-field" style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
        <legend className="mdl-field__label">{label}</legend>
        {children}
        {hint && <span className="mdl-hint">{hint}</span>}
      </fieldset>
    );
  return (
    <label className="mdl-field">
      <span className="mdl-field__label">{label}</span>
      {children}
      {hint && <span className="mdl-hint">{hint}</span>}
    </label>
  );
}
