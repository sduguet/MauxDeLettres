import { Component, lazy, Suspense, useEffect, type ReactNode } from 'react';
import { createBrowserRouter, Outlet, RouterProvider, useNavigate, useLocation } from 'react-router';
import { AppHeader } from './components/AppHeader';
import { ToastHost } from './components/Toast';
import { Button, Skeleton } from './components/ui';
import { useSettings } from './store/settings';
import { useStreak } from './store/streak';
import { useContent, isContentFile } from './store/content';
import { loadDictionary, useDictionary } from './lib/dictionary';
import { Welcome } from './screens/Welcome';
import { Home } from './screens/Home';

const DailyPuzzle = lazy(() => import('./screens/DailyPuzzle'));
const PuzzleHistory = lazy(() => import('./screens/PuzzleHistory'));
const SeanceScreen = lazy(() => import('./screens/Seance'));
const NotebookScreen = lazy(() => import('./screens/Notebook'));
const ReviewScreen = lazy(() => import('./screens/Review'));
const Exercises = lazy(() => import('./screens/Exercises'));
const Duplicate = lazy(() => import('./screens/Duplicate'));
const Tirages = lazy(() => import('./screens/Tirages'));
const Raccords = lazy(() => import('./screens/Raccords'));
const Validite = lazy(() => import('./screens/Validite'));
const Paliers = lazy(() => import('./screens/Paliers'));
const CasesChaudes = lazy(() => import('./screens/CasesChaudes'));
const Analyse = lazy(() => import('./screens/Analyse'));
const Classique = lazy(() => import('./screens/Classique'));
const Dimanche = lazy(() => import('./screens/Dimanche'));
const SemaineOds = lazy(() => import('./screens/SemaineOds'));
const Progression = lazy(() => import('./screens/Progression'));
const Reglages = lazy(() => import('./screens/Reglages'));
const Atelier = lazy(() => import('./screens/Atelier'));
const PersoPuzzle = lazy(() => import('./screens/PersoPuzzle'));

function useApplySettings() {
  const { textSize, contrast, motion } = useSettings();
  useEffect(() => {
    const h = document.documentElement;
    h.dataset.textSize = textSize;
    h.dataset.contrast = contrast;
    h.dataset.motion = motion;
  }, [textSize, contrast, motion]);
}

function GlobalKeys() {
  const navigate = useNavigate();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && !e.altKey && !e.ctrlKey && !e.defaultPrevented) {
        // « Entrée » déclenche l'action principale de l'écran (bouton marqué data-enter),
        // sauf si l'on est dans un champ, sur un autre bouton, ou dans une fenêtre.
        const t = e.target as HTMLElement | null;
        if (t && (t.closest('input, textarea, select, button, a, [contenteditable]') || t.closest('[role="dialog"]'))) return;
        if (document.querySelector('[role="dialog"]')) return;
        const btns = [...document.querySelectorAll<HTMLButtonElement>('button[data-enter]:not(:disabled)')];
        const btn = btns[btns.length - 1];
        if (btn) {
          e.preventDefault();
          btn.click();
        }
        return;
      }
      if (!e.altKey) return;
      const map: Record<string, string> = { '0': '/', '1': '/puzzle-du-jour', '2': '/seance', '3': '/carnet' };
      const to = map[e.key];
      if (to) {
        e.preventDefault();
        navigate(to);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [navigate]);
  return null;
}

class ErrorBoundary extends Component<{ children: ReactNode; resetKey: string }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidUpdate(prev: { resetKey: string }) {
    if (prev.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: null });
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="mdl-page mdl-narrow">
        <h1>Quelque chose s’est mal passé.</h1>
        <p>Votre progression est enregistrée.</p>
        <Button variant="primary" onClick={() => (window.location.href = '/')}>
          Revenir à l’accueil
        </Button>
        <details className="mdl-details">
          <summary>Détails pour votre fils</summary>
          <pre>{this.state.error.stack ?? this.state.error.message}</pre>
        </details>
      </div>
    );
  }
}

function Layout() {
  useApplySettings();
  const status = useDictionary((s) => s.status);
  const welcomed = useSettings((s) => s.welcomed);
  const location = useLocation();
  useEffect(() => {
    loadDictionary().catch(() => undefined);
    useStreak.getState().reconcile();
    fetch('/contenu.json')
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (isContentFile(j)) useContent.getState().setBundled({ puzzles: j.puzzles, racks: j.racks, lists: j.lists });
      })
      .catch(() => undefined);
  }, []);
  if (status !== 'ready' || !welcomed) return <Welcome />;
  return (
    <>
      <AppHeader />
      <GlobalKeys />
      <main className="mdl-main" id="contenu">
        <ErrorBoundary resetKey={location.pathname}>
          <Suspense
            fallback={
              <div className="mdl-page">
                <Skeleton lines={4} />
              </div>
            }
          >
            <Outlet />
          </Suspense>
        </ErrorBoundary>
      </main>
      <ToastHost />
    </>
  );
}

const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { path: '/', element: <Home /> },
      { path: '/puzzle-du-jour', element: <DailyPuzzle /> },
      { path: '/puzzle-du-jour/historique', element: <PuzzleHistory /> },
      { path: '/seance', element: <SeanceScreen /> },
      { path: '/carnet', element: <NotebookScreen /> },
      { path: '/carnet/revision', element: <ReviewScreen /> },
      { path: '/exercices', element: <Exercises /> },
      { path: '/exercices/duplicate', element: <Duplicate /> },
      { path: '/exercices/tirages', element: <Tirages /> },
      { path: '/exercices/raccords', element: <Raccords /> },
      { path: '/exercices/validite', element: <Validite /> },
      { path: '/exercices/paliers', element: <Paliers /> },
      { path: '/exercices/cases-chaudes', element: <CasesChaudes /> },
      { path: '/exercices/analyse', element: <Analyse /> },
      { path: '/exercices/classique', element: <Classique /> },
      { path: '/exercices/dimanche', element: <Dimanche /> },
      { path: '/exercices/semaine-ods', element: <SemaineOds /> },
      { path: '/exercices/perso/:id', element: <PersoPuzzle /> },
      { path: '/progression', element: <Progression /> },
      { path: '/reglages', element: <Reglages /> },
      { path: '/atelier', element: <Atelier /> },
      { path: '*', element: <Home /> },
    ],
  },
]);

export function App() {
  return <RouterProvider router={router} />;
}
