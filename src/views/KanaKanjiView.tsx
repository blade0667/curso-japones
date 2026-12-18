import { useEffect, useRef, useState } from 'react';
import { Eraser, Eye, EyeOff, RotateCcw } from 'lucide-react';
import type { KanjiItem } from '../types';
import { AudioButtons } from '../components/AudioButtons';
import {
  HIRAGANA_BASIC,
  HIRAGANA_DAKUTEN,
  HIRAGANA_YOUON,
  KATAKANA_BASIC,
  KATAKANA_DAKUTEN,
  KATAKANA_YOUON,
  type KanaEntry,
} from '../lib/kanaData';
import { playSfx, speakJapanese } from '../lib/audio';

interface KanaKanjiViewProps {
  kanjiList: KanjiItem[];
  initialChar?: string | null;
  soundEnabled: boolean;
  onOpenLesson: (lessonId: number) => void;
}

type TabMode = 'hiragana' | 'katakana' | 'kanji' | 'quiz';

export function KanaKanjiView({
  kanjiList,
  initialChar,
  soundEnabled,
  onOpenLesson,
}: KanaKanjiViewProps) {
  const [tab, setTab] = useState<TabMode>('hiragana');
  const [kanjiFilter, setKanjiFilter] = useState<'ALL' | 'N5' | 'N4'>('ALL');
  const [selected, setSelected] = useState<{
    char: string;
    label: string;
    detail?: string;
    examples?: string;
    lessonId?: number;
  }>({
    char: 'あ',
    label: 'a',
    detail: 'Horizontal, vertical curvo e laço à direita (3 traços).',
  });
  const [showGhost, setShowGhost] = useState(true);

  // Canvas drawing state
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const lastPtRef = useRef<{ x: number; y: number } | null>(null);

  // Quick kana quiz state
  const [quizPool, setQuizPool] = useState<'hiragana' | 'katakana'>('hiragana');
  const [quizState, setQuizState] = useState<{
    target: KanaEntry;
    options: KanaEntry[];
    picked: string | null;
    streak: number;
  } | null>(null);

  const buildQuizQuestion = (poolType: 'hiragana' | 'katakana', prevStreak = 0) => {
    const src = (poolType === 'hiragana' ? HIRAGANA_BASIC : KATAKANA_BASIC).filter(
      (x): x is KanaEntry => Boolean(x)
    );
    const target = src[Math.floor(Math.random() * src.length)];
    const others = src.filter((x) => x.char !== target.char);
    const options = [target];
    while (options.length < 4 && others.length > 0) {
      const idx = Math.floor(Math.random() * others.length);
      options.push(others.splice(idx, 1)[0]);
    }
    options.sort(() => Math.random() - 0.5);
    setQuizState({ target, options, picked: null, streak: prevStreak });
  };

  useEffect(() => {
    if (tab === 'quiz' && !quizState) {
      buildQuizQuestion(quizPool, 0);
    }
  }, [tab]);

  useEffect(() => {
    if (!initialChar) return;
    const hFound = [...HIRAGANA_BASIC, ...HIRAGANA_DAKUTEN, ...HIRAGANA_YOUON].find(
      (x) => x && x.char === initialChar
    );
    if (hFound) {
      setTab('hiragana');
      setSelected({ char: hFound.char, label: hFound.romaji, detail: hFound.tip });
      return;
    }
    const kFound = [...KATAKANA_BASIC, ...KATAKANA_DAKUTEN, ...KATAKANA_YOUON].find(
      (x) => x && x.char === initialChar
    );
    if (kFound) {
      setTab('katakana');
      setSelected({ char: kFound.char, label: kFound.romaji, detail: kFound.tip });
      return;
    }
    const kjFound = kanjiList.find((k) => k.char === initialChar);
    if (kjFound) {
      setTab('kanji');
      setSelected({
        char: kjFound.char,
        label: kjFound.meaning,
        detail: kjFound.readings,
        examples: kjFound.examples,
        lessonId: kjFound.lessonId,
      });
    }
  }, [initialChar, kanjiList]);

  const drawGuide = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = canvas.width;
    ctx.clearRect(0, 0, size, size);

    // Quadrant guidelines
    ctx.save();
    ctx.strokeStyle = 'rgba(130, 125, 115, 0.3)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(size / 2, 0);
    ctx.lineTo(size / 2, size);
    ctx.moveTo(0, size / 2);
    ctx.lineTo(size, size / 2);
    ctx.stroke();
    ctx.restore();

    if (showGhost) {
      ctx.save();
      ctx.fillStyle = 'rgba(130, 125, 115, 0.16)';
      ctx.font = `700 ${Math.round(selected.char.length > 1 ? size * 0.42 : size * 0.62)}px "Shippori Mincho", serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(selected.char, size / 2, size / 2 + size * 0.03);
      ctx.restore();
    }
  };

  useEffect(() => {
    drawGuide();
  }, [selected.char, showGhost]);

  const getCanvasPt = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const startDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    lastPtRef.current = getCanvasPt(e);
  };

  const moveDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || !lastPtRef.current || !canvasRef.current) return;
    const ctx = canvasRef.current.getContext('2d');
    if (!ctx) return;
    const pt = getCanvasPt(e);
    const isDark = document.documentElement.dataset.theme === 'dark';
    ctx.strokeStyle = isDark ? '#eae4d7' : '#1c1b18';
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(lastPtRef.current.x, lastPtRef.current.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
    lastPtRef.current = pt;
  };

  const endDraw = () => {
    drawingRef.current = false;
    lastPtRef.current = null;
  };

  const selectKana = (entry: KanaEntry) => {
    setSelected({ char: entry.char, label: entry.romaji, detail: entry.tip });
    speakJapanese(entry.char, 0.9);
  };

  const selectKanji = (k: KanjiItem) => {
    setSelected({
      char: k.char,
      label: k.meaning,
      detail: k.readings,
      examples: k.examples,
      lessonId: k.lessonId,
    });
    speakJapanese(k.char, 0.9);
  };

  return (
    <main className="page-container">
      <div style={{ marginBottom: 22 }}>
        <h1 className="trail-title">Kana e Kanjis (N5 e N4)</h1>
        <p className="trail-lead">
          Clique em qualquer caractere para ouvir a pronúncia e praticar o traçado no quadro de caligrafia.
        </p>
      </div>

      <div style={{ marginBottom: 24 }}>
        <div className="segmented" role="tablist" aria-label="Sistemas de escrita">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'hiragana'}
            className={tab === 'hiragana' ? 'active' : ''}
            onClick={() => setTab('hiragana')}
          >
            Hiragana
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'katakana'}
            className={tab === 'katakana' ? 'active' : ''}
            onClick={() => setTab('katakana')}
          >
            Katakana
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'kanji'}
            className={tab === 'kanji' ? 'active' : ''}
            onClick={() => setTab('kanji')}
          >
            Kanjis ({kanjiList.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'quiz'}
            className={tab === 'quiz' ? 'active' : ''}
            onClick={() => {
              setTab('quiz');
              buildQuizQuestion(quizPool, 0);
            }}
          >
            Quiz Rápido
          </button>
        </div>
      </div>

      {tab === 'quiz' && quizState ? (
        <div className="step-card" style={{ maxWidth: 560, margin: '0 auto' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, gap: 10, flexWrap: 'wrap' }}>
            <div className="segmented">
              <button
                type="button"
                className={quizPool === 'hiragana' ? 'active' : ''}
                onClick={() => {
                  setQuizPool('hiragana');
                  buildQuizQuestion('hiragana', 0);
                }}
              >
                Hiragana
              </button>
              <button
                type="button"
                className={quizPool === 'katakana' ? 'active' : ''}
                onClick={() => {
                  setQuizPool('katakana');
                  buildQuizQuestion('katakana', 0);
                }}
              >
                Katakana
              </button>
            </div>
            <span className="stat-label tabular">Sequência: {quizState.streak}</span>
          </div>

          <div style={{ textAlign: 'center', margin: '18px 0 22px' }}>
            <div className="jp-serif" style={{ fontSize: '4.5rem', fontWeight: 700, lineHeight: 1.1 }}>
              {quizState.target.char}
            </div>
            <div style={{ marginTop: 10 }}>
              <AudioButtons text={quizState.target.char} />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            {quizState.options.map((opt) => {
              let cls = 'quiz-option';
              if (quizState.picked) {
                if (opt.char === quizState.picked) {
                  cls +=
                    opt.char === quizState.target.char ? ' selected-correct' : ' selected-wrong';
                } else if (opt.char === quizState.target.char) {
                  cls += ' reveal-correct';
                }
              }
              return (
                <button
                  key={opt.char}
                  type="button"
                  className={cls}
                  disabled={Boolean(quizState.picked)}
                  style={{ justifyContent: 'center', fontWeight: 600 }}
                  onClick={() => {
                    const ok = opt.char === quizState.target.char;
                    playSfx(ok ? 'correct' : 'wrong', soundEnabled);
                    setQuizState((prev) =>
                      prev
                        ? {
                            ...prev,
                            picked: opt.char,
                            streak: ok ? prev.streak + 1 : 0,
                          }
                        : null
                    );
                  }}
                >
                  {opt.romaji}
                </button>
              );
            })}
          </div>

          {quizState.picked && (
            <div style={{ marginTop: 18, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
              <span style={{ fontSize: '0.9rem', color: quizState.picked === quizState.target.char ? 'var(--success)' : 'var(--error)', fontWeight: 600 }}>
                {quizState.picked === quizState.target.char
                  ? `Correto! ${quizState.target.char} = ${quizState.target.romaji}`
                  : `Era "${quizState.target.romaji}".`}
              </span>
              <button
                type="button"
                className="btn-primary"
                onClick={() => buildQuizQuestion(quizPool, quizState.streak)}
              >
                <RotateCcw size={14} />
                Próximo
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="kana-layout">
          <div>
            {(tab === 'hiragana' || tab === 'katakana') && (
              <>
                <h2 className="step-subheading" style={{ marginTop: 0 }}>
                  46 caracteres básicos
                </h2>
                <div className="kana-grid">
                  {(tab === 'hiragana' ? HIRAGANA_BASIC : KATAKANA_BASIC).map((entry, idx) =>
                    entry ? (
                      <button
                        key={entry.char}
                        type="button"
                        className={`kana-cell ${selected.char === entry.char ? 'active' : ''}`}
                        onClick={() => selectKana(entry)}
                      >
                        <span className="char">{entry.char}</span>
                        <span className="romaji">{entry.romaji}</span>
                      </button>
                    ) : (
                      <div key={`empty-${idx}`} className="kana-cell empty" aria-hidden="true" />
                    )
                  )}
                </div>

                <h2 className="step-subheading">Dakuten e Handakuten</h2>
                <div className="kana-grid">
                  {(tab === 'hiragana' ? HIRAGANA_DAKUTEN : KATAKANA_DAKUTEN).map((entry) => (
                    <button
                      key={entry.char}
                      type="button"
                      className={`kana-cell ${selected.char === entry.char ? 'active' : ''}`}
                      onClick={() => selectKana(entry)}
                    >
                      <span className="char">{entry.char}</span>
                      <span className="romaji">{entry.romaji}</span>
                    </button>
                  ))}
                </div>

                <h2 className="step-subheading">Sons compostos (Youon)</h2>
                <div className="kana-grid">
                  {(tab === 'hiragana' ? HIRAGANA_YOUON : KATAKANA_YOUON).map((entry) => (
                    <button
                      key={entry.char}
                      type="button"
                      className={`kana-cell ${selected.char === entry.char ? 'active' : ''}`}
                      onClick={() => selectKana(entry)}
                    >
                      <span className="char" style={{ fontSize: '1.4rem' }}>
                        {entry.char}
                      </span>
                      <span className="romaji">{entry.romaji}</span>
                    </button>
                  ))}
                </div>
              </>
            )}

            {tab === 'kanji' && (
              <>
                <div style={{ marginBottom: 14 }}>
                  <div className="segmented" role="tablist" aria-label="Filtrar kanjis por nível">
                    <button
                      type="button"
                      className={kanjiFilter === 'ALL' ? 'active' : ''}
                      onClick={() => setKanjiFilter('ALL')}
                    >
                      Todos ({kanjiList.length})
                    </button>
                    <button
                      type="button"
                      className={kanjiFilter === 'N5' ? 'active' : ''}
                      onClick={() => setKanjiFilter('N5')}
                    >
                      N5 ({kanjiList.filter((k) => (k.jlpt || 'N5') === 'N5').length})
                    </button>
                    <button
                      type="button"
                      className={kanjiFilter === 'N4' ? 'active' : ''}
                      onClick={() => setKanjiFilter('N4')}
                    >
                      N4 ({kanjiList.filter((k) => k.jlpt === 'N4').length})
                    </button>
                  </div>
                </div>
                <div className="kanji-grid">
                  {kanjiList
                    .filter((k) => kanjiFilter === 'ALL' || (k.jlpt || 'N5') === kanjiFilter)
                    .map((k) => (
                      <button
                        key={k.char}
                        type="button"
                        className={`kanji-cell ${selected.char === k.char ? 'active' : ''}`}
                        onClick={() => selectKanji(k)}
                      >
                        <span className="char">{k.char}</span>
                        <span className="meaning">
                          {k.meaning.length > 22 ? k.meaning.slice(0, 21) + '…' : k.meaning}
                        </span>
                      </button>
                    ))}
                </div>
              </>
            )}
          </div>

          <aside className="canvas-panel" aria-label="Prática de traçado">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <div>
                <div className="jp-serif" style={{ fontSize: '2.2rem', fontWeight: 700, lineHeight: 1.1 }}>
                  {selected.char}
                </div>
                <div style={{ fontSize: '0.95rem', color: 'var(--indigo)', fontWeight: 600 }}>
                  {selected.label}
                </div>
              </div>
              <AudioButtons text={selected.char} compact />
            </div>

            {selected.detail && (
              <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--muted)', lineHeight: 1.5 }}>
                {selected.detail}
              </p>
            )}
            {selected.examples && (
              <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--ink)', lineHeight: 1.45 }}>
                <strong>Exemplos:</strong> {selected.examples}
              </p>
            )}

            <div className="draw-canvas-wrap">
              <canvas
                ref={canvasRef}
                width={320}
                height={320}
                className="draw-canvas"
                onPointerDown={startDraw}
                onPointerMove={moveDraw}
                onPointerUp={endDraw}
                onPointerCancel={endDraw}
                aria-label={`Área de desenho para praticar o caractere ${selected.char}`}
              />
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn-secondary"
                style={{ flex: 1 }}
                onClick={drawGuide}
              >
                <Eraser size={15} strokeWidth={1.8} />
                Limpar
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setShowGhost((g) => !g)}
                title={showGhost ? 'Ocultar guia' : 'Mostrar guia'}
              >
                {showGhost ? <EyeOff size={15} strokeWidth={1.8} /> : <Eye size={15} strokeWidth={1.8} />}
                <span>{showGhost ? 'Guia' : 'Sem guia'}</span>
              </button>
            </div>

            {selected.lessonId && (
              <button
                type="button"
                className="btn-ghost"
                style={{ justifyContent: 'center' }}
                onClick={() => onOpenLesson(selected.lessonId!)}
              >
                Abrir Aula {String(selected.lessonId).padStart(2, '0')}
              </button>
            )}
          </aside>
        </div>
      )}
    </main>
  );
}
