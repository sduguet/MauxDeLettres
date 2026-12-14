/** Tous les exercices, regroupés. */
import { Link } from 'react-router';
import { IconArrowRight } from '../components/Icons';
import { useShallow } from 'zustand/react/shallow';
import { Badge } from '../components/ui';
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

const GROUPS: { title: string; section: string; intro: string; items: Ex[] }[] = [
  {
    title: 'Partie',
    section: 'partie',
    intro: 'Jouer des coups sur une vraie grille.',
    items: [
      { to: '/exercices/duplicate', title: 'Duplicate express', text: 'Une partie courte, coup après coup, avec le bilan de vos points perdus.', time: '10 à 20 min', kind: 'duplicate' },
      { to: '/exercices/dimanche', title: 'Grand puzzle du dimanche', text: 'Cinq coups enchaînés, avec un corrigé commenté.', time: '10 min', kind: 'dimanche', themes: ['dimanche'] },
      { to: '/exercices/classique', title: 'Puzzles de Classique', text: 'Reliquat, échange, défense : choisissez le meilleur coup stratégique.', time: '5 min', kind: 'classique', themes: ['joker'] },
    ],
  },
  {
    title: 'Repérage',
    section: 'reperage',
    intro: 'Lire le plateau et trouver les bonnes cases.',
    items: [
      { to: '/exercices/cases-chaudes', title: 'Chasse aux cases chaudes', text: 'Repérez les trois emplacements qui rapportent le plus.', time: '3 min', kind: 'casesChaudes', themes: ['casesCheres'] },
      { to: '/exercices/analyse', title: 'Analyse d’après-partie', text: 'Saisissez un tirage qui vous a bloquée : scrabbles et sept-plus-un à chercher.', time: '2 à 5 min', kind: 'analyse' },
    ],
  },
  {
    title: 'Mots',
    section: 'mots',
    intro: 'Le vocabulaire, les anagrammes et les pièges.',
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
      <div className="mdl-page__head mdl-page__head--rule">
        <h1>Tous les exercices</h1>
        <p className="mdl-lead">Rangés par rubrique. Le thème du jour est signalé.</p>
      </div>
      {GROUPS.map((g) => (
        <section key={g.title} className="mdl-rubrique" data-section={g.section} aria-labelledby={`rub-${g.section}`}>
          <header className="mdl-rubrique__head">
            <h2 id={`rub-${g.section}`}>{g.title}</h2>
            <p>{g.intro}</p>
          </header>
          <ul className="mdl-rubrique__list">
            {g.items.map((ex) => {
              const result = lastResult(ex.kind);
              return (
                <li key={ex.to}>
                  <Link to={ex.to} className="mdl-article">
                    <span className="mdl-article__title">
                      {ex.title}
                      {ex.themes?.includes(theme) && <Badge variant="info">Thème du jour</Badge>}
                    </span>
                    <span className="mdl-article__text">{ex.text}</span>
                    <span className="mdl-article__meta">
                      {ex.time}
                      {result && ` · ${result}`}
                    </span>
                    <span className="mdl-article__go">
                      Ouvrir <IconArrowRight size={18} />
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      {custom.length > 0 && (
        <section className="mdl-rubrique" data-section="suivi" aria-labelledby="rub-perso">
          <header className="mdl-rubrique__head">
            <h2 id="rub-perso">Préparés pour vous</h2>
            <p>Les puzzles ajoutés dans l’Atelier.</p>
          </header>
          <ul className="mdl-rubrique__list">
            {custom.map((p) => (
              <li key={p.id}>
                <Link to={`/exercices/perso/${p.id}`} className="mdl-article">
                  <span className="mdl-article__title">{p.title}</span>
                  <span className="mdl-article__meta">Puzzle ajouté dans l’Atelier.</span>
                  <span className="mdl-article__go">
                    Jouer <IconArrowRight size={18} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
