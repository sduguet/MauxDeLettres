import { useEffect, useRef, useState } from 'react';
import { Link, NavLink } from 'react-router';
import { useStreak, currentStreak, weekDays, MAX_FREEZES } from '../store/streak';
import { useNotebook, dueEntries } from '../store/notebook';
import { useSettings } from '../store/settings';
import { today } from '../lib/dates';
import { IconBook, IconChevronDown, IconCollapse, IconExpand, IconGrid, IconPlay, IconSnow } from './Icons';

const FlameIcon = ({ size = 28 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className="mdl-flame__icon">
    <path d="M12 2c1 3.5 5 5.5 5 11a5 5 0 0 1-10 0c0-2.3 1-3.8 2.2-5 .2 1.6.9 2.7 2 3.2C10.7 8 11.3 5 12 2z" fill="var(--c-accent)" />
    <path d="M12 12.5c.6 1.6 2.3 2.3 2.3 4.3a2.3 2.3 0 0 1-4.6 0c0-1.1.5-1.9 1.1-2.5.1.7.4 1.1.9 1.3-.1-1.2 0-2.1.3-3.1z" fill="var(--c-highlight)" />
  </svg>
);

export function StreakFlame({ inline }: { inline?: boolean }) {
  const played = useStreak((s) => s.played);
  const frozen = useStreak((s) => s.frozen);
  const freezes = useStreak((s) => s.freezes);
  const threshold = useSettings((s) => s.streakThreshold);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const n = currentStreak(played, frozen);
  const week = weekDays();
  const weekCount = week.filter((d) => d.state === 'joue').length;
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);
  if (inline)
    return (
      <p className="mdl-flame-inline">
        <FlameIcon size={24} /> {n} jour{n > 1 ? 's' : ''} de suite · {weekCount} jour{weekCount > 1 ? 's' : ''} sur 7 cette semaine
      </p>
    );
  return (
    <div className="mdl-flame" ref={ref}>
      <button type="button" className="mdl-flame__btn" aria-expanded={open} onClick={() => setOpen((o) => !o)} aria-label={`Votre régularité : ${n} jour${n > 1 ? 's' : ''} de suite`}>
        <FlameIcon />
        <span className="mdl-flame__n">{n}</span>
        <span className="mdl-flame__unit">jour{n > 1 ? 's' : ''}</span>
      </button>
      {open && (
        <div className="mdl-popover" role="dialog" aria-label="Votre régularité">
          <h3>Votre régularité</h3>
          <p className="mdl-popover__big">
            <FlameIcon size={24} /> {n === 0 ? 'Votre série commence aujourd’hui.' : `${n} jour${n > 1 ? 's' : ''} de suite`}
          </p>
          <p>Cette semaine : {weekCount} jour{weekCount > 1 ? 's' : ''} sur 7</p>
          <div className="mdl-week">
            {week.map((d, i) => (
              <div key={d.day} className={`mdl-week__day is-${d.state} ${d.day === today() ? 'is-today' : ''}`}>
                <span className="mdl-week__label">{'LMMJVSD'[i]}</span>
                <span className="mdl-week__dot" role="img" aria-label={d.state === 'joue' ? 'joué' : d.state === 'gel' ? 'gel utilisé' : d.state === 'manque' ? 'pas joué' : 'à venir'}>
                  {d.state === 'gel' && <IconSnow size={16} />}
                </span>
              </div>
            ))}
          </div>
          <ul className="mdl-week__legend">
            <li><span className="mdl-week__dot is-joue" aria-hidden /> joué</li>
            <li><span className="mdl-week__dot is-gel" aria-hidden><IconSnow size={14} /></span> gel</li>
            <li><span className="mdl-week__dot is-manque" aria-hidden /> pas joué</li>
            <li><span className="mdl-week__dot is-avenir" aria-hidden /> à venir</li>
          </ul>
          <p>
            Gels disponibles : <strong>{freezes > 0 ? freezes : 'aucun'}</strong> ({MAX_FREEZES} au maximum)
          </p>
          <p className="mdl-hint">Vous gagnez un gel tous les 7 jours joués ; il protège votre série un jour d’absence.</p>
          <p className="mdl-hint">
            {threshold
              ? 'Un jour compte dès que vous obtenez au moins 80 % au puzzle du jour, ou que vous faites une étape de votre séance.'
              : 'Un jour compte dès que vous terminez le puzzle du jour ou une étape de votre séance.'}
          </p>
        </div>
      )}
    </div>
  );
}

export function AppHeader() {
  const entries = useNotebook((s) => s.entries);
  const due = dueEntries(entries).length;
  const [menu, setMenu] = useState(false);
  const [fs, setFs] = useState(!!document.fullscreenElement);
  const menuRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onFs = () => setFs(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);
  useEffect(() => {
    if (!menu) return;
    const close = (e: MouseEvent) => !menuRef.current?.contains(e.target as Node) && setMenu(false);
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setMenu(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', esc);
    };
  }, [menu]);
  const toggleFs = () => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => undefined);
    else document.documentElement.requestFullscreen().catch(() => undefined);
  };
  return (
    <header className="mdl-header">
      <div className="mdl-header__inner">
        <Link to="/" className="mdl-logo" aria-label="Maux de lettres, accueil">
          Mau<span className="mdl-logo__x">x</span> de lettres
        </Link>
        <nav className="mdl-nav__main" aria-label="Navigation principale">
          <NavLink to="/puzzle-du-jour" className="mdl-nav__btn">
            <IconGrid /> Puzzle du jour
          </NavLink>
          <NavLink to="/seance" className="mdl-nav__btn">
            <IconPlay /> Ma séance
          </NavLink>
          <NavLink to="/carnet" className="mdl-nav__btn">
            <IconBook /> Mon carnet
            {due > 0 && <span className="mdl-badge mdl-badge--info mdl-nav__count">{due}</span>}
          </NavLink>
        </nav>
        <div className="mdl-header__right">
          <StreakFlame />
          <nav className="mdl-nav__secondary" aria-label="Navigation secondaire">
            <NavLink to="/exercices">Tous les exercices</NavLink>
            <NavLink to="/progression">Ma progression</NavLink>
            <NavLink to="/reglages">Réglages</NavLink>
          </nav>
          <div className="mdl-menu" ref={menuRef}>
            <button type="button" className="mdl-btn mdl-btn--ghost mdl-menu__btn" aria-expanded={menu} onClick={() => setMenu((m) => !m)}>
              Plus <IconChevronDown size={18} />
            </button>
            {menu && (
              <div className="mdl-menu__list" role="menu" onClick={() => setMenu(false)}>
                <Link role="menuitem" to="/exercices">Tous les exercices</Link>
                <Link role="menuitem" to="/progression">Ma progression</Link>
                <Link role="menuitem" to="/reglages">Réglages</Link>
                <hr />
                <Link role="menuitem" to="/atelier">Atelier</Link>
              </div>
            )}
          </div>
          <button type="button" className="mdl-btn mdl-btn--ghost mdl-btn--icon" onClick={toggleFs} aria-label={fs ? 'Quitter le plein écran' : 'Plein écran'} title={fs ? 'Quitter le plein écran' : 'Plein écran'}>
            {fs ? <IconCollapse /> : <IconExpand />}
          </button>
        </div>
      </div>
    </header>
  );
}
