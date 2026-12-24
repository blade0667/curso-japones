import { useEffect, useState, useCallback } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Eye,
  EyeOff,
  Headphones,
  Layers,
  PenTool,
  Play,
  RotateCcw,
  Square,
  Turtle,
  Volume2,
} from 'lucide-react';
import type { LessonData, LessonSectionBlock, LessonStep, ProgressState } from '../types';
import { AudioButtons } from '../components/AudioButtons';
import { playSfx, speakDialogueSequence, speakJapanese, stopAllSpeech } from '../lib/audio';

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
  const [builderPicked, setBuilderPicked] = useState<Record<string, number[]>>({});
  const [builderResult, setBuilderResult] = useState<Record<string, boolean>>({});
  const [completionSaved, setCompletionSaved] = useState(false);

  // Dialogue interactive state
  const [hideDialoguePt, setHideDialoguePt] = useState(false);
  const [activeDialogueLine, setActiveDialogueLine] = useState(-1);

  useEffect(() => {
    let active = true;
    stopAllSpeech();
    setActiveDialogueLine(-1);
    setLesson(null);
    setError(null);
    setAnswers({});
    setBuilderPicked({});
    setBuilderResult({});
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
      stopAllSpeech();
    };
  }, [lessonId]);

  useEffect(() => {
    stopAllSpeech();
    setActiveDialogueLine(-1);
  }, [stepIdx, viewMode]);

  const currentStep: LessonStep | undefined = lesson?.steps[stepIdx];
  const currentQuiz = currentStep?.kind === 'pratica' ? currentStep.quiz : undefined;
  const isQuizStep = Boolean(currentQuiz);
  const isBuilderQuiz = currentQuiz?.mode === 'builder';
  const selectedAnswer =
    currentQuiz && !isBuilderQuiz ? answers[currentQuiz.id] : undefined;
  const isAnswered = currentQuiz
    ? isBuilderQuiz
      ? typeof builderResult[currentQuiz.id] === 'boolean'
      : typeof selectedAnswer === 'number'
    : false;
  const isLastStep = lesson ? stepIdx === lesson.steps.length - 1 : false;

  const computeQuizScore = useCallback(() => {
    if (!lesson) return { score: 0, total: 0 };
    let score = 0;
    let total = 0;
    for (const s of lesson.steps) {
      if (s.kind === 'pratica' && s.quiz) {
        total++;
        if (s.quiz.mode === 'builder') {
          if (builderResult[s.quiz.id] === true) score++;
        } else if (answers[s.quiz.id] === s.quiz.correctIndex) {
          score++;
        }
      }
    }
    return { score, total };
  }, [lesson, answers, builderResult]);

  const handleSelectAnswer = useCallback(
    (optIndex: number) => {
      if (!currentQuiz || isBuilderQuiz || isAnswered) return;
      setAnswers((prev) => ({ ...prev, [currentQuiz.id]: optIndex }));
      playSfx(
        optIndex === currentQuiz.correctIndex ? 'correct' : 'wrong',
        progress.prefs.soundEnabled
      );
    },
    [currentQuiz, isBuilderQuiz, isAnswered, progress.prefs.soundEnabled]
  );

  const handleToggleBuilderToken = (quizId: string, tokenIndex: number) => {
    if (typeof builderResult[quizId] === 'boolean') return;
    setBuilderPicked((prev) => {
      const curr = prev[quizId] || [];
      const exists = curr.includes(tokenIndex);
      return {
        ...prev,
        [quizId]: exists ? curr.filter((i) => i !== tokenIndex) : [...curr, tokenIndex],
      };
    });
  };

  const handleCheckBuilder = () => {
    if (!currentQuiz || !currentQuiz.builderTokens || !currentQuiz.builderShuffled) return;
    const picked = builderPicked[currentQuiz.id] || [];
    if (picked.length !== currentQuiz.builderTokens.length) return;
    const built = picked.map((i) => currentQuiz.builderShuffled![i]);
    const ok = built.join('') === currentQuiz.builderTokens.join('');
    setBuilderResult((prev) => ({ ...prev, [currentQuiz.id]: ok }));
    playSfx(ok ? 'correct' : 'wrong', progress.prefs.soundEnabled);
    if (currentQuiz.promptJp) {
      speakJapanese(currentQuiz.promptJp, 0.95);
    }
  };

  const handlePlayFullDialogue = async (
    items: Array<{ text: string; audioUrl?: string }>,
    rate: number,
    pauseMs: number
  ) => {
    if (activeDialogueLine >= 0) {
      stopAllSpeech();
      setActiveDialogueLine(-1);
      return;
    }
    await speakDialogueSequence(items, rate, (idx) => setActiveDialogueLine(idx), pauseMs);
  };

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
    setStepIdx(stepIdx - 1);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [stepIdx]);

  useEffect(() => {
    if (viewMode !== 'guided') return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (isQuizStep && !isBuilderQuiz && !isAnswered && ['1', '2', '3', '4'].includes(e.key)) {
        const idx = Number(e.key) - 1;
        if (currentQuiz && idx < currentQuiz.options.length) {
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
  }, [viewMode, isQuizStep, isBuilderQuiz, isAnswered, currentQuiz, handleSelectAnswer, goNext, goPrev]);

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
                        onClick={() => speakJapanese(item.jp, 0.92)}
                        title="Clique para ouvir a pronúncia"
                      >
                        <span className="jp">{item.jp}</span>
                        {progress.prefs.showRomaji && item.romaji && (
                          <span className="romaji">{item.romaji}</span>
                        )}
                        <span className="pt">
                          {item.pt.length > 26 ? item.pt.slice(0, 25) + '…' : item.pt}
                        </span>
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

            {currentStep.kind === 'exemplos' && currentStep.examples && (
              <>
                <h2 className="step-heading">{currentStep.title}</h2>
                {currentStep.lead && <p className="step-prose muted">{currentStep.lead}</p>}
                <div className="examples-stack">
                  {currentStep.examples.map((ex, i) => (
                    <div key={i} className="example-row-card">
                      <div className="example-top">
                        <span className="example-context">{ex.context}</span>
                        <AudioButtons text={ex.jp} />
                      </div>
                      <div className="example-jp">{ex.jp}</div>
                      {progress.prefs.showRomaji && (
                        <div className="example-romaji">{ex.romaji}</div>
                      )}
                      <div className="example-pt">{ex.pt}</div>
                    </div>
                  ))}
                </div>
              </>
            )}

            {currentStep.kind === 'dialogo' && currentStep.dialogue && (
              <>
                <div className="dialogue-head">
                  <div>
                    <h2 className="step-heading" style={{ marginBottom: 4 }}>
                      {currentStep.title}
                    </h2>
                    <p className="step-prose muted" style={{ margin: 0 }}>
                      Cenário: {currentStep.dialogue.scenario}
                    </p>
                  </div>
                </div>

                <div className="dialogue-controls">
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() =>
                      handlePlayFullDialogue(
                        currentStep.dialogue!.lines.map((l, idx) => ({
                          text: l.jp,
                          audioUrl: `./audio/dialogues/aula-${numStr}-line-${idx}.mp3`,
                        })),
                        1.0,
                        450
                      )
                    }
                  >
                    {activeDialogueLine >= 0 ? <Square size={14} /> : <Play size={14} />}
                    <span>
                      {activeDialogueLine >= 0 ? 'Parar áudio' : 'Ouvir diálogo completo'}
                    </span>
                  </button>

                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() =>
                      handlePlayFullDialogue(
                        currentStep.dialogue!.lines.map((l, idx) => ({
                          text: l.jp,
                          audioUrl: `./audio/dialogues/aula-${numStr}-line-${idx}.mp3`,
                        })),
                        0.75,
                        950
                      )
                    }
                    title="Reproduz devagar com pausa extra para você repetir em voz alta"
                  >
                    <Turtle size={15} />
                    <span>Shadowing (0.75x)</span>
                  </button>

                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => setHideDialoguePt((h) => !h)}
                  >
                    {hideDialoguePt ? <Eye size={15} /> : <EyeOff size={15} />}
                    <span>{hideDialoguePt ? 'Mostrar tradução' : 'Treinar escuta'}</span>
                  </button>
                </div>

                <div className="dialogue-list">
                  {currentStep.dialogue.lines.map((line, idx) => (
                    <div
                      key={idx}
                      className={`dialogue-line ${idx % 2 === 1 ? 'alt' : ''} ${
                        activeDialogueLine === idx ? 'speaking' : ''
                      }`}
                    >
                      <div className="dialogue-line-top">
                        <span className="dialogue-speaker">{line.speaker}</span>
                        <AudioButtons
                          text={line.jp}
                          audioUrl={`./audio/dialogues/aula-${numStr}-line-${idx}.mp3`}
                          compact
                        />
                      </div>
                      <div className="dialogue-jp">{line.jp}</div>
                      {progress.prefs.showRomaji && (
                        <div className="dialogue-romaji">{line.romaji}</div>
                      )}
                      {!hideDialoguePt && <div className="dialogue-pt">{line.pt}</div>}
                    </div>
                  ))}
                </div>
              </>
            )}

            {currentStep.kind === 'cultura' && (
              <div className="culture-box">
                <h2 className="step-heading">{currentStep.title}</h2>
                {renderBlocks(currentStep.blocks, progress.prefs.showRomaji, onOpenKanaChar)}
              </div>
            )}

            {currentStep.kind === 'pratica' && currentQuiz && (
              <>
                <h2 className="quiz-question">{currentQuiz.question}</h2>

                {currentQuiz.mode === 'listening' && currentQuiz.promptJp && (
                  <div className="listening-box">
                    <button
                      type="button"
                      className="btn-primary"
                      onClick={() => speakJapanese(currentQuiz.promptJp!, 1.0)}
                    >
                      <Headphones size={16} />
                      <span>Ouvir em japonês</span>
                    </button>
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() => speakJapanese(currentQuiz.promptJp!, 0.72)}
                    >
                      <Turtle size={15} />
                      <span>Ouvir devagar (0.7x)</span>
                    </button>
                    {isAnswered && (
                      <div style={{ width: '100%', marginTop: 8 }}>
                        <div className="jp-serif" style={{ fontSize: '1.35rem', fontWeight: 700 }}>
                          {currentQuiz.promptJp}
                        </div>
                        {progress.prefs.showRomaji && currentQuiz.promptRomaji && (
                          <div className="vocab-romaji">{currentQuiz.promptRomaji}</div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {(!currentQuiz.mode || currentQuiz.mode === 'choice') && currentQuiz.promptJp && (
                  <div className="quiz-prompt-jp">
                    <span>{currentQuiz.promptJp}</span>
                    <AudioButtons text={currentQuiz.promptJp} />
                  </div>
                )}

                {(!currentQuiz.mode || currentQuiz.mode === 'choice' || currentQuiz.mode === 'listening') && (
                  <>
                    <div className="quiz-options">
                      {currentQuiz.options.map((opt, idx) => {
                        let cls = 'quiz-option';
                        if (isAnswered) {
                          if (idx === selectedAnswer) {
                            cls +=
                              idx === currentQuiz.correctIndex
                                ? ' selected-correct'
                                : ' selected-wrong';
                          } else if (idx === currentQuiz.correctIndex) {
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
                          selectedAnswer === currentQuiz.correctIndex ? 'ok' : 'err'
                        }`}
                        role="status"
                      >
                        {selectedAnswer === currentQuiz.correctIndex
                          ? currentQuiz.feedbackCorrect
                          : currentQuiz.feedbackWrong}
                      </div>
                    )}
                  </>
                )}

                {currentQuiz.mode === 'builder' &&
                  currentQuiz.builderShuffled &&
                  currentQuiz.builderTokens && (
                    <div className="builder-wrap">
                      {currentQuiz.promptPt && (
                        <p className="builder-pt">“{currentQuiz.promptPt}”</p>
                      )}

                      <div className="builder-slot" aria-label="Frase montada">
                        {(builderPicked[currentQuiz.id] || []).length === 0 ? (
                          <span className="stat-label">
                            Clique nas peças abaixo na ordem correta...
                          </span>
                        ) : (
                          (builderPicked[currentQuiz.id] || []).map((tIdx) => (
                            <button
                              key={`picked-${tIdx}`}
                              type="button"
                              className="builder-token placed"
                              disabled={isAnswered}
                              onClick={() => handleToggleBuilderToken(currentQuiz.id, tIdx)}
                            >
                              {currentQuiz.builderShuffled![tIdx]}
                            </button>
                          ))
                        )}
                      </div>

                      <div className="builder-bank">
                        {currentQuiz.builderShuffled.map((tok, idx) => {
                          const used = (builderPicked[currentQuiz.id] || []).includes(idx);
                          return (
                            <button
                              key={`bank-${idx}`}
                              type="button"
                              className={`builder-token ${used ? 'used' : ''}`}
                              disabled={used || isAnswered}
                              onClick={() => handleToggleBuilderToken(currentQuiz.id, idx)}
                            >
                              {tok}
                            </button>
                          );
                        })}
                      </div>

                      {!isAnswered && (
                        <div style={{ display: 'flex', gap: 10, marginTop: 14, flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            className="btn-primary"
                            disabled={
                              (builderPicked[currentQuiz.id] || []).length !==
                              currentQuiz.builderTokens.length
                            }
                            onClick={handleCheckBuilder}
                          >
                            Conferir ordem
                          </button>
                          <button
                            type="button"
                            className="btn-secondary"
                            onClick={() =>
                              setBuilderPicked((prev) => ({ ...prev, [currentQuiz.id]: [] }))
                            }
                          >
                            <RotateCcw size={14} />
                            Limpar
                          </button>
                        </div>
                      )}

                      {isAnswered && (
                        <div
                          className={`quiz-feedback ${
                            builderResult[currentQuiz.id] ? 'ok' : 'err'
                          }`}
                          role="status"
                        >
                          <div>
                            {builderResult[currentQuiz.id]
                              ? currentQuiz.feedbackCorrect
                              : currentQuiz.feedbackWrong}
                          </div>
                          {currentQuiz.promptJp && (
                            <div style={{ marginTop: 8 }}>
                              <button
                                type="button"
                                className="audio-btn"
                                onClick={() => speakJapanese(currentQuiz.promptJp!, 0.95)}
                              >
                                <Volume2 size={14} />
                                <span>Ouvir frase</span>
                              </button>
                            </div>
                          )}
                        </div>
                      )}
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
                  ? isBuilderQuiz
                    ? 'Monte e confira a frase'
                    : 'Escolha uma resposta'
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
