import { Link, useNavigate } from 'react-router';
import { useEffect, useMemo } from 'react';
import { Badge, Button, Card } from '../components/ui';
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
    <div className="mdl-page mdl-home">
      <div className="mdl-home__head">
        <div>
          <h1>{hour >= 18 || hour < 5 ? 'Bonsoir.' : 'Bonjour.'}</h1>
          <p className="mdl-lead">Thème du jour : {THEME_PHRASE[theme]}.</p>
        </div>
        <p className="mdl-home__date">{longDate(day)}</p>
      </div>

      <div className="mdl-home__cards">
        <Card hero className="mdl-homecard">
          <div className="mdl-card__eyebrow">Puzzle du jour</div>
          <div className="mdl-homecard__mini">
            {puzzle ? <Board board={puzzle.board} size="mini" label="Aperçu du puzzle du jour" /> : <div className="mdl-mini-placeholder">Préparation…</div>}
          </div>
          <p>
            Niveau {LEVEL_LABELS[level]} ·{' '}
            {attempt ? (
              <Badge variant="success">Fait · {attempt.pct} % du top</Badge>
            ) : (
              <span>à faire</span>
            )}
          </p>
          <div className="mdl-card__footer">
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
        </Card>

        <Card hero className="mdl-homecard">
          <div className="mdl-card__eyebrow">Ma séance</div>
          {todaysSeance?.finished ? (
            <>
              <p className="mdl-homecard__big">Séance terminée.</p>
              <p>À demain !</p>
              <div className="mdl-card__footer">
                <Button variant="secondary" size="lg" onClick={() => navigate('/seance')}>
                  Faire une séance libre
                </Button>
              </div>
            </>
          ) : (
            <>
              <p className="mdl-homecard__big">{minutes} minutes</p>
              <p>
                {preview.steps.length} étape{preview.steps.length > 1 ? 's' : ''} préparée{preview.steps.length > 1 ? 's' : ''} pour vous
                {todaysSeance && todaysSeance.done.length > 0 ? ` · ${todaysSeance.done.length} faite${todaysSeance.done.length > 1 ? 's' : ''}` : ''}
              </p>
              <ul className="mdl-homecard__steps">
                {preview.steps.map((s) => (
                  <li key={s.id}>{s.label}</li>
                ))}
              </ul>
              <div className="mdl-card__footer">
                <Button variant="primary" size="lg" onClick={() => navigate('/seance')}>
                  Voir ma séance
                </Button>
              </div>
            </>
          )}
        </Card>

        <Card hero className="mdl-homecard">
          <div className="mdl-card__eyebrow">Mon carnet</div>
          {total === 0 ? (
            <>
              <p>Votre carnet est vide pour l’instant. Les mots que vous manquerez viendront ici.</p>
              <div className="mdl-card__footer">
                <Button variant="secondary" size="lg" onClick={() => navigate('/carnet')}>
                  Ouvrir le carnet
                </Button>
              </div>
            </>
          ) : due > 0 ? (
            <>
              <p className="mdl-homecard__big">
                {due} mot{due > 1 ? 's' : ''} à revoir
              </p>
              <p>aujourd’hui</p>
              <div className="mdl-card__footer">
                <Button variant="primary" size="lg" onClick={() => navigate('/carnet/revision')}>
                  Réviser
                </Button>
              </div>
            </>
          ) : (
            <>
              <p className="mdl-homecard__big">Rien à revoir aujourd’hui.</p>
              <p>
                {total} mot{total > 1 ? 's' : ''} dans le carnet.
              </p>
              <div className="mdl-card__footer">
                <Button variant="secondary" size="lg" onClick={() => navigate('/carnet')}>
                  Parcourir le carnet
                </Button>
              </div>
            </>
          )}
        </Card>
      </div>

      <StreakFlame inline />

      {isSunday && (
        <Card className="mdl-home__banner">
          <strong>{THEMES.dimanche.label}</strong> : cinq coups enchaînés vous attendent.{' '}
          <Button variant="secondary" onClick={() => navigate('/exercices/dimanche')}>
            Ouvrir
          </Button>
        </Card>
      )}
      {odsActive && (
        <Card className="mdl-home__banner">
          <strong>Semaine ODS</strong> : révisez les mots entrés dans l’ODS 9.{' '}
          <Button variant="secondary" onClick={() => navigate('/exercices/semaine-ods')}>
            Y aller
          </Button>
        </Card>
      )}

      <p className="mdl-home__more">
        Aussi : <Link to="/exercices">Tous les exercices</Link> · <Link to="/progression">Ma progression</Link> · <Link to="/reglages">Réglages</Link>
      </p>
    </div>
  );
}
