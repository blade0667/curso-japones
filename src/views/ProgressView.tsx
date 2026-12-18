import { useRef, useState } from 'react';
import { Download, RotateCcw, Upload } from 'lucide-react';
import type { CourseIndex, ProgressState } from '../types';
import { computeStreak, exportProgressJson, parseImportedProgress } from '../lib/storage';

interface ProgressViewProps {
  courseIndex: CourseIndex;
  progress: ProgressState;
  onImportProgress: (next: ProgressState) => void;
  onResetProgress: () => void;
}

export function ProgressView({
  courseIndex,
  progress,
  onImportProgress,
  onResetProgress,
}: ProgressViewProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const entries = Object.values(progress.completedLessons);
  const completedCount = entries.length;
  const pct = Math.round((completedCount / courseIndex.totalLessons) * 100);

  const totalQuizScore = entries.reduce((acc, e) => acc + e.bestScore, 0);
  const totalQuizQuestions = entries.reduce((acc, e) => acc + e.totalQuestions, 0);
  const avgQuizPct =
    totalQuizQuestions > 0 ? Math.round((totalQuizScore / totalQuizQuestions) * 100) : 0;

  const srsValues = Object.values(progress.srsCards);
  const reviewedCount = srsValues.length;
  const masteredCount = srsValues.filter((c) => c.interval >= 7).length;
  const streak = computeStreak(progress.studyDays);

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseImportedProgress(text);
      if (!parsed) {
        setStatusMsg('Arquivo inválido. Selecione um backup JSON exportado pelo Koto.');
      } else {
        onImportProgress(parsed);
        setStatusMsg('Backup importado com sucesso.');
      }
    } catch {
      setStatusMsg('Não foi possível ler o arquivo selecionado.');
    }
    e.target.value = '';
  };

  return (
    <main className="page-container">
      <div style={{ marginBottom: 12 }}>
        <h1 className="trail-title">Progresso e backup</h1>
        <p className="trail-lead">
          Todo o progresso fica salvo no seu navegador. Exporte um arquivo JSON para levar seus avanços para outro aparelho.
        </p>
      </div>

      <div className="metrics-row">
        <div className="metric-card">
          <div className="val">
            {completedCount}/{courseIndex.totalLessons}
          </div>
          <div className="lbl">Aulas concluídas ({pct}%)</div>
        </div>
        <div className="metric-card">
          <div className="val">{totalQuizQuestions > 0 ? `${avgQuizPct}%` : '—'}</div>
          <div className="lbl">Média nas práticas</div>
        </div>
        <div className="metric-card">
          <div className="val">
            {masteredCount}/{reviewedCount}
          </div>
          <div className="lbl">Cartões dominados (intervalo ≥ 7d)</div>
        </div>
        <div className="metric-card">
          <div className="val">
            {streak} {streak === 1 ? 'dia' : 'dias'}
          </div>
          <div className="lbl">Sequência de estudo</div>
        </div>
      </div>

      <section className="step-card" style={{ marginBottom: 24 }}>
        <h2 className="step-subheading" style={{ marginTop: 0 }}>
          Andamento por módulo
        </h2>
        {courseIndex.modules.map((mod) => {
          const modLessons = courseIndex.lessons.filter((l) => l.moduleId === mod.id);
          const done = modLessons.filter((l) => Boolean(progress.completedLessons[l.id])).length;
          const modPct = modLessons.length ? Math.round((done / modLessons.length) * 100) : 0;
          return (
            <div key={mod.id} className="progress-module-row">
              <div>
                <span className="module-num" style={{ marginRight: 8 }}>
                  Módulo {mod.id}
                </span>
                <strong>{mod.title}</strong>
                <span className="module-level" style={{ marginLeft: 8 }}>
                  {mod.jlpt}
                </span>
              </div>
              <span className="stat-label tabular">
                {done}/{modLessons.length} ({modPct}%)
              </span>
              <div className="progress-bar-full">
                <span style={{ width: `${modPct}%` }} />
              </div>
            </div>
          );
        })}
      </section>

      <section className="step-card">
        <h2 className="step-subheading" style={{ marginTop: 0 }}>
          Backup e dados locais
        </h2>
        <p className="step-prose muted">
          Os arquivos exportados incluem aulas concluídas, último passo aberto, agendamentos SM-2 dos flashcards e preferências de leitura.
        </p>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          <button
            type="button"
            className="btn-primary"
            onClick={() => {
              exportProgressJson(progress);
              setStatusMsg('Backup JSON baixado.');
            }}
          >
            <Download size={16} />
            Exportar JSON
          </button>

          <button
            type="button"
            className="btn-secondary"
            onClick={() => fileRef.current?.click()}
          >
            <Upload size={16} />
            Importar JSON
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            style={{ display: 'none' }}
            onChange={handleImportFile}
          />

          <button
            type="button"
            className="btn-ghost"
            style={{ color: 'var(--error)' }}
            onClick={() => dialogRef.current?.showModal()}
          >
            <RotateCcw size={15} />
            Zerar progresso
          </button>
        </div>

        {statusMsg && (
          <p className="stat-label" style={{ marginTop: 12, color: 'var(--indigo)', fontWeight: 500 }} role="status">
            {statusMsg}
          </p>
        )}
      </section>

      <dialog ref={dialogRef} className="confirm-dialog">
        <h2 className="step-subheading" style={{ marginTop: 0 }}>
          Zerar todo o progresso?
        </h2>
        <p className="step-prose muted">
          Isso apaga aulas concluídas, notas das práticas e revisões de flashcards deste navegador. Exporte um backup antes se quiser guardar.
        </p>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 20 }}>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => dialogRef.current?.close()}
          >
            Cancelar
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={() => {
              onResetProgress();
              setStatusMsg('Progresso reiniciado.');
              dialogRef.current?.close();
            }}
          >
            Confirmar e zerar
          </button>
        </div>
      </dialog>
    </main>
  );
}
