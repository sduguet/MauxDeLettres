/** Partie de Duplicate jouée seule (express, grand puzzle du dimanche) : coups, corrigés, bilan. */
import { useMemo, useState, type ReactNode } from 'react';
import { MoveRound, type RoundResult } from './MoveRound';
import { CorrectionView } from './CorrectionView';
import { ResultSummary, appreciation } from './ExerciseShell';
import { MoveNotation } from './Correction';
import { Badge, Button, StepsBar } from './ui';
import { recordMoveOutcome } from '../lib/record';
import { ERROR_LABELS, type ErrorKind } from '../engine/analysis';
import type { Move } from '../engine/board';
import type { DuplicateStep } from '../engine/puzzles';
import type { DuplicateRecord } from '../store/progress';
import type { NoteSource } from '../store/notebook';
import { useSettings } from '../store/settings';

export interface StepOutcome {
  result: RoundResult;
  pct: number;
  loss: number;
  kind: ErrorKind | 'autre' | null;
}

const LOSS_ORDER: (ErrorKind | 'autre')[] = ['scrabble', 'caseChere', 'placement', 'motInconnu', 'autre'];
const LOSS_LABEL: Record<ErrorKind | 'autre', string> = { ...ERROR_LABELS, autre: 'Autre' };

export function summarizeLosses(outcomes: StepOutcome[]): DuplicateRecord['losses'] {
  const losses: DuplicateRecord['losses'] = {};
  for (const o of outcomes) {
    if (o.loss <= 0 || !o.kind) continue;
    const cur = losses[o.kind] ?? { points: 0, count: 0 };
    losses[o.kind] = { points: cur.points + o.loss, count: cur.count + 1 };
  }
  return losses;
}

