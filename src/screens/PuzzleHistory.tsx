/** Historique des puzzles du jour : 30 derniers jours. */
import { useNavigate } from 'react-router';
import { Badge, Button, EmptyState } from '../components/ui';
import { addDays, shortDate, today, dayName } from '../lib/dates';
import { useProgress } from '../store/progress';
import { LEVEL_LABELS } from '../engine/puzzles';

export default function PuzzleHistory() {
  const navigate = useNavigate();
  const puzzles = useProgress((s) => s.puzzles);
  const limit = addDays(today(), -30);
  const rows = puzzles.filter((p) => p.kind === 'daily' && p.date > limit).slice().reverse();
  const avg = rows.length ? Math.round(rows.reduce((s, p) => s + p.pct, 0) / rows.length) : null;
  const unplayed: string[] = [];
  for (let i = 1; i <= 7; i++) {
    const d = addDays(today(), -i);
    if (!rows.some((r) => r.date === d)) unplayed.push(d);
  }
  return (
    <div className="mdl-page">
      <div className="mdl-page__head">
        <Button variant="ghost" onClick={() => navigate('/puzzle-du-jour')}>
          ← Puzzle du jour
        </Button>
        <h1>Historique des puzzles</h1>
        {avg !== null && <p className="mdl-lead">Moyenne sur 30 jours : {avg} % du top</p>}
      </div>
      {rows.length === 0 ? (
        <EmptyState title="Aucun puzzle joué pour l’instant.">Votre premier puzzle du jour apparaîtra ici.</EmptyState>
      ) : (
        <table className="mdl-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Niveau</th>
              <th>Votre coup</th>
              <th className="is-num">Points</th>
              <th>Top</th>
              <th className="is-num">% du top</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.puzzleId}>
                <td>
                  {dayName(p.date)} {shortDate(p.date)}
                </td>
                <td>{LEVEL_LABELS[p.level]}</td>
                <td className="mdl-mono">
                  {p.revealed ? <Badge>révélé</Badge> : p.played}
                  {p.hints > 0 && <span className="mdl-hint"> · {p.hints} indice{p.hints > 1 ? 's' : ''}</span>}
                </td>
                <td className="is-num">{p.score}</td>
                <td className="mdl-mono">
                  {p.topWord} <span className="mdl-hint">({p.top})</span>
                </td>
                <td className="is-num">
                  <strong>{p.pct} %</strong>
                </td>
                <td>
                  <Button variant="ghost" onClick={() => navigate(`/puzzle-du-jour?date=${p.date}&level=${p.level}`)}>
                    Revoir
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {unplayed.length > 0 && (
        <section className="mdl-section">
          <h2>Rattraper un puzzle de la semaine</h2>
          <p className="mdl-hint">Ces puzzles ne comptent pas pour la flamme, mais leur corrigé est complet.</p>
          <div className="mdl-chips">
            {unplayed.map((d) => (
              <Button key={d} variant="secondary" onClick={() => navigate(`/puzzle-du-jour?date=${d}`)}>
                {dayName(d)} {shortDate(d)}
              </Button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
