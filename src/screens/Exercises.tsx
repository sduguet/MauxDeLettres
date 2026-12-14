/** Tous les exercices, regroupés. */
import { useNavigate } from 'react-router';
import { useShallow } from 'zustand/react/shallow';
import { Badge, Button, Card } from '../components/ui';
import { useProgress, type ExerciseKind } from '../store/progress';
import { useContent, allPuzzles } from '../store/content';
import { themeForDay } from '../engine/puzzles';
import { dayName, parseKey, today } from '../lib/dates';

interface Ex {
  to: string;
  title: string;
  text: string;
  time: string;
  kind: ExerciseKind;
  themes?: string[];
}

const GROUPS: { title: string; items: Ex[] }[] = [
  {
    title: 'Partie',
    items: [
      { to: '/exercices/duplicate', title: 'Duplicate express', text: 'Une partie courte, coup après coup, avec le bilan de vos points perdus.', time: '10 à 20 min', kind: 'duplicate' },
      { to: '/exercices/dimanche', title: 'Grand puzzle du dimanche', text: 'Cinq coups enchaînés, avec un corrigé commenté.', time: '10 min', kind: 'dimanche', themes: ['dimanche'] },
      { to: '/exercices/classique', title: 'Puzzles de Classique', text: 'Reliquat, échange, défense : choisissez le meilleur coup stratégique.', time: '5 min', kind: 'classique', themes: ['joker'] },
    ],
  },
  {
    title: 'Repérage',
    items: [
      { to: '/exercices/cases-chaudes', title: 'Chasse aux cases chaudes', text: 'Repérez les trois emplacements qui rapportent le plus.', time: '3 min', kind: 'casesChaudes', themes: ['casesCheres'] },
      { to: '/exercices/analyse', title: 'Analyse d’après-partie', text: 'Saisissez un tirage qui vous a bloquée : scrabbles et sept-plus-un à chercher.', time: '2 à 5 min', kind: 'analyse' },
    ],
  },
  {
    title: 'Mots',
    items: [
      { to: '/exercices/tirages', title: 'Tirages fréquents', text: 'Trouvez toutes les anagrammes des tirages les plus probables, à votre rythme.', time: '3 à 5 min', kind: 'tirages', themes: ['scrabbles'] },
      { to: '/exercices/raccords', title: 'Raccords et benjamins', text: 'Les lettres qui se placent devant ou derrière un mot.', time: '3 min', kind: 'raccords', themes: ['raccords'] },
      { to: '/exercices/validite', title: 'Validité éclair', text: 'Valide ou pas ? Des mots rares et des pièges plausibles.', time: '2 min', kind: 'validite' },
      { to: '/exercices/paliers', title: 'Parcours de vocabulaire', text: 'Petits mots, lettres chères, conjugaisons rares : palier par palier.', time: '3 à 5 min', kind: 'paliers', themes: ['petitsMots', 'lettresCheres'] },
      { to: '/exercices/semaine-ods', title: 'Semaine ODS', text: 'Les mots entrés et sortis avec l’ODS 9.', time: '3 min', kind: 'semaineOds' },
    ],
  },
];

export default function Exercises() {
  const navigate = useNavigate();
  const last = useProgress((s) => s.lastExerciseResults);
  const exercises = useProgress((s) => s.exercises);
  const custom = useContent(useShallow((s) => allPuzzles(s).filter((p) => !p.date)));
  const theme = themeForDay(parseKey(today()).getDay());

  const lastResult = (kind: ExerciseKind): string | null => {
    const s = last[kind];
    if (s) {
      const [date, text] = s.split('|');
      return `${date === today() ? 'Aujourd’hui' : capitalize(dayName(date))} : ${text}`;
    }
    const e = [...exercises].reverse().find((x) => x.kind === kind);
    if (!e) return null;
    return `${e.date === today() ? 'Aujourd’hui' : capitalize(dayName(e.date))} : ${e.correct} sur ${e.total}`;
  };

  return (
    <div className="mdl-page">
      <div className="mdl-page__head">
        <h1>Tous les exercices</h1>
      </div>
      {GROUPS.map((g) => (
        <section key={g.title} className="mdl-section">
          <h2>{g.title}</h2>
          <div className="mdl-excards">
            {g.items.map((ex) => (
              <Card key={ex.to} className="mdl-excard">
                <div className="mdl-excard__head">
                  <h3>{ex.title}</h3>
                  {ex.themes?.includes(theme) && <Badge variant="info">Thème du jour</Badge>}
                </div>
                <p>{ex.text}</p>
                <p className="mdl-hint">
                  {ex.time}
                  {lastResult(ex.kind) && ` · ${lastResult(ex.kind)}`}
                </p>
                <div className="mdl-card__footer">
                  <Button variant="secondary" onClick={() => navigate(ex.to)}>
                    Ouvrir
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        </section>
      ))}
      {custom.length > 0 && (
        <section className="mdl-section">
          <h2>Préparés pour vous</h2>
          <div className="mdl-excards">
            {custom.map((p) => (
              <Card key={p.id} className="mdl-excard">
                <h3>{p.title}</h3>
                <p className="mdl-hint">Puzzle ajouté dans l’Atelier.</p>
                <div className="mdl-card__footer">
                  <Button variant="secondary" onClick={() => navigate(`/exercices/perso/${p.id}`)}>
                    Jouer
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
