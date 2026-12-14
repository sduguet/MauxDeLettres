/** Ma progression : % du top, vitesse d'anagramme, mots maîtrisés, scrabbles par type, jalons, calibration. */
import { useMemo, useState } from 'react';
import { Card, EmptyState, Segmented, Button, Modal } from '../components/ui';
import { LineChart, HBars, byDay, type Point } from '../components/Charts';
import { useProgress, levelForRating } from '../store/progress';
import { useNotebook } from '../store/notebook';
import { useSettings } from '../store/settings';
import { LEVEL_LABELS } from '../engine/puzzles';
import { MILESTONES } from '../lib/activity';
import { weaknessProfile } from '../lib/seance';
import { addDays, shortDate, today } from '../lib/dates';

const GROUP_LABEL: Record<string, string> = {
  scrabble: 'Scrabbles manqués',
  cases: 'Cases chères ratées',
  mots: 'Mots douteux',
  raccords: 'Raccords',
  strategie: 'Stratégie',
  placement: 'Placement',
};

const avg = (p: Point[]) => (p.length ? p.reduce((s, x) => s + x.value, 0) / p.length : null);

function Delta({ now, before, unit, lowerIsBetter }: { now: number | null; before: number | null; unit: string; lowerIsBetter?: boolean }) {
  if (now === null || before === null) return null;
  const d = Math.round((now - before) * 10) / 10;
  if (d === 0) return <span className="mdl-hint">(stable)</span>;
  const good = lowerIsBetter ? d < 0 : d > 0;
  return (
    <span className={`mdl-delta ${good ? 'is-good' : ''}`}>
      ({d > 0 ? '+' : '−'}
      {Math.abs(d)} {unit} sur la période)
    </span>
  );
}

