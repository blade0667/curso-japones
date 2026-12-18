import type { ProgressState, SrsCardState } from '../types';

const STORAGE_KEY = 'koto_jp_progress_v1';

export function todayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function defaultProgressState(): ProgressState {
  return {
    version: 1,
    completedLessons: {},
    lessonLastStep: {},
    srsCards: {},
    studyDays: [],
    prefs: {
      showRomaji: true,
      soundEnabled: true,
      theme: 'light',
    },
  };
}

export function loadProgress(): ProgressState {
  if (typeof window === 'undefined') return defaultProgressState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultProgressState();
    const parsed = JSON.parse(raw) as Partial<ProgressState>;
    const def = defaultProgressState();
    return {
      version: 1,
      completedLessons:
        parsed.completedLessons && typeof parsed.completedLessons === 'object'
          ? parsed.completedLessons
          : {},
      lessonLastStep:
        parsed.lessonLastStep && typeof parsed.lessonLastStep === 'object'
          ? parsed.lessonLastStep
          : {},
      srsCards:
        parsed.srsCards && typeof parsed.srsCards === 'object' ? parsed.srsCards : {},
      studyDays: Array.isArray(parsed.studyDays) ? parsed.studyDays : [],
      prefs: {
        showRomaji:
          typeof parsed.prefs?.showRomaji === 'boolean'
            ? parsed.prefs.showRomaji
            : def.prefs.showRomaji,
        soundEnabled:
          typeof parsed.prefs?.soundEnabled === 'boolean'
            ? parsed.prefs.soundEnabled
            : def.prefs.soundEnabled,
        theme: parsed.prefs?.theme === 'dark' ? 'dark' : 'light',
      },
    };
  } catch {
    return defaultProgressState();
  }
}

export function saveProgress(state: ProgressState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors
  }
}

export function recordStudyDay(state: ProgressState): ProgressState {
  const today = todayIsoDate();
  if (state.studyDays.includes(today)) return state;
  return {
    ...state,
    studyDays: [...state.studyDays, today].sort(),
  };
}

export function computeStreak(studyDays: string[]): number {
  if (!studyDays.length) return 0;
  const set = new Set(studyDays);
  const d = new Date();
  let streak = 0;

  const checkKey = (date: Date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
      date.getDate()
    ).padStart(2, '0')}`;

  if (!set.has(checkKey(d))) {
    d.setDate(d.getDate() - 1);
    if (!set.has(checkKey(d))) return 0;
  }

  while (set.has(checkKey(d))) {
    streak++;
    d.setDate(d.getDate() - 1);
  }
  return streak;
}

// SM-2 simplified scheduler: quality 1=Again, 2=Hard, 3=Good, 4=Easy
export function scheduleSrs(
  prev: SrsCardState | undefined,
  quality: 1 | 2 | 3 | 4
): SrsCardState {
  const ease = prev ? prev.ease : 2.5;
  const reps = prev ? prev.reps : 0;
  const interval = prev ? prev.interval : 0;

  let nextReps = reps;
  let nextInterval = 1;
  let nextEase = ease;

  if (quality === 1) {
    nextReps = 0;
    nextInterval = 0; // due again today/immediately
    nextEase = Math.max(1.3, ease - 0.2);
  } else if (quality === 2) {
    nextReps = reps + 1;
    nextInterval = reps === 0 ? 1 : Math.max(1, Math.round(interval * 1.2));
    nextEase = Math.max(1.3, ease - 0.14);
  } else if (quality === 3) {
    nextReps = reps + 1;
    if (reps === 0) nextInterval = 1;
    else if (reps === 1) nextInterval = 4;
    else nextInterval = Math.max(2, Math.round(interval * ease));
  } else {
    nextReps = reps + 1;
    if (reps === 0) nextInterval = 4;
    else nextInterval = Math.max(5, Math.round(interval * ease * 1.3));
    nextEase = Math.min(3.0, ease + 0.15);
  }

  const due = new Date();
  due.setDate(due.getDate() + nextInterval);
  return {
    interval: nextInterval,
    ease: Number(nextEase.toFixed(2)),
    reps: nextReps,
    dueAt: due.toISOString(),
  };
}

export function formatIntervalLabel(days: number): string {
  if (days <= 0) return 'Agora';
  if (days === 1) return '1 dia';
  if (days < 30) return `${days} dias`;
  const months = Math.round(days / 30);
  return months === 1 ? '1 mês' : `${months} meses`;
}

export function exportProgressJson(state: ProgressState): void {
  const blob = new Blob([JSON.stringify(state, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `koto-japones-progresso-${todayIsoDate()}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function parseImportedProgress(rawJson: string): ProgressState | null {
  try {
    const parsed = JSON.parse(rawJson) as Partial<ProgressState>;
    if (!parsed || typeof parsed !== 'object') return null;
    if (
      typeof parsed.completedLessons !== 'object' &&
      typeof parsed.srsCards !== 'object'
    ) {
      return null;
    }
    const def = defaultProgressState();
    return {
      version: 1,
      completedLessons:
        parsed.completedLessons && typeof parsed.completedLessons === 'object'
          ? parsed.completedLessons
          : {},
      lessonLastStep:
        parsed.lessonLastStep && typeof parsed.lessonLastStep === 'object'
          ? parsed.lessonLastStep
          : {},
      srsCards:
        parsed.srsCards && typeof parsed.srsCards === 'object' ? parsed.srsCards : {},
      studyDays: Array.isArray(parsed.studyDays) ? parsed.studyDays : [],
      prefs: {
        showRomaji:
          typeof parsed.prefs?.showRomaji === 'boolean'
            ? parsed.prefs.showRomaji
            : def.prefs.showRomaji,
        soundEnabled:
          typeof parsed.prefs?.soundEnabled === 'boolean'
            ? parsed.prefs.soundEnabled
            : def.prefs.soundEnabled,
        theme: parsed.prefs?.theme === 'dark' ? 'dark' : 'light',
      },
    };
  } catch {
    return null;
  }
}
