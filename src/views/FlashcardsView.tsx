import { useMemo, useState } from 'react';
import { ArrowRight, RotateCcw } from 'lucide-react';
import type { CourseIndex, FlashcardItem, ProgressState, SrsCardState } from '../types';
import { AudioButtons } from '../components/AudioButtons';
import { formatIntervalLabel, scheduleSrs } from '../lib/storage';
import { playSfx, speakJapanese } from '../lib/audio';

interface FlashcardsViewProps {
  courseIndex: CourseIndex;
  flashcards: FlashcardItem[];
  progress: ProgressState;
  onRateCard: (cardId: string, nextState: SrsCardState) => void;
  onOpenLesson: (lessonId: number) => void;
}

export function FlashcardsView({
  courseIndex,
  flashcards,
  progress,
  onRateCard,
  onOpenLesson,
}: FlashcardsViewProps) {
  const [scope, setScope] = useState<'unlocked' | number>('unlocked');
  const [flipped, setFlipped] = useState(false);
  const [reviewedToday, setReviewedToday] = useState(0);

  const deck = useMemo(() => {
    const completedSet = new Set(Object.keys(progress.completedLessons).map(Number));
    if (scope === 'unlocked') {
      const unlocked = flashcards.filter((c) => completedSet.has(c.lessonId));
      return unlocked.length > 0 ? unlocked : flashcards.filter((c) => c.moduleId === 1);
    }
    return flashcards.filter((c) => c.moduleId === scope);
  }, [flashcards, progress.completedLessons, scope]);

  const dueQueue = useMemo(() => {
    const nowIso = new Date().toISOString();
    return deck.filter((c) => {
      const s = progress.srsCards[c.id];
      return !s || s.dueAt <= nowIso || s.interval === 0;
    });
  }, [deck, progress.srsCards]);

  const currentCard = dueQueue[0] || null;
  const completedCount = Object.keys(progress.completedLessons).length;

  const handleRate = (quality: 1 | 2 | 3 | 4) => {
    if (!currentCard) return;
    const prev = progress.srsCards[currentCard.id];
    const next = scheduleSrs(prev, quality);
    onRateCard(currentCard.id, next);
    playSfx(quality >= 3 ? 'correct' : 'step', progress.prefs.soundEnabled);
    setFlipped(false);
    setReviewedToday((r) => r + 1);
  };

  return (
    <main className="page-container">
      <div style={{ marginBottom: 22 }}>
        <h1 className="trail-title">Flashcards com repetição espaçada</h1>
        <p className="trail-lead">
          {completedCount > 0
            ? 'Revise o vocabulário das aulas concluídas ou escolha qualquer módulo abaixo.'
            : 'Você ainda não concluiu aulas, então liberamos o Módulo 1 para testar agora mesmo.'}
        </p>
      </div>

      <div className="trail-toolbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <label htmlFor="deck-scope" className="stat-label" style={{ fontWeight: 600 }}>
            Baralho:
          </label>
          <select
            id="deck-scope"
            className="search-input"
            style={{ width: 'auto', minWidth: 240, paddingLeft: 12 }}
            value={scope}
            onChange={(e) => {
              const v = e.target.value;
              setScope(v === 'unlocked' ? 'unlocked' : Number(v));
              setFlipped(false);
            }}
          >
            <option value="unlocked">
              {completedCount > 0
                ? 'Aulas concluídas'
                : 'Módulo 1 (prévia)'}
            </option>
            {courseIndex.modules.map((m) => (
              <option key={m.id} value={m.id}>
                Módulo {m.id}: {m.title} ({m.jlpt})
              </option>
            ))}
          </select>
        </div>

        <span className="stat-label tabular">
          {dueQueue.length} pendentes · {reviewedToday} revisados nesta sessão
        </span>
      </div>

      <div className="flashcard-stage">
        {!currentCard ? (
          <div className="flashcard-box">
            <span className="hanko-seal lg" aria-hidden="true">
              済
            </span>
            <h2 className="step-subheading" style={{ margin: '8px 0 0' }}>
              Tudo revisado neste baralho
            </h2>
            <p className="step-prose muted" style={{ margin: 0 }}>
              Volte amanhã para reforçar a memória de longo prazo ou selecione outro módulo.
            </p>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setScope((prev) => (prev === 'unlocked' ? 1 : 'unlocked'))}
            >
              <RotateCcw size={15} />
              Trocar baralho
            </button>
          </div>
        ) : (
          <>
            <div
              className="flashcard-box"
              role="button"
              tabIndex={0}
              onClick={() => {
                if (!flipped) {
                  setFlipped(true);
                  playSfx('step', progress.prefs.soundEnabled);
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setFlipped((f) => !f);
                }
              }}
              aria-label={flipped ? 'Resposta do flashcard' : 'Mostrar resposta do flashcard'}
            >
              <span className="stat-label" style={{ marginBottom: 4 }}>
                Aula {String(currentCard.lessonId).padStart(2, '0')}
              </span>
              <div className="flashcard-jp">{currentCard.jp}</div>
              <AudioButtons text={currentCard.jp} />

              {flipped ? (
                <div style={{ marginTop: 12, borderTop: '1px solid var(--border)', paddingTop: 14, width: '100%' }}>
                  {currentCard.romaji && (
                    <div className="flashcard-romaji">{currentCard.romaji}</div>
                  )}
                  <div className="flashcard-pt">{currentCard.pt}</div>
                  {currentCard.note && (
                    <p className="stat-label" style={{ marginTop: 8 }}>
                      {currentCard.note}
                    </p>
                  )}
                </div>
              ) : (
                <p className="stat-label" style={{ marginTop: 12 }}>
                  Clique no cartão para revelar a tradução
                </p>
              )}
            </div>

            {!flipped ? (
              <div style={{ display: 'flex', justifyContent: 'center', marginTop: 16 }}>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => {
                    setFlipped(true);
                    speakJapanese(currentCard.jp, 0.95);
                  }}
                >
                  Mostrar resposta
                  <ArrowRight size={16} />
                </button>
              </div>
            ) : (
              <div className="srs-actions">
                {([1, 2, 3, 4] as const).map((q) => {
                  const labels: Record<1 | 2 | 3 | 4, { name: string; cls: string }> = {
                    1: { name: 'Esqueci', cls: 'again' },
                    2: { name: 'Difícil', cls: 'hard' },
                    3: { name: 'Bom', cls: 'good' },
                    4: { name: 'Fácil', cls: 'easy' },
                  };
                  const preview = scheduleSrs(progress.srsCards[currentCard.id], q);
                  return (
                    <button
                      key={q}
                      type="button"
                      className={`srs-btn ${labels[q].cls}`}
                      onClick={() => handleRate(q)}
                    >
                      {labels[q].name}
                      <span>{formatIntervalLabel(preview.interval)}</span>
                    </button>
                  );
                })}
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'center', marginTop: 14 }}>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => onOpenLesson(currentCard.lessonId)}
              >
                Abrir Aula {String(currentCard.lessonId).padStart(2, '0')}
              </button>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
