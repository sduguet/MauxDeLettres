/** Écran de corrigé : plateau (coup affiché en fantôme) + panneau de corrigé. */
import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { Board, RackView } from './Board';
import { ExerciseShell } from './ExerciseShell';
import { Correction, moveOverlay, type CorrectionProps } from './Correction';
import { moveCells, type Move } from '../engine/board';

export function CorrectionView({
  title,
  level,
  progress,
  rack,
  lastMove,
  quitTo,
  guard,
  header,
  onQuit,
  ...corr
}: Omit<CorrectionProps, 'onShow'> & {
  title: string;
  level?: string;
  progress?: ReactNode;
  rack: string;
  lastMove?: Move;
  quitTo?: string;
  guard?: boolean;
  header?: ReactNode;
  onQuit?: () => void;
}) {
  const [shown, setShown] = useState<Move | null>(null);
  const onShow = useCallback((m: Move | null) => setShown(m), []);
  const display = shown ?? corr.played ?? corr.moves[0] ?? null;
  const overlay = useMemo(() => moveOverlay(corr.board, display), [corr.board, display]);
  const lastSet = useMemo(() => (lastMove ? new Set(moveCells(lastMove).filter((i) => corr.board[i] !== '.')) : undefined), [lastMove, corr.board]);
  return (
    <ExerciseShell
      layout="board"
      title={title}
      level={level}
      progress={progress}
      quitTo={quitTo}
      onQuit={onQuit}
      guardQuit={guard}
      prompt="Corrigé"
      board={<Board board={corr.board} ghost={overlay?.ghost} highlight={overlay?.outline} lastMove={lastSet} label="Plateau du corrigé" />}
    >
      {header}
      <div className="mdl-correction__rack">
        <span className="mdl-hint">Tirage :</span> <RackView letters={rack} size="sm" />
      </div>
      <Correction {...corr} onShow={onShow} />
    </ExerciseShell>
  );
}
