import { Link, useNavigate } from 'react-router';
import { useEffect, useMemo } from 'react';
import { Badge, Button } from '../components/ui';
import { InkBlob } from '../components/Blob';
import { Board } from '../components/Board';
import { StreakFlame } from '../components/AppHeader';
import { longDate, parseKey, today, daysBetween } from '../lib/dates';
import { THEMES, themeForDay, LEVEL_LABELS } from '../engine/puzzles';
import { useDaily, dailyPuzzleId } from '../store/daily';
import { useNotebook, dueEntries } from '../store/notebook';
import { usePuzzle, useTodayLevel } from '../lib/usePuzzle';
import { useProgress } from '../store/progress';
import { buildSeance } from '../lib/seance';

const THEME_PHRASE: Record<string, string> = {
  dimanche: 'le grand puzzle du dimanche',
  scrabbles: 'les scrabbles secs',
  casesCheres: 'les cases chères',
  raccords: 'les raccords',
  petitsMots: 'les petits mots',
  lettresCheres: 'les lettres chères (J, K, Q, W, X, Y, Z)',
  joker: 'le joker et la stratégie en Classique',
};

export function Home() {
  const day = today();
  const navigate = useNavigate();
  const level = useTodayLevel();
  const theme = themeForDay(parseKey(day).getDay());
  const { puzzle } = usePuzzle(day, level);
  const attempts = useDaily((s) => s.attempts);
  const seance = useDaily((s) => s.seance);
  const odsWeekStart = useDaily((s) => s.odsWeekStart);
  const entries = useNotebook((s) => s.entries);
  const weaknesses = useProgress((s) => s.weaknesses);
  const lastFocus = useDaily((s) => s.lastSeanceFocus);
  const due = dueEntries(entries).length;
  const total = Object.keys(entries).length;
  const attempt = attempts[dailyPuzzleId(day, level)] ?? Object.values(attempts).find((a) => a.date === day);
  const hour = new Date().getHours();
  const todaysSeance = seance && seance.date === day ? seance : null;
  const preview = useMemo(
    () => todaysSeance ?? buildSeance({ due, events: weaknesses, lastFocus }),
    [todaysSeance, due, weaknesses, lastFocus],
  );
  const minutes = preview.steps.reduce((s, x) => s + x.minutes, 0);
  const isSunday = parseKey(day).getDay() === 0;
  // Une semaine ODS est proposée une fois par trimestre.
  useEffect(() => {
    if (!odsWeekStart || daysBetween(odsWeekStart, day) >= 91) useDaily.getState().startOdsWeek(day);
  }, [odsWeekStart, day]);
  const odsActive = odsWeekStart && daysBetween(odsWeekStart, day) < 7 && daysBetween(odsWeekStart, day) >= 0;

  return (
    <div className="mdl-home">
      <section className="mdl-hero" aria-labelledby="hero-title">
        <div className="mdl-hero__inner">
          <div className="mdl-hero__text">
            <p className="mdl-hero__date">{longDate(day)}</p>
            <h1 id="hero-title">{hour >= 18 || hour < 5 ? 'Bonsoir !' : 'Bonjour !'}</h1>
            <p className="mdl-hero__theme">
              Thème du jour <span className="mdl-pill mdl-pill--peach">{THEME_PHRASE[theme]}</span>
            </p>
            <StreakFlame inline />
          </div>
          <span className="mdl-hero__mascot">
            <InkBlob size={190} letter="M" />
          </span>
        </div>
      </section>

      <div className="mdl-page mdl-home__body">
        <div className="mdl-home__cards">
          <section className="mdl-homecard mdl-homecard--night" aria-labelledby="hc-puzzle">
            <div className="mdl-homecard__head">
              <h2 id="hc-puzzle">Puzzle du jour</h2>
              <span className="mdl-pill mdl-pill--ghost-night">Niveau {LEVEL_LABELS[level]}</span>
            </div>
            <div className="mdl-homecard__mini">
              {puzzle ? <Board board={puzzle.board} size="mini" label="Aperçu du puzzle du jour" /> : <div className="mdl-mini-placeholder">Préparation…</div>}
            </div>
            <p className="mdl-homecard__status">
              {attempt ? <Badge variant="success">Fait · {attempt.pct} % du top</Badge> : 'Pas encore joué aujourd’hui.'}
            </p>
            <div className="mdl-homecard__foot">
              {attempt ? (
                <Button variant="secondary" size="lg" onClick={() => navigate('/puzzle-du-jour')}>
                  Revoir le corrigé
                </Button>
              ) : (
                <Button variant="primary" size="lg" onClick={() => navigate('/puzzle-du-jour')}>
                  Jouer le puzzle
                </Button>
              )}
            </div>
          </section>

          <section className="mdl-homecard" aria-labelledby="hc-seance">
            <div className="mdl-homecard__head">
              <h2 id="hc-seance">Ma séance</h2>
            </div>
            {todaysSeance?.finished ? (
              <>
                <p className="mdl-homecard__big">Séance terminée.</p>
                <p>À demain !</p>
                <div className="mdl-homecard__foot">
                  <Button variant="secondary" size="lg" onClick={() => navigate('/seance')}>
                    Faire une séance libre
                  </Button>
                </div>
              </>
            ) : (
              <>
                <div className="mdl-homecard__stat">
                  <span className="mdl-disc">{minutes}</span>
                  <span>
                    <strong>minutes</strong>
                    <br />
                    {preview.steps.length} étape{preview.steps.length > 1 ? 's' : ''} préparée{preview.steps.length > 1 ? 's' : ''} pour vous
                    {todaysSeance && todaysSeance.done.length > 0 ? ` · ${todaysSeance.done.length} faite${todaysSeance.done.length > 1 ? 's' : ''}` : ''}
                  </span>
                </div>
                <ol className="mdl-homecard__steps">
                  {preview.steps.map((s, i) => (
                    <li key={s.id}>
                      <span className="mdl-homecard__n">{i + 1}</span>
                      {s.label}
                    </li>
                  ))}
                </ol>
                <div className="mdl-homecard__foot">
                  <Button variant="primary" size="lg" onClick={() => navigate('/seance')}>
                    Voir ma séance
                  </Button>
                </div>
              </>
            )}
          </section>

          <section className="mdl-homecard" aria-labelledby="hc-carnet">
            <div className="mdl-homecard__head">
              <h2 id="hc-carnet">Mon carnet</h2>
            </div>
            {total === 0 ? (
              <>
                <p>Votre carnet est vide pour l’instant. Les mots que vous manquerez viendront ici.</p>
                <div className="mdl-homecard__foot">
                  <Button variant="secondary" size="lg" onClick={() => navigate('/carnet')}>
                    Ouvrir le carnet
                  </Button>
                </div>
              </>
            ) : due > 0 ? (
              <>
                <div className="mdl-homecard__stat">
                  <span className="mdl-disc mdl-disc--peach">{due}</span>
                  <span>
                    <strong>mot{due > 1 ? 's' : ''} à revoir</strong>
                    <br />
                    aujourd’hui
                  </span>
                </div>
                <div className="mdl-homecard__foot">
                  <Button variant="primary" size="lg" onClick={() => navigate('/carnet/revision')}>
                    Réviser
                  </Button>
                </div>
              </>
            ) : (
              <>
                <div className="mdl-homecard__stat">
                  <span className="mdl-disc">{total}</span>
                  <span>
                    <strong>mot{total > 1 ? 's' : ''} dans le carnet</strong>
                    <br />
                    Rien à revoir aujourd’hui.
                  </span>
                </div>
                <div className="mdl-homecard__foot">
                  <Button variant="secondary" size="lg" onClick={() => navigate('/carnet')}>
                    Parcourir le carnet
                  </Button>
                </div>
              </>
            )}
          </section>
        </div>

        {isSunday && (
          <div className="mdl-home__banner">
            <p>
              <strong>{THEMES.dimanche.label}</strong> : cinq coups enchaînés vous attendent.
            </p>
            <Button variant="secondary" onClick={() => navigate('/exercices/dimanche')}>
              Ouvrir
            </Button>
          </div>
        )}
        {odsActive && (
          <div className="mdl-home__banner">
            <p>
              <strong>Semaine ODS</strong> : révisez les mots entrés dans l’ODS 9.
            </p>
            <Button variant="secondary" onClick={() => navigate('/exercices/semaine-ods')}>
              Y aller
            </Button>
          </div>
        )}

        <nav className="mdl-home__more" aria-label="Aller plus loin">
          <Link to="/exercices" className="mdl-chip">Tous les exercices</Link>
          <Link to="/progression" className="mdl-chip">Ma progression</Link>
          <Link to="/reglages" className="mdl-chip">Réglages</Link>
        </nav>
      </div>
    </div>
  );
}
