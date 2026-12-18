import { useEffect, useState, useCallback } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, Layers, PenTool } from 'lucide-react';
import type { LessonData, LessonSectionBlock, LessonStep, ProgressState } from '../types';
import { AudioButtons } from '../components/AudioButtons';
import { playSfx, speakJapanese } from '../lib/audio';

interface LessonPlayerViewProps {
  lessonId: number;
  totalLessons: number;
  progress: ProgressState;
  onBackToTrail: () => void;
  onOpenLesson: (id: number) => void;
  onOpenKanaChar: (char: string) => void;
  onSaveStep: (lessonId: number, stepIndex: number) => void;
  onCompleteLesson: (lessonId: number, score: number, totalQuestions: number) => void;
}

const HAS_JP_RE = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff]/;

function extractPrimaryJp(text: string): string | null {
  const m = text.match(/[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fffー〜]+/);
  return m ? m[0].replace(/〜/g, '') : null;
}

function renderBlocks(
  blocks: LessonSectionBlock[] | undefined,
  showRomaji: boolean,
  onOpenKanaChar: (char: string) => void
) {
  if (!blocks || !blocks.length) return null;
  return blocks.map((b, idx) => {
    if (b.type === 'subheading' && b.text) {
      return (
        <h3 key={idx} className="step-subheading">
          {b.text}
        </h3>
      );
    }
    if (b.type === 'paragraph' && b.text) {
      const jpToken = extractPrimaryJp(b.text);
      return (
        <p key={idx} className="step-prose">
          {b.text}
          {jpToken && b.text.length < 180 && (
            <span style={{ marginLeft: 8, verticalAlign: 'middle' }}>
              <AudioButtons text={b.text} compact showSlow={false} />
            </span>
          )}
        </p>
      );
    }
    if (b.type === 'list' && b.items) {
      return (
        <ul key={idx} className="step-list">
          {b.items.map((item, li) => {
            const jpToken = extractPrimaryJp(item);
            return (
              <li key={li}>
                <span>{item}</span>
                {jpToken && (
                  <span style={{ marginLeft: 8, verticalAlign: 'middle' }}>
                    <AudioButtons text={jpToken} compact showSlow={false} />
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      );
    }
    if (b.type === 'table' && b.headers && b.rows) {
      const romajiCols = b.headers
        .map((h, i) => (/romaji/i.test(h) ? i : -1))
        .filter((i) => i >= 0);

      return (
        <div key={idx} className="lesson-table-wrap">
          <table className="lesson-table">
            <thead>
              <tr>
                {b.headers.map((h, hi) =>
                  !showRomaji && romajiCols.includes(hi) ? null : <th key={hi}>{h}</th>
                )}
                <th>Áudio</th>
              </tr>
            </thead>
            <tbody>
              {b.rows.map((row, ri) => {
                const jpCell = row.find((c) => HAS_JP_RE.test(c)) || '';
                const firstCharMatch = jpCell.trim().match(/^([\u3040-\u30ff\u4e00-\u9fff])$/);
                const cleanSpeech = jpCell ? extractPrimaryJp(jpCell) || jpCell : '';

                return (
                  <tr key={ri}>
                    {row.map((cell, ci) => {
                      if (!showRomaji && romajiCols.includes(ci)) return null;
                      const isJp = ci === 0 && HAS_JP_RE.test(cell);
                      return (
                        <td key={ci} className={isJp ? 'jp-cell' : undefined}>
                          {cell}
                        </td>
                      );
                    })}
                    <td>
                      <span className="table-actions">
                        {cleanSpeech && <AudioButtons text={cleanSpeech} compact />}
                        {firstCharMatch && (
                          <button
                            type="button"
                            className="audio-btn slow"
                            title={`Praticar traçado de ${firstCharMatch[1]}`}
                            aria-label={`Praticar traçado de ${firstCharMatch[1]}`}
                            onClick={() => onOpenKanaChar(firstCharMatch[1])}
                          >
                            <PenTool size={13} strokeWidth={1.8} />
                          </button>
                        )}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      );
    }
    return null;
  });
}

export function LessonPlayerView({
  lessonId,
  totalLessons,
  progress,
  onBackToTrail,
  onOpenLesson,
  onOpenKanaChar,
  onSaveStep,
  onCompleteLesson,
}: LessonPlayerViewProps) {
  const [lesson, setLesson] = useState<LessonData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [stepIdx, setStepIdx] = useState(0);
  const [viewMode, setViewMode] = useState<'guided' | 'reading'>('guided');
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [completionSaved, setCompletionSaved] = useState(false);

  useEffect(() => {
    let active = true;
    setLesson(null);
    setError(null);
    setAnswers({});
    setCompletionSaved(false);
    setViewMode('guided');

    const num = String(lessonId).padStart(2, '0');
    fetch(`./data/lessons/aula-${num}.json`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<LessonData>;
      })
      .then((data) => {
        if (!active) return;
        setLesson(data);
        const saved = progress.lessonLastStep[lessonId] || 0;
        const clamped = saved >= 0 && saved < data.steps.length - 1 ? saved : 0;
        setStepIdx(clamped);
      })
      .catch(() => {
        if (!active) return;
        setError('Não foi possível carregar esta aula. Verifique sua conexão e tente novamente.');
      });

    return () => {
      active = false;
    };
  }, [lessonId]);

  const currentStep: LessonStep | undefined = lesson?.steps[stepIdx];
  const isQuizStep = currentStep?.kind === 'pratica' && currentStep.quiz;
  const selectedAnswer =
    isQuizStep && currentStep?.quiz ? answers[currentStep.quiz.id] : undefined;
  const isAnswered = typeof selectedAnswer === 'number';
  const isLastStep = lesson ? stepIdx === lesson.steps.length - 1 : false;

  const computeQuizScore = useCallback(() => {
    if (!lesson) return { score: 0, total: 0 };
    let score = 0;
    let total = 0;
    for (const s of lesson.steps) {
      if (s.kind === 'pratica' && s.quiz) {
        total++;
        if (answers[s.quiz.id] === s.quiz.correctIndex) score++;
      }
    }
    return { score, total };
  }, [lesson, answers]);

  const handleSelectAnswer = useCallback(
    (optIndex: number) => {
      if (!currentStep?.quiz || isAnswered) return;
      const q = currentStep.quiz;
      setAnswers((prev) => ({ ...prev, [q.id]: optIndex }));
      playSfx(optIndex === q.correctIndex ? 'correct' : 'wrong', progress.prefs.soundEnabled);
    },
    [currentStep, isAnswered, progress.prefs.soundEnabled]
  );

  const goNext = useCallback(() => {
    if (!lesson) return;
    if (isQuizStep && !isAnswered) return;

    if (stepIdx < lesson.steps.length - 1) {
      const next = stepIdx + 1;
      setStepIdx(next);
      onSaveStep(lesson.id, next);
      playSfx('step', progress.prefs.soundEnabled);
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });

      if (lesson.steps[next].kind === 'resumo' && !completionSaved) {
        const { score, total } = computeQuizScore();
        onCompleteLesson(lesson.id, score, total);
        playSfx('correct', progress.prefs.soundEnabled);
        setCompletionSaved(true);
      }
    } else if (lesson.id < totalLessons) {
      onOpenLesson(lesson.id + 1);
    } else {
      onBackToTrail();
    }
  }, [
    lesson,
    stepIdx,
    isQuizStep,
    isAnswered,
    completionSaved,
    totalLessons,
    progress.prefs.soundEnabled,
    computeQuizScore,
    onSaveStep,
    onCompleteLesson,
    onOpenLesson,
    onBackToTrail,
  ]);

  const goPrev = useCallback(() => {
    if (stepIdx <= 0) return;
    const prev = stepIdx - 1;
    setStepIdx(prev);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [stepIdx]);

  useEffect(() => {
    if (viewMode !== 'guided') return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (isQuizStep && !isAnswered && ['1', '2', '3', '4'].includes(e.key)) {
        const idx = Number(e.key) - 1;
        if (currentStep?.quiz && idx < currentStep.quiz.options.length) {
          e.preventDefault();
          handleSelectAnswer(idx);
        }
        return;
      }

      if (e.key === 'ArrowRight' || e.key === ' ') {
        if (tag === 'BUTTON' && e.key === ' ') return;
        e.preventDefault();
        goNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goPrev();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [viewMode, isQuizStep, isAnswered, currentStep, handleSelectAnswer, goNext, goPrev]);

  if (error) {
    return (
      <main className="page-container">
        <div className="step-card">
          <h1 className="step-heading">Erro ao abrir aula</h1>
          <p className="step-prose muted">{error}</p>
          <button type="button" className="btn-secondary" onClick={onBackToTrail}>
            Voltar para a trilha
          </button>
        </div>
      </main>
    );
  }

  if (!lesson || !currentStep) {
    return (
      <main className="page-container">
        <div className="step-card">
          <p className="step-prose muted" style={{ margin: 0 }}>
            Carregando aula...
          </p>
        </div>
      </main>
    );
  }

  const numStr = String(lesson.id).padStart(2, '0');
  const { score, total } = computeQuizScore();

  return (
    <div className="player-shell">
      <div className="player-topbar">
        <div className="player-meta-row">
          <button type="button" className="btn-ghost" onClick={onBackToTrail}>
            <ArrowLeft size={16} strokeWidth={1.8} />
            <span>Trilha</span>
          </button>

          <span style={{ fontSize: '0.84rem', color: 'var(--muted)', fontWeight: 500 }}>
            Aula {numStr} · Módulo {lesson.moduleId} ({lesson.jlpt})
          </span>

          <div className="segmented" role="tablist" aria-label="Modo de visualização da aula">
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'guided'}
              className={viewMode === 'guided' ? 'active' : ''}
              onClick={() => setViewMode('guided')}
            >
              <Layers size={13} style={{ verticalAlign: '-2px', marginRight: 5 }} />
              Guiado
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'reading'}
              className={viewMode === 'reading' ? 'active' : ''}
              onClick={() => setViewMode('reading')}
            >
              <BookOpen size={13} style={{ verticalAlign: '-2px', marginRight: 5 }} />
              Leitura
            </button>
          </div>
        </div>

        {viewMode === 'guided' && (
          <div className="step-segments" aria-label="Progresso dos passos">
            {lesson.steps.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                className={`step-seg ${
                  idx === stepIdx ? 'current' : idx < stepIdx ? 'done' : ''
                }`}
                onClick={() => setStepIdx(idx)}
                aria-label={`Ir para o passo ${idx + 1}: ${s.title}`}
              />
            ))}
          </div>
        )}
      </div>

      <main className="player-stage">
        {viewMode === 'reading' ? (
          <article className="step-card">
            <h1 className="step-heading">
              Aula {numStr}: {lesson.title}
            </h1>
            <p className="step-prose muted">{lesson.summary}</p>
            {lesson.rawSections.map((sec, idx) => (
              <section key={idx} style={{ marginTop: 28 }}>
                <h2 className="step-subheading">{sec.title}</h2>
                {renderBlocks(sec.blocks, progress.prefs.showRomaji, onOpenKanaChar)}
              </section>
            ))}
            <div style={{ marginTop: 28, display: 'flex', gap: 10 }}>
              <button
                type="button"
                className="btn-primary"
                onClick={() => setViewMode('guided')}
              >
                Voltar ao modo guiado
              </button>
            </div>
          </article>
        ) : (
          <article key={currentStep.id} className="step-card">
            {currentStep.kind === 'abertura' && (
              <>
                <h1 className="step-heading">{currentStep.title}</h1>
                {currentStep.lead && <p className="step-prose muted">{currentStep.lead}</p>}
                {currentStep.previewItems && currentStep.previewItems.length > 0 && (
                  <div className="jp-chip-row">
                    {currentStep.previewItems.map((item, i) => (
                      <button
                        key={i}
                        type="button"
                        className="preview-tile"
                        onClick={() => speakJapanese(item.jp, 0.9)}
                        title="Clique para ouvir a pronúncia"
                      >
                        <span className="jp">{item.jp}</span>
                        {progress.prefs.showRomaji && item.romaji && (
                          <span className="romaji">{item.romaji}</span>
                        )}
                        <span className="pt">{item.pt.length > 26 ? item.pt.slice(0, 25) + '…' : item.pt}</span>
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}

            {(currentStep.kind === 'conceito' || currentStep.kind === 'tabela') && (
              <>
                <h2 className="step-heading">{currentStep.title}</h2>
                {renderBlocks(currentStep.blocks, progress.prefs.showRomaji, onOpenKanaChar)}
              </>
            )}

            {currentStep.kind === 'vocabulario' && (
              <>
                <h2 className="step-heading">{currentStep.title}</h2>
                {currentStep.vocabItems && currentStep.vocabItems.length > 0 ? (
                  <div className="vocab-grid">
                    {currentStep.vocabItems.map((v, i) => (
                      <div key={i} className="vocab-card">
                        <div className="vocab-top">
                          <span className="vocab-jp">{v.jp}</span>
                          <AudioButtons text={v.jp} compact />
                        </div>
                        {progress.prefs.showRomaji && v.romaji && (
                          <span className="vocab-romaji">{v.romaji}</span>
                        )}
                        <span className="vocab-pt">{v.pt}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  renderBlocks(currentStep.blocks, progress.prefs.showRomaji, onOpenKanaChar)
                )}
              </>
            )}

            {currentStep.kind === 'cultura' && (
              <div className="culture-box">
                <h2 className="step-heading">{currentStep.title}</h2>
                {renderBlocks(currentStep.blocks, progress.prefs.showRomaji, onOpenKanaChar)}
              </div>
            )}

            {currentStep.kind === 'pratica' && currentStep.quiz && (
              <>
                <h2 className="quiz-question">{currentStep.quiz.question}</h2>
                {currentStep.quiz.promptJp && (
                  <div className="quiz-prompt-jp">
                    <span>{currentStep.quiz.promptJp}</span>
                    <AudioButtons text={currentStep.quiz.promptJp} />
                  </div>
                )}
                {progress.prefs.showRomaji &&
                  currentStep.quiz.promptJp &&
                  currentStep.quiz.promptRomaji &&
                  isAnswered && (
                    <p className="step-prose muted" style={{ marginTop: -8 }}>
                      Leitura: {currentStep.quiz.promptRomaji}
                    </p>
                  )}

                <div className="quiz-options">
                  {currentStep.quiz.options.map((opt, idx) => {
                    const q = currentStep.quiz!;
                    let cls = 'quiz-option';
                    if (isAnswered) {
                      if (idx === selectedAnswer) {
                        cls += idx === q.correctIndex ? ' selected-correct' : ' selected-wrong';
                      } else if (idx === q.correctIndex) {
                        cls += ' reveal-correct';
                      }
                    }
                    return (
                      <button
                        key={idx}
                        type="button"
                        className={cls}
                        disabled={isAnswered}
                        onClick={() => handleSelectAnswer(idx)}
                      >
                        <span className="quiz-key">{idx + 1}</span>
                        <span className={HAS_JP_RE.test(opt) ? 'jp-serif' : undefined}>
                          {opt}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {isAnswered && (
                  <div
                    className={`quiz-feedback ${
                      selectedAnswer === currentStep.quiz.correctIndex ? 'ok' : 'err'
                    }`}
                    role="status"
                  >
                    {selectedAnswer === currentStep.quiz.correctIndex
                      ? currentStep.quiz.feedbackCorrect
                      : currentStep.quiz.feedbackWrong}
                  </div>
                )}
              </>
            )}

            {currentStep.kind === 'resumo' && (
              <>
                <div className="summary-hero">
                  <span className="hanko-seal lg" aria-hidden="true">
                    完
                  </span>
                  <div>
                    <h2 className="step-heading" style={{ marginBottom: 4 }}>
                      Aula {numStr} concluída
                    </h2>
                    <p className="step-prose muted" style={{ margin: 0 }}>
                      {lesson.title}
                    </p>
                  </div>
                </div>

                <div className="summary-metrics">
                  <div className="summary-metric-box">
                    <div className="stat-value">
                      {score}/{total}
                    </div>
                    <div className="stat-label">Acertos na prática</div>
                  </div>
                  <div className="summary-metric-box">
                    <div className="stat-value">{lesson.vocab.length}</div>
                    <div className="stat-label">Flashcards adicionados</div>
                  </div>
                  <div className="summary-metric-box">
                    <div className="stat-value">{lesson.jlpt}</div>
                    <div className="stat-label">Módulo {lesson.moduleId}</div>
                  </div>
                </div>

                {currentStep.previewItems && currentStep.previewItems.length > 0 && (
                  <div className="jp-chip-row">
                    {currentStep.previewItems.map((item, i) => (
                      <button
                        key={i}
                        type="button"
                        className="preview-tile"
                        onClick={() => speakJapanese(item.jp, 0.9)}
                      >
                        <span className="jp">{item.jp}</span>
                        {progress.prefs.showRomaji && item.romaji && (
                          <span className="romaji">{item.romaji}</span>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}
          </article>
        )}
      </main>

      {viewMode === 'guided' && (
        <footer className="player-footer">
          <div className="player-footer-inner">
            <button
              type="button"
              className="btn-secondary"
              disabled={stepIdx === 0}
              onClick={goPrev}
            >
              <ArrowLeft size={16} strokeWidth={1.8} />
              <span>Voltar</span>
            </button>

            <span className="step-counter">
              Passo {stepIdx + 1} de {lesson.steps.length}
            </span>

            <button
              type="button"
              className="btn-primary"
              disabled={Boolean(isQuizStep && !isAnswered)}
              onClick={goNext}
            >
              <span>
                {isQuizStep && !isAnswered
                  ? 'Escolha uma resposta'
                  : isLastStep
                    ? lesson.id < totalLessons
                      ? `Próxima aula (${String(lesson.id + 1).padStart(2, '0')})`
                      : 'Voltar para trilha'
                    : 'Continuar'}
              </span>
              {!(isQuizStep && !isAnswered) && <ArrowRight size={16} strokeWidth={2} />}
            </button>
          </div>
        </footer>
      )}
    </div>
  );
}
