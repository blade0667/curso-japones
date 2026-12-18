import { useMemo, useState } from 'react';
import { ArrowRight, Check, Search } from 'lucide-react';
import type { CourseIndex, LessonIndexItem, ProgressState } from '../types';
import { computeStreak } from '../lib/storage';

interface TrailViewProps {
  courseIndex: CourseIndex;
  progress: ProgressState;
  onOpenLesson: (lessonId: number) => void;
}

type LevelFilter = 'ALL' | 'N5' | 'N4' | 'N3' | 'N2N1';

export function TrailView({ courseIndex, progress, onOpenLesson }: TrailViewProps) {
  const [query, setQuery] = useState('');
  const [levelFilter, setLevelFilter] = useState<LevelFilter>('ALL');

  const completedCount = Object.keys(progress.completedLessons).length;
  const totalLessons = courseIndex.totalLessons;
  const pct = totalLessons ? Math.round((completedCount / totalLessons) * 100) : 0;
  const streak = computeStreak(progress.studyDays);

  const n5Lessons = courseIndex.lessons.filter((l) => l.jlpt === 'N5');
  const n4Lessons = courseIndex.lessons.filter((l) => l.jlpt === 'N4');
  const n3Lessons = courseIndex.lessons.filter((l) => l.jlpt === 'N3');
  const advLessons = courseIndex.lessons.filter((l) => l.jlpt === 'N2' || l.jlpt === 'N1');
  const n5Done = n5Lessons.filter((l) => Boolean(progress.completedLessons[l.id])).length;
  const n4Done = n4Lessons.filter((l) => Boolean(progress.completedLessons[l.id])).length;
  const advDone =
    n3Lessons.filter((l) => Boolean(progress.completedLessons[l.id])).length +
    advLessons.filter((l) => Boolean(progress.completedLessons[l.id])).length;

  const nextLesson: LessonIndexItem = useMemo(() => {
    const firstIncomplete = courseIndex.lessons.find((l) => !progress.completedLessons[l.id]);
    return firstIncomplete || courseIndex.lessons[0];
  }, [courseIndex.lessons, progress.completedLessons]);

  const isResumingNext =
    nextLesson &&
    !progress.completedLessons[nextLesson.id] &&
    (progress.lessonLastStep[nextLesson.id] || 0) > 0;

  const matchesLevel = (jlpt: string) => {
    if (levelFilter === 'ALL') return true;
    if (levelFilter === 'N2N1') return jlpt === 'N2' || jlpt === 'N1';
    return jlpt === levelFilter;
  };

  const filteredModules = useMemo(() => {
    const q = query.trim().toLowerCase();
    return courseIndex.modules
      .filter((mod) => matchesLevel(mod.jlpt))
      .map((mod) => {
        const lessons = courseIndex.lessons.filter((l) => {
          if (l.moduleId !== mod.id) return false;
          if (!q) return true;
          return (
            l.title.toLowerCase().includes(q) ||
            l.summary.toLowerCase().includes(q) ||
            `aula ${l.id}`.includes(q) ||
            `aula ${String(l.id).padStart(2, '0')}`.includes(q)
          );
        });
        return { mod, lessons };
      })
      .filter((g) => g.lessons.length > 0);
  }, [courseIndex, query, levelFilter]);

  return (
    <main className="page-container">
      <section className="trail-summary" aria-label="Resumo do curso">
        <div>
          <h1 className="trail-title">Do zero à fluência, uma tela por vez</h1>
          <p className="trail-lead">
            {totalLessons} aulas estruturadas em {courseIndex.modules.length} módulos do N5 ao N1 com áudio em japonês, leitura guiada, quizzes com explicação e flashcards.
          </p>

          <div className="trail-stats">
            <div className="stat-item">
              <span className="stat-value">
                {completedCount}/{totalLessons}
              </span>
              <span className="stat-label">Aulas concluídas ({pct}%)</span>
            </div>
            <div className="stat-item">
              <span className="stat-value">
                {n5Done}/{n5Lessons.length}
              </span>
              <span className="stat-label">N5</span>
            </div>
            <div className="stat-item">
              <span className="stat-value">
                {n4Done}/{n4Lessons.length}
              </span>
              <span className="stat-label">N4</span>
            </div>
            <div className="stat-item">
              <span className="stat-value">
                {advDone}/{n3Lessons.length + advLessons.length}
              </span>
              <span className="stat-label">N3–N1</span>
            </div>
            <div className="stat-item">
              <span className="stat-value">
                {streak} {streak === 1 ? 'dia' : 'dias'}
              </span>
              <span className="stat-label">Sequência</span>
            </div>
          </div>

          <div
            className="trail-progress-track"
            role="progressbar"
            aria-valuenow={pct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Progresso total do curso"
          >
            <div className="trail-progress-fill" style={{ width: `${pct}%` }} />
          </div>
        </div>

        <div className="trail-cta-col">
          <button
            type="button"
            className="btn-primary"
            onClick={() => onOpenLesson(nextLesson.id)}
          >
            <span>
              {completedCount === 0 && !isResumingNext
                ? 'Começar Aula 01'
                : isResumingNext
                  ? `Retomar Aula ${String(nextLesson.id).padStart(2, '0')}`
                  : `Continuar Aula ${String(nextLesson.id).padStart(2, '0')}`}
            </span>
            <ArrowRight size={16} strokeWidth={2} />
          </button>
          <span className="trail-cta-note">{nextLesson.title}</span>
        </div>
      </section>

      <div className="trail-toolbar">
        <div className="segmented" role="tablist" aria-label="Filtrar por nível JLPT" style={{ flexWrap: 'wrap' }}>
          <button
            type="button"
            role="tab"
            aria-selected={levelFilter === 'ALL'}
            className={levelFilter === 'ALL' ? 'active' : ''}
            onClick={() => setLevelFilter('ALL')}
          >
            Todos ({totalLessons})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={levelFilter === 'N5'}
            className={levelFilter === 'N5' ? 'active' : ''}
            onClick={() => setLevelFilter('N5')}
          >
            N5 ({n5Lessons.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={levelFilter === 'N4'}
            className={levelFilter === 'N4' ? 'active' : ''}
            onClick={() => setLevelFilter('N4')}
          >
            N4 ({n4Lessons.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={levelFilter === 'N3'}
            className={levelFilter === 'N3' ? 'active' : ''}
            onClick={() => setLevelFilter('N3')}
          >
            N3 ({n3Lessons.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={levelFilter === 'N2N1'}
            className={levelFilter === 'N2N1' ? 'active' : ''}
            onClick={() => setLevelFilter('N2N1')}
          >
            N2–N1 ({advLessons.length})
          </button>
        </div>

        <div className="search-box">
          <Search size={16} strokeWidth={1.8} />
          <input
            type="search"
            className="search-input"
            placeholder="Buscar aula, partícula, kanji..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Buscar aulas"
          />
        </div>
      </div>

      {filteredModules.length === 0 ? (
        <div className="step-card">
          <h2 className="step-subheading" style={{ marginTop: 0 }}>
            Nenhuma aula encontrada
          </h2>
          <p className="step-prose muted">
            Tente buscar por outro termo ou limpar o filtro de nível.
          </p>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              setQuery('');
              setLevelFilter('ALL');
            }}
          >
            Limpar filtros
          </button>
        </div>
      ) : (
        <div className="modules-list">
          {filteredModules.map(({ mod, lessons }) => {
            const modTotal = courseIndex.lessons.filter((l) => l.moduleId === mod.id).length;
            const modDone = courseIndex.lessons.filter(
              (l) => l.moduleId === mod.id && Boolean(progress.completedLessons[l.id])
            ).length;
            const modPct = modTotal ? Math.round((modDone / modTotal) * 100) : 0;

            return (
              <section key={mod.id} className="module-block">
                <div className="module-header">
                  <div className="module-title-row">
                    <span className="module-num">Módulo {mod.id}</span>
                    <h2 className="module-title">{mod.title}</h2>
                    <span className="module-level">{mod.jlpt}</span>
                  </div>
                  <div className="module-progress-meta">
                    <span>
                      {modDone}/{modTotal} concluídas
                    </span>
                    <div className="module-mini-bar" aria-hidden="true">
                      <span style={{ width: `${modPct}%` }} />
                    </div>
                  </div>
                </div>

                <div className="lessons-grid">
                  {lessons.map((lesson) => {
                    const done = progress.completedLessons[lesson.id];
                    const savedStep = progress.lessonLastStep[lesson.id] || 0;
                    const inProgress = !done && savedStep > 0;
                    const numStr = String(lesson.id).padStart(2, '0');

                    return (
                      <button
                        key={lesson.id}
                        type="button"
                        className="lesson-row"
                        onClick={() => onOpenLesson(lesson.id)}
                      >
                        <span className={`lesson-row-num ${done ? 'done' : ''}`}>
                          {done ? (
                            <span className="hanko-seal" title="Aula concluída">
                              完
                            </span>
                          ) : (
                            numStr
                          )}
                        </span>

                        <div className="lesson-row-body">
                          <div className="lesson-row-title">{lesson.title}</div>
                          <div className="lesson-row-meta">
                            <span>{lesson.estimatedMinutes} min</span>
                            <span>{lesson.stepCount} passos</span>
                            <span>{lesson.quizCount} práticas</span>
                          </div>
                        </div>

                        <div className="lesson-row-right">
                          {done ? (
                            <span className="score-text">
                              <Check size={14} style={{ verticalAlign: '-2px', marginRight: 3 }} />
                              {done.bestScore}/{done.totalQuestions}
                            </span>
                          ) : inProgress ? (
                            <span className="resume-text">
                              Passo {savedStep + 1}/{lesson.stepCount}
                            </span>
                          ) : (
                            <ArrowRight size={16} strokeWidth={1.7} color="var(--muted)" />
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </main>
  );
}
