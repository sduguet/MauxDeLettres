/** Contrat commun des exercices lancés depuis la séance du jour. */
export interface SessionResult {
  correct: number;
  total: number;
  /** Une ligne de bilan, par ex. « 4 scrabbles trouvés sur 6 ». */
  summary: string;
}

export interface SessionConfig {
  items: number;
  param?: string;
  /** Libellé affiché dans le bandeau (« Étape 2 sur 3 · Tirages fréquents »). */
  stepLabel: string;
  onDone: (r: SessionResult) => void;
  onQuit: () => void;
}

export interface ExerciseProps {
  session?: SessionConfig;
}