export function DuplicateGame({
  steps,
  title,
  source,
  timerSeconds,
  stepLabel,
  comments,
  onQuit,
  onComplete,
  bilanActions,
  bilanExtra,
}: {
  steps: DuplicateStep[];
  title: string;
  source: NoteSource;
  timerSeconds: number;
  /** Libellé de séance (remplace « Coup n sur N » dans l'en-tête). */
  stepLabel?: string;
  /** Commentaires d'auteur par coup (grand puzzle). */
  comments?: (string | undefined)[];
  onQuit?: () => void;
  /** Appelé une fois, à la fin de la partie. */
  onComplete: (outcomes: StepOutcome[], totals: { total: number; top: number; pct: number }) => void;
  bilanActions: (totals: { total: number; top: number; pct: number }, review: () => void) => ReactNode;
  bilanExtra?: ReactNode;
}) {
  const allowCorrection = useSettings((s) => s.allowDuplicateCorrection);
  const [index, setIndex] = useState(0);
  const [outcomes, setOutcomes] = useState<StepOutcome[]>([]);
  const [showing, setShowing] = useState<'play' | 'correction' | 'bilan' | 'review'>('play');
  const [reviewIdx, setReviewIdx] = useState(0);

  const total = outcomes.reduce((s, o) => s + o.result.score, 0);
  const topTotal = outcomes.reduce((s, _o, i) => s + (steps[i].moves[0]?.score ?? 0), 0);
  const pctTotal = topTotal ? Math.round((total / topTotal) * 100) : 0;
  const totals = { total, top: topTotal, pct: pctTotal };
  const missedIdx = useMemo(() => outcomes.map((o, i) => (o.pct < 100 ? i : -1)).filter((i) => i >= 0), [outcomes]);

  const step = steps[index];
  const prevTop: Move | undefined = index > 0 ? steps[index - 1].moves[0] : undefined;
  const counter = stepLabel ?? `Coup ${index + 1} sur ${steps.length}`;
  const progress = <StepsBar total={steps.length} current={index} label={counter} />;
  const scoreLine =
    outcomes.length > 0 ? (
      <p className="mdl-dup__score">
        Votre total : <strong>{total}</strong> · Top cumulé : {topTotal} · {pctTotal} %
      </p>
    ) : null;

  const onResult = (r: RoundResult) => {
    const o = recordMoveOutcome(step.board, step.rack, step.moves, r, source);
    const kind: StepOutcome['kind'] = o.loss > 0 ? (r.invalidWord ? 'motInconnu' : (o.kind ?? 'autre')) : null;
    const next = [...outcomes, { result: r, pct: o.pct, loss: o.loss, kind }];
    setOutcomes(next);
    setShowing('correction');
    if (next.length === steps.length) {
      const t = next.reduce((s, x) => s + x.result.score, 0);
      const tt = steps.reduce((s, x) => s + (x.moves[0]?.score ?? 0), 0);
      onComplete(next, { total: t, top: tt, pct: tt ? Math.round((t / tt) * 100) : 0 });
    }
  };

  if (showing === 'review' && missedIdx.length) {
    const i = missedIdx[reviewIdx];
    const st = steps[i];
    const o = outcomes[i];
    return (
      <CorrectionView
        title={title}
        progress={<span>Coup manqué {reviewIdx + 1} sur {missedIdx.length} (coup n° {i + 1})</span>}
        rack={st.rack}
        lastMove={i > 0 ? steps[i - 1].moves[0] : undefined}
        board={st.board}
        moves={st.moves}
        played={o.result.invalidWord || o.result.revealed ? null : o.result.move}
        playedScore={o.result.score}
        invalidWord={o.result.invalidWord}
        source={source}
        context={{ board: st.board, rack: st.rack }}
        compact
        onQuit={() => setShowing('bilan')}
        comment={comments?.[i] ? <AuthorComment text={comments[i]!} /> : undefined}
        actions={
          <>
            {reviewIdx + 1 < missedIdx.length ? (
              <Button variant="primary" size="lg" kbd="Entrée" data-enter onClick={() => setReviewIdx(reviewIdx + 1)}>
                Coup manqué suivant
              </Button>
            ) : (
              <Button variant="primary" size="lg" kbd="Entrée" data-enter onClick={() => setShowing('bilan')}>
                Retour au bilan
              </Button>
            )}
            {reviewIdx > 0 && (
              <Button variant="secondary" onClick={() => setReviewIdx(reviewIdx - 1)}>
                Précédent
              </Button>
            )}
          </>
        }
      />
    );
  }

  if (showing === 'bilan' || showing === 'review') {
    const losses = summarizeLosses(outcomes);
    const lost = topTotal - total;
    const maxLoss = Math.max(1, ...Object.values(losses).map((l) => l!.points));
    const topsFound = outcomes.filter((o) => o.pct >= 100).length;
    return (
      <div className="mdl-page">
        <ResultSummary
          eyebrow={`Bilan · ${title} · ${steps.length} coups`}
          big={`${pctTotal} % du top`}
          sub={`${total} points sur ${topTotal} · ${topsFound} top${topsFound > 1 ? 's' : ''} trouvé${topsFound > 1 ? 's' : ''}`}
          pct={pctTotal}
          phrase={appreciation(pctTotal)}
          actions={bilanActions(totals, () => {
            setReviewIdx(0);
            setShowing('review');
          })}
        >
          {lost > 0 && (
            <section className="mdl-losses">
              <h2>Où sont passés les {lost} points manquants</h2>
              <table className="mdl-table mdl-losses__table">
                <tbody>
                  {LOSS_ORDER.filter((k) => k !== 'autre' || losses.autre)
                    .sort((a, b) => (losses[b]?.points ?? 0) - (losses[a]?.points ?? 0))
                    .map((k) => {
                      const l = losses[k];
                      return (
                        <tr key={k}>
                          <th scope="row">{LOSS_LABEL[k]}</th>
                          <td className="is-num">{l ? `−${l.points} pts` : '0 pt'}</td>
                          <td className="mdl-losses__barcell">
                            {l && <span className="mdl-losses__bar" style={{ width: `${Math.max(4, (l.points / maxLoss) * 100)}%` }} />}
                            <span className="mdl-hint">{l ? `${l.count} coup${l.count > 1 ? 's' : ''}` : 'aucun'}</span>
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </section>
          )}
          {bilanExtra}
          <section>
            <h2>Coup par coup</h2>
            <table className="mdl-table mdl-dup__table">
              <thead>
                <tr>
                  <th>N°</th>
                  <th>Tirage</th>
                  <th>Votre coup</th>
                  <th className="is-num">Pts</th>
                  <th>Top</th>
                  <th className="is-num">Pts</th>
                  <th className="is-num">Écart</th>
                  <th>Type</th>
                </tr>
              </thead>
              <tbody>
                {outcomes.map((o, i) => {
                  const top = steps[i].moves[0];
                  const played = o.result.invalidWord || o.result.revealed ? null : o.result.move;
                  return (
                    <tr key={i}>
                      <td>{i + 1}</td>
                      <td className="mdl-mono">{steps[i].rack}</td>
                      <td>{played ? <MoveNotation move={played} /> : o.result.invalidWord ? <span className="mdl-mono">{o.result.invalidWord} (refusé)</span> : '—'}</td>
                      <td className="is-num">{o.result.score}</td>
                      <td>{top && <MoveNotation move={top} />}</td>
                      <td className="is-num">{top?.score}</td>
                      <td className="is-num">{o.loss ? `−${o.loss}` : '—'}</td>
                      <td>
                        {o.pct >= 100 ? (
                          <Badge variant="success">top</Badge>
                        ) : (
                          <>
                            {o.kind ? LOSS_LABEL[o.kind] : ''}{' '}
                            <Button
                              variant="ghost"
                              onClick={() => {
                                setReviewIdx(missedIdx.indexOf(i));
                                setShowing('review');
                              }}
                            >
                              Voir
                            </Button>
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>
        </ResultSummary>
      </div>
    );
  }

  if (showing === 'correction') {
    const o = outcomes[index];
    const last = index + 1 >= steps.length;
    return (
      <CorrectionView
        title={title}
        progress={progress}
        rack={step.rack}
        lastMove={prevTop}
        board={step.board}
        moves={step.moves}
        played={o.result.invalidWord || o.result.revealed ? null : o.result.move}
        playedScore={o.result.score}
        invalidWord={o.result.invalidWord}
        lateTimer={o.result.late}
        source={source}
        context={{ board: step.board, rack: step.rack }}
        compact
        onQuit={onQuit}
        guard={!last}
        header={scoreLine}
        comment={comments?.[index] ? <AuthorComment text={comments[index]!} /> : undefined}
        actions={
          <Button
            variant="primary"
            size="lg"
            kbd="Entrée"
            data-enter
            onClick={() => {
              if (last) setShowing('bilan');
              else {
                setIndex(index + 1);
                setShowing('play');
              }
            }}
          >
            {last ? 'Voir le bilan' : 'Coup suivant'}
          </Button>
        }
      />
    );
  }

  return (
    <MoveRound
      key={index}
      board={step.board}
      rack={step.rack}
      moves={step.moves}
      lastMove={prevTop}
      title={title}
      progress={progress}
      prompt={
        <>
          Trouvez le meilleur coup.
          {scoreLine}
        </>
      }
      timerSeconds={timerSeconds}
      allowHints={false}
      corrections={allowCorrection ? 1 : 0}
      allowPass
      guard
      onQuit={onQuit}
      onResult={onResult}
      footnote="En Duplicate, pas d’indice : c’est comme en club."
    />
  );
}

export function AuthorComment({ text }: { text: string }) {
  return (
    <blockquote className="mdl-author">
      <div className="mdl-author__label">Le mot de l’auteur</div>
      <p>{text}</p>
    </blockquote>
  );
}
