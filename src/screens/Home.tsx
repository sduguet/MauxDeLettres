import { Link, useNavigate } from 'react-router';
import { useEffect, useMemo } from 'react';
import { Badge, Button } from '../components/ui';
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

  const edition = hour >= 18 || hour < 5 ? 'Édition du soir' : hour < 12 ? 'Édition du matin' : 'Édition de l’après-midi';

  return (
    <div className="mdl-page mdl-home">
      <header className="mdl-une__mast">
        <div className="mdl-une__dateline">
          <span className="mdl-une__date">{longDate(day)}</span>
          <span>{edition}</span>
          <StreakFlame inline />
        </div>
        <h1 className="mdl-une__headline">
          {hour >= 18 || hour < 5 ? 'Bonsoir.' : 'Bonjour.'} Au programme{'\u00a0'}: <span className="mdl-une__theme">{THEME_PHRASE[theme]}</span>.
        </h1>
      </header>

      <div className="mdl-une">
        <section className="mdl-une__col mdl-une__col--lead" data-section="partie" aria-labelledby="une-puzzle">
          <h2 id="une-puzzle" className="mdl-une__title">Puzzle du jour</h2>
          <div className="mdl-une__lead">
            <div className="mdl-homecard__mini">
              {puzzle ? <Board board={puzzle.board} size="mini" label="Aperçu du puzzle du jour" /> : <div className="mdl-mini-placeholder">Préparation…</div>}
            </div>
            <div className="mdl-une__leadtext">
              <p className="mdl-une__deck">
                {attempt
                  ? 'Vous avez joué le puzzle d’aujourd’hui. Le corrigé reste disponible\u00a0: survolez les meilleurs coups sur le plateau.'
                  : 'Une grille, un tirage, un coup à trouver. Visez le top\u00a0: votre score est noté en pourcentage du meilleur coup.'}
              </p>
              <p className="mdl-une__meta">
                Niveau <strong>{LEVEL_LABELS[level]}</strong> ·{' '}
                {attempt ? <Badge variant="success">Fait · {attempt.pct} % du top</Badge> : <span>à faire</span>}
              </p>
              <div className="mdl-une__actions">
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
            </div>
          </div>
        </section>

        <section className="mdl-une__col" data-section="reperage" aria-labelledby="une-seance">
          <h2 id="une-seance" className="mdl-une__title">Ma séance</h2>
          {todaysSeance?.finished ? (
            <>
              <p className="mdl-une__big">Séance terminée.</p>
              <p className="mdl-une__deck">À demain !</p>
              <div className="mdl-une__actions">
                <Button variant="secondary" onClick={() => navigate('/seance')}>
                  Faire une séance libre
                </Button>
              </div>
            </>
          ) : (
            <>
              <p className="mdl-une__big">
                <span className="mdl-une__num">{minutes}</span> minutes
              </p>
              <p className="mdl-une__deck">
                {preview.steps.length} étape{preview.steps.length > 1 ? 's' : ''} préparée{preview.steps.length > 1 ? 's' : ''} pour vous
                {todaysSeance && todaysSeance.done.length > 0 ? ` · ${todaysSeance.done.length} faite${todaysSeance.done.length > 1 ? 's' : ''}` : ''}
              </p>
              <ol className="mdl-une__steps">
                {preview.steps.map((s) => (
                  <li key={s.id}>{s.label}</li>
                ))}
              </ol>
              <div className="mdl-une__actions">
                <Button variant="primary" onClick={() => navigate('/seance')}>
                  Voir ma séance
                </Button>
              </div>
            </>
          )}
        </section>

        <section className="mdl-une__col" data-section="mots" aria-labelledby="une-carnet">
          <h2 id="une-carnet" className="mdl-une__title">Mon carnet</h2>
          {total === 0 ? (
            <>
              <p className="mdl-une__deck">Votre carnet est vide pour l’instant. Les mots que vous manquerez viendront ici.</p>
              <div className="mdl-une__actions">
                <Button variant="secondary" onClick={() => navigate('/carnet')}>
                  Ouvrir le carnet
                </Button>
              </div>
            </>
          ) : due > 0 ? (
            <>
              <p className="mdl-une__big">
                <span className="mdl-une__num">{due}</span> mot{due > 1 ? 's' : ''} à revoir
              </p>
              <p className="mdl-une__deck">aujourd’hui</p>
              <div className="mdl-une__actions">
                <Button variant="primary" onClick={() => navigate('/carnet/revision')}>
                  Réviser
                </Button>
              </div>
            </>
          ) : (
            <>
              <p className="mdl-une__big">Rien à revoir aujourd’hui.</p>
              <p className="mdl-une__deck">
                {total} mot{total > 1 ? 's' : ''} dans le carnet.
              </p>
              <div className="mdl-une__actions">
                <Button variant="secondary" onClick={() => navigate('/carnet')}>
                  Parcourir le carnet
                </Button>
              </div>
            </>
          )}
        </section>
      </div>

      {(isSunday || odsActive) && (
        <div className="mdl-une__briefs">
          {isSunday && (
            <div className="mdl-une__brief">
              <p>
                <strong>{THEMES.dimanche.label}</strong> : cinq coups enchaînés vous attendent.
              </p>
              <Button variant="secondary" onClick={() => navigate('/exercices/dimanche')}>
                Ouvrir
              </Button>
            </div>
          )}
          {odsActive && (
            <div className="mdl-une__brief">
              <p>
                <strong>Semaine ODS</strong> : révisez les mots entrés dans l’ODS 9.
              </p>
              <Button variant="secondary" onClick={() => navigate('/exercices/semaine-ods')}>
                Y aller
              </Button>
            </div>
          )}
        </div>
      )}

      <nav className="mdl-une__more" aria-label="Autres rubriques">
        <Link to="/exercices">Tous les exercices</Link>
        <Link to="/progression">Ma progression</Link>
        <Link to="/reglages">Réglages</Link>
      </nav>
    </div>
  );
}
