import { useEffect, useState } from 'react';
import type {
  CourseIndex,
  FlashcardItem,
  KanjiItem,
  ProgressState,
  RouteView,
  SrsCardState,
} from './types';
import {
  defaultProgressState,
  loadProgress,
  recordStudyDay,
  saveProgress,
} from './lib/storage';
import { Header } from './components/Header';
import { TrailView } from './views/TrailView';
import { LessonPlayerView } from './views/LessonPlayerView';
import { KanaKanjiView } from './views/KanaKanjiView';
import { FlashcardsView } from './views/FlashcardsView';
import { ProgressView } from './views/ProgressView';

function parseHash(): { view: RouteView; lessonId: number } {
  const hash = window.location.hash.replace(/^#\/?/, '').trim();
  if (!hash || hash === 'trilha') return { view: 'trilha', lessonId: 1 };
  const aulaMatch = hash.match(/^aula\/(\d+)$/);
  if (aulaMatch) return { view: 'aula', lessonId: Math.max(1, Number(aulaMatch[1])) };
  if (hash === 'kana') return { view: 'kana', lessonId: 1 };
  if (hash === 'flashcards') return { view: 'flashcards', lessonId: 1 };
  if (hash === 'progresso') return { view: 'progresso', lessonId: 1 };
  return { view: 'trilha', lessonId: 1 };
}

export function App() {
  const [route, setRoute] = useState<{ view: RouteView; lessonId: number }>(parseHash);
  const [progress, setProgress] = useState<ProgressState>(loadProgress);
  const [courseIndex, setCourseIndex] = useState<CourseIndex | null>(null);
  const [flashcards, setFlashcards] = useState<FlashcardItem[]>([]);
  const [kanjiList, setKanjiList] = useState<KanjiItem[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [kanaTargetChar, setKanaTargetChar] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.dataset.theme = progress.prefs.theme;
    saveProgress(progress);
  }, [progress]);

  useEffect(() => {
    const onHash = () => setRoute(parseHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    Promise.all([
      fetch('./data/course-index.json').then((r) => {
        if (!r.ok) throw new Error('Falha ao carregar índice do curso.');
        return r.json() as Promise<CourseIndex>;
      }),
      fetch('./data/flashcards.json').then((r) => (r.ok ? (r.json() as Promise<FlashcardItem[]>) : [])),
      fetch('./data/kanji-n5.json').then((r) => (r.ok ? (r.json() as Promise<KanjiItem[]>) : [])),
      fetch('./data/kanji-n4.json').then((r) => (r.ok ? (r.json() as Promise<KanjiItem[]>) : [])),
    ])
      .then(([idx, fc, kj5, kj4]) => {
        setCourseIndex(idx);
        setFlashcards(fc);
        setKanjiList([...kj5, ...kj4]);
      })
      .catch(() => {
        setLoadError('Não foi possível carregar os dados do curso.');
      });
  }, []);

  const navigate = (view: RouteView, lessonId = 1) => {
    const nextHash = view === 'aula' ? `#/aula/${lessonId}` : `#/${view}`;
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    } else {
      setRoute({ view, lessonId });
    }
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const handleTogglePref = (key: 'showRomaji' | 'soundEnabled' | 'theme') => {
    setProgress((prev) => ({
      ...prev,
      prefs: {
        ...prev.prefs,
        [key]: key === 'theme' ? (prev.prefs.theme === 'dark' ? 'light' : 'dark') : !prev.prefs[key],
      },
    }));
  };

  const handleSaveStep = (lessonId: number, stepIndex: number) => {
    setProgress((prev) =>
      recordStudyDay({
        ...prev,
        lessonLastStep: { ...prev.lessonLastStep, [lessonId]: stepIndex },
      })
    );
  };

  const handleCompleteLesson = (lessonId: number, score: number, totalQuestions: number) => {
    setProgress((prev) => {
      const existing = prev.completedLessons[lessonId];
      const bestScore = existing ? Math.max(existing.bestScore, score) : score;
      return recordStudyDay({
        ...prev,
        completedLessons: {
          ...prev.completedLessons,
          [lessonId]: {
            completedAt: new Date().toISOString(),
            bestScore,
            totalQuestions,
          },
        },
        lessonLastStep: { ...prev.lessonLastStep, [lessonId]: 0 },
      });
    });
  };

  const handleRateCard = (cardId: string, nextState: SrsCardState) => {
    setProgress((prev) =>
      recordStudyDay({
        ...prev,
        srsCards: { ...prev.srsCards, [cardId]: nextState },
      })
    );
  };

  const handleOpenKanaChar = (char: string) => {
    setKanaTargetChar(char);
    navigate('kana');
  };

  return (
    <>
      <Header
        activeView={route.view}
        prefs={progress.prefs}
        onNavigate={(v) => navigate(v)}
        onTogglePref={handleTogglePref}
      />

      {loadError ? (
        <main className="page-container">
          <div className="step-card">
            <h1 className="step-heading">Erro de carregamento</h1>
            <p className="step-prose muted">{loadError}</p>
          </div>
        </main>
      ) : !courseIndex ? (
        <main className="page-container">
          <p className="step-prose muted">Carregando trilha de japonês...</p>
        </main>
      ) : route.view === 'trilha' ? (
        <TrailView
          courseIndex={courseIndex}
          progress={progress}
          onOpenLesson={(id) => navigate('aula', id)}
        />
      ) : route.view === 'aula' ? (
        <LessonPlayerView
          lessonId={route.lessonId}
          totalLessons={courseIndex.totalLessons}
          progress={progress}
          onBackToTrail={() => navigate('trilha')}
          onOpenLesson={(id) => navigate('aula', id)}
          onOpenKanaChar={handleOpenKanaChar}
          onSaveStep={handleSaveStep}
          onCompleteLesson={handleCompleteLesson}
        />
      ) : route.view === 'kana' ? (
        <KanaKanjiView
          kanjiList={kanjiList}
          initialChar={kanaTargetChar}
          soundEnabled={progress.prefs.soundEnabled}
          onOpenLesson={(id) => navigate('aula', id)}
        />
      ) : route.view === 'flashcards' ? (
        <FlashcardsView
          courseIndex={courseIndex}
          flashcards={flashcards}
          progress={progress}
          onRateCard={handleRateCard}
          onOpenLesson={(id) => navigate('aula', id)}
        />
      ) : (
        <ProgressView
          courseIndex={courseIndex}
          progress={progress}
          onImportProgress={(next) => setProgress(next)}
          onResetProgress={() => setProgress(defaultProgressState())}
        />
      )}
    </>
  );
}
