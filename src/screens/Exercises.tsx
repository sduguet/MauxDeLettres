/** Tous les exercices, regroupés. */
import { Link } from 'react-router';
import type { ReactNode } from 'react';
import { IconArrowRight, IconGrid, IconLetters, IconStar, IconTarget } from '../components/Icons';
import { useShallow } from 'zustand/react/shallow';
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

const GROUPS: { id: string; title: string; intro: string; items: Ex[] }[] = [
  {
    id: 'partie',
    title: 'Partie',
    intro: 'Jouer des coups sur une vraie grille.',
    items: [
      { to: '/exercices/duplicate', title: 'Duplicate express', text: 'Une partie courte, coup après coup, avec le bilan de vos points perdus.', time: '10 à 20 min', kind: 'duplicate' },
      { to: '/exercices/dimanche', title: 'Grand puzzle du dimanche', text: 'Cinq coups enchaînés, avec un corrigé commenté.', time: '10 min', kind: 'dimanche', themes: ['dimanche'] },
      { to: '/exercices/classique', title: 'Puzzles de Classique', text: 'Reliquat, échange, défense : choisissez le meilleur coup stratégique.', time: '5 min', kind: 'classique', themes: ['joker'] },
    ],
  },
  {
    id: 'reperage',
    title: 'Repérage',
    intro: 'Lire le plateau et trouver les bonnes cases.',
    items: [
      { to: '/exercices/cases-chaudes', title: 'Chasse aux cases chaudes', text: 'Repérez les trois emplacements qui rapportent le plus.', time: '3 min', kind: 'casesChaudes', themes: ['casesCheres'] },
      { to: '/exercices/analyse', title: 'Analyse d’après-partie', text: 'Saisissez un tirage qui vous a bloquée : scrabbles et sept-plus-un à chercher.', time: '2 à 5 min', kind: 'analyse' },
    ],
  },
  {
    id: 'mots',
    title: 'Mots',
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
      <div className="mdl-page__head">
        <h1>Tous les exercices</h1>
        <p className="mdl-lead">Choisissez une famille, puis un exercice.</p>
      </div>
      <nav className="mdl-famchips" aria-label="Familles d’exercices">
        {GROUPS.map((g) => (
          <a key={g.id} href={`#rub-${g.id}`} className="mdl-famchip">
            <span className="mdl-famchip__disc">{GROUP_ICON[g.id]}</span>
            {g.title}
          </a>
        ))}
        {custom.length > 0 && (
          <a href="#rub-perso" className="mdl-famchip">
            <span className="mdl-famchip__disc">
              <IconStar size={28} />
            </span>
            Pour vous
          </a>
        )}
      </nav>
      {GROUPS.map((g) => (
        <section key={g.id} id={`rub-${g.id}`} className="mdl-section mdl-exsection" aria-labelledby={`rub-${g.id}-t`}>
          <div className="mdl-exsection__head">
            <h2 id={`rub-${g.id}-t`}>{g.title}</h2>
            <span className="mdl-pill">{g.items.length} exercices</span>
            <p>{g.intro}</p>
          </div>
          <ul className="mdl-excards">
            {g.items.map((ex) => {
              const result = lastResult(ex.kind);
              const isTheme = ex.themes?.includes(theme);
              return (
                <li key={ex.to}>
                  <Link to={ex.to} className={`mdl-excard ${isTheme ? 'is-theme' : ''}`}>
                    <span className="mdl-excard__top">
                      <span className="mdl-excard__disc">{GROUP_ICON[g.id]}</span>
                      {isTheme && <span className="mdl-pill mdl-pill--peach">Thème du jour</span>}
                    </span>
                    <span className="mdl-excard__title">{ex.title}</span>
                    <span className="mdl-excard__text">{ex.text}</span>
                    <span className="mdl-excard__meta">
                      {ex.time}
                      {result && ` · ${result}`}
                    </span>
                    <span className="mdl-excard__go">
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
        <section id="rub-perso" className="mdl-section mdl-exsection" aria-labelledby="rub-perso-t">
          <div className="mdl-exsection__head">
            <h2 id="rub-perso-t">Préparés pour vous</h2>
            <p>Les puzzles ajoutés dans l’Atelier.</p>
          </div>
          <ul className="mdl-excards">
            {custom.map((p) => (
              <li key={p.id}>
                <Link to={`/exercices/perso/${p.id}`} className="mdl-excard">
                  <span className="mdl-excard__top">
                    <span className="mdl-excard__disc">
                      <IconStar size={22} />
                    </span>
                  </span>
                  <span className="mdl-excard__title">{p.title}</span>
                  <span className="mdl-excard__meta">Puzzle ajouté dans l’Atelier.</span>
                  <span className="mdl-excard__go">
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

const GROUP_ICON: Record<string, ReactNode> = {
  partie: <IconGrid size={26} />,
  reperage: <IconTarget size={26} />,
  mots: <IconLetters size={26} />,
};

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