export default function Progression() {
  const p = useProgress();
  const entries = useNotebook((s) => s.entries);
  const fixed = useSettings((s) => s.fixedLevel);
  const [period, setPeriod] = useState<30 | 90 | 365>(30);
  const [explain, setExplain] = useState(false);
  const since = addDays(today(), -period);
  const prevSince = addDays(today(), -2 * period);

  const pctPoints = useMemo(() => {
    const all = [
      ...p.puzzles.map((x) => ({ date: x.date, pct: x.pct })),
      ...p.duplicates.map((x) => ({ date: x.date, pct: x.pct })),
    ];
    return byDay(all, (x) => x.date, (x) => x.pct);
  }, [p.puzzles, p.duplicates]);
  const pctNow = pctPoints.filter((x) => x.date > since);
  const pctBefore = pctPoints.filter((x) => x.date > prevSince && x.date <= since);

  const speed = byDay(p.anagramSpeed, (x) => x.date, (x) => x.secondsPerWord);
  const speedNow = speed.filter((x) => x.date > since);
  const speedBefore = speed.filter((x) => x.date > prevSince && x.date <= since);

  const all = Object.values(entries);
  const mastered = all.filter((e) => e.mastered);
  const masteredPoints = useMemo(() => {
    const dates = mastered.map((e) => e.history[e.history.length - 1]?.date ?? e.addedAt).sort();
    const pts: Point[] = [];
    dates.forEach((d, i) => {
      if (pts.length && pts[pts.length - 1].date === d) pts[pts.length - 1].value = i + 1;
      else pts.push({ date: d, value: i + 1 });
    });
    return pts;
  }, [mastered]);

  const bingoRows = (['sec', 'septPlusUn', 'joker'] as const).map((t) => {
    const list = p.bingos.filter((b) => b.type === t && b.date > since);
    const found = list.filter((b) => b.found).length;
    return {
      label: t === 'sec' ? 'Secs (7 lettres)' : t === 'septPlusUn' ? 'Sept-plus-un' : 'Avec joker',
      value: list.length ? (found / list.length) * 100 : 0,
      detail: list.length ? `· ${found} sur ${list.length}` : '· pas encore de données',
    };
  });

  const ratingPoints = p.ratingHistory.filter((x) => x.date > since).map((x) => ({ date: x.date, value: x.rating }));
  const level = fixed ?? levelForRating(p.rating);
  const cal = p.calibration.filter((c) => c.date > since);
  const sure = cal.filter((c) => c.sure);
  const unsure = cal.filter((c) => !c.sure);
  const profile = weaknessProfile(p.weaknesses).slice(0, 3);
  const dupNow = p.duplicates.filter((d) => d.date > since);
  const dupAvg = dupNow.length ? Math.round(dupNow.reduce((s, d) => s + d.pct, 0) / dupNow.length) : null;

  const nothing = p.puzzles.length + p.duplicates.length + p.exercises.length === 0;

  return (
    <div className="mdl-page mdl-progression">
      <div className="mdl-page__head mdl-page__head--row">
        <div>
          <h1>Ma progression</h1>
          <p className="mdl-lead">
            Niveau suggéré : <strong>{LEVEL_LABELS[levelForRating(p.rating)]}</strong> ({p.rating}){fixed && ` · vous jouez toujours en ${LEVEL_LABELS[level]}`}{' '}
            <button type="button" className="mdl-link" onClick={() => setExplain(true)}>
              Comment est-il calculé ?
            </button>
          </p>
        </div>
        <Segmented<30 | 90 | 365>
          label="Période"
          value={period}
          onChange={setPeriod}
          options={[
            { value: 30, label: '30 jours' },
            { value: 90, label: '3 mois' },
            { value: 365, label: '1 an' },
          ]}
        />
      </div>

      {nothing ? (
        <EmptyState title="Encore quelques jours de jeu et vos courbes apparaîtront ici.">Commencez par le puzzle du jour ou votre séance.</EmptyState>
      ) : (
        <div className="mdl-grid2">
          <Card className="mdl-chartcard">
            <div className="mdl-card__eyebrow">% du top moyen</div>
            <p className="mdl-chartcard__big">
              {avg(pctNow) !== null ? `${Math.round(avg(pctNow)!)} %` : '—'} <Delta now={avg(pctNow)} before={avg(pctBefore)} unit="pts" />
            </p>
            {pctNow.length >= 5 ? <LineChart points={pctNow} unit=" %" min={0} max={100} label="% du top par jour" /> : <p className="mdl-hint">Encore quelques jours de jeu et votre courbe apparaîtra ici.</p>}
          </Card>
          <Card className="mdl-chartcard">
            <div className="mdl-card__eyebrow">Vitesse d’anagramme</div>
            <p className="mdl-chartcard__big">
              {avg(speedNow) !== null ? `${Math.round(avg(speedNow)!)} s par mot trouvé` : '—'} <Delta now={avg(speedNow)} before={avg(speedBefore)} unit="s" lowerIsBetter />
            </p>
            {speedNow.length >= 5 ? <LineChart points={speedNow} unit=" s" min={0} label="Secondes par mot" /> : <p className="mdl-hint">Mesurée quand vous trouvez tous les mots d’un tirage fréquent.</p>}
          </Card>
          <Card className="mdl-chartcard">
            <div className="mdl-card__eyebrow">Mots maîtrisés</div>
            <p className="mdl-chartcard__big">
              {mastered.length} mot{mastered.length > 1 ? 's' : ''} maîtrisé{mastered.length > 1 ? 's' : ''} · {all.length} au carnet
            </p>
            {masteredPoints.length >= 5 ? <LineChart points={masteredPoints} min={0} label="Mots maîtrisés (cumul)" /> : <p className="mdl-hint">Un mot est maîtrisé après cinq révisions réussies, espacées jusqu’à deux mois.</p>}
          </Card>
          <Card className="mdl-chartcard">
            <div className="mdl-card__eyebrow">Scrabbles trouvés par type</div>
            <HBars rows={bingoRows} />
            {dupAvg !== null && <p className="mdl-hint">Duplicate express : {dupAvg} % du top en moyenne sur la période.</p>}
          </Card>
          <Card className="mdl-chartcard">
            <div className="mdl-card__eyebrow">Niveau</div>
            <p className="mdl-chartcard__big">{p.rating}</p>
            {ratingPoints.length >= 5 ? <LineChart points={ratingPoints} label="Niveau" /> : <p className="mdl-hint">Le niveau évolue après chaque puzzle du jour.</p>}
          </Card>
          <Card className="mdl-chartcard">
            <div className="mdl-card__eyebrow">Ce qui coûte le plus de points (14 jours)</div>
            {profile.length ? (
              <ol className="mdl-profile">
                {profile.map((g) => (
                  <li key={g.group}>
                    {GROUP_LABEL[g.group]} <span className="mdl-hint">· {g.count} fois</span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mdl-hint">Rien à signaler pour l’instant.</p>
            )}
            <p className="mdl-hint">Votre séance du jour s’appuie sur ce profil.</p>
          </Card>
        </div>
      )}

      <section className="mdl-section">
        <h2>Jalons</h2>
        <ul className="mdl-milestones">
          {MILESTONES.map((m) => (
            <li key={m.id} className={p.milestones[m.id] ? 'is-done' : ''}>
              <span aria-hidden>{p.milestones[m.id] ? '✓' : '○'}</span> {m.label}
              {p.milestones[m.id] && <span className="mdl-hint"> ({shortDate(p.milestones[m.id])})</span>}
            </li>
          ))}
        </ul>
      </section>

      {cal.length >= 5 && (
        <section className="mdl-section">
          <h2>Calibration</h2>
          <p>
            {sure.length > 0 && `Quand vous êtes sûre, vous avez raison ${Math.round((sure.filter((c) => c.correct).length / sure.length) * 100)} % du temps. `}
            {unsure.length > 0 && `Quand vous hésitez, ${Math.round((unsure.filter((c) => c.correct).length / unsure.length) * 100)} %.`}
          </p>
          <p className="mdl-hint">Les bonnes réponses données « au bluff » reviennent plus vite dans le carnet.</p>
        </section>
      )}

      <Modal
        open={explain}
        title="Comment le niveau est-il calculé ?"
        onClose={() => setExplain(false)}
        actions={
          <Button variant="primary" onClick={() => setExplain(false)}>
            Fermer
          </Button>
        }
      >
        <p>
          Chaque puzzle a une difficulté. Quand vous dépassez 90 % sur un puzzle plus difficile que votre niveau, il monte un peu ; quand vous êtes sous 60 % sur un puzzle plus facile, il baisse un peu. Chaque indice pris réduit un peu le résultat pris en compte, et une solution révélée compte comme un échec.
        </p>
        <p>Initié en dessous de 1 300, Club de 1 300 à 1 700, Série au-delà. Vous pouvez toujours choisir un autre niveau.</p>
      </Modal>
    </div>
  );
}
