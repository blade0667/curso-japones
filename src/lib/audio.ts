let japaneseVoice: SpeechSynthesisVoice | null = null;
let preferFallbackAudio = false;
let activeAudioEl: HTMLAudioElement | null = null;
let activeUtterance: SpeechSynthesisUtterance | null = null;
let speakSeqId = 0;

function pickJapaneseVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  const jpVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('ja'));
  if (!jpVoices.length) return null;

  return (
    jpVoices.find((v) => /google|natural|nanami|keita|kyoko|otoya|haruka/i.test(v.name)) ||
    jpVoices[0]
  );
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  japaneseVoice = pickJapaneseVoice();
  window.speechSynthesis.onvoiceschanged = () => {
    japaneseVoice = pickJapaneseVoice();
  };
}

export function cleanTextForSpeech(raw: string): string {
  return raw
    .replace(/\([^)]*\)/g, '')
    .replace(/（[^）]*）/g, '')
    .replace(/\[[^\]]*\]/g, '')
    .replace(/〜|~/g, '')
    .replace(/➔|→|\/|\|/g, '、')
    .replace(/[*_`#]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function splitSpeechChunks(text: string, maxLen = 155): string[] {
  if (text.length <= maxLen) return [text];
  const parts = text.split(/(?<=[。！？!?、])/);
  const chunks: string[] = [];
  let current = '';
  for (const part of parts) {
    if ((current + part).length > maxLen && current) {
      chunks.push(current.trim());
      current = part;
    } else {
      current += part;
    }
  }
  if (current.trim()) chunks.push(current.trim());
  return chunks.length ? chunks : [text.slice(0, maxLen)];
}

export function stopAllSpeech(): void {
  speakSeqId++;
  if (activeAudioEl) {
    try {
      activeAudioEl.pause();
      activeAudioEl.src = '';
    } catch {
      // ignore
    }
    activeAudioEl = null;
  }
  activeUtterance = null;
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
        window.speechSynthesis.cancel();
      }
    } catch {
      // ignore
    }
  }
}

function playFallbackChunk(chunk: string, rate: number, seqId: number): Promise<boolean> {
  return new Promise((resolve) => {
    if (seqId !== speakSeqId || typeof window === 'undefined') {
      resolve(false);
      return;
    }
    const url = `https://translate.google.com/translate_tts?ie=UTF-8&tl=ja&client=tw-ob&q=${encodeURIComponent(
      chunk
    )}`;
    const audio = new Audio(url);
    audio.playbackRate = Math.max(0.5, Math.min(1.5, rate));
    audio.volume = 1;
    activeAudioEl = audio;

    const cleanup = (ok: boolean) => {
      if (activeAudioEl === audio) activeAudioEl = null;
      resolve(ok);
    };

    audio.onended = () => cleanup(true);
    audio.onerror = () => cleanup(false);

    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => cleanup(false));
    }
  });
}

function speakNativeChunk(
  chunk: string,
  rate: number,
  voice: SpeechSynthesisVoice,
  seqId: number
): Promise<boolean> {
  return new Promise((resolve) => {
    if (seqId !== speakSeqId || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      resolve(false);
      return;
    }
    const synth = window.speechSynthesis;
    const needCancel = synth.speaking || synth.pending;
    if (needCancel) {
      try {
        synth.cancel();
      } catch {
        // ignore
      }
    }

    const run = () => {
      if (seqId !== speakSeqId) {
        resolve(false);
        return;
      }
      try {
        synth.resume();
      } catch {
        // ignore
      }

      const utter = new SpeechSynthesisUtterance(chunk);
      utter.lang = 'ja-JP';
      utter.voice = voice;
      utter.rate = Math.max(0.5, Math.min(1.5, rate));
      utter.pitch = 1;
      activeUtterance = utter;

      let started = false;
      let settled = false;

      const finish = (ok: boolean) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(watchdog);
        if (activeUtterance === utter) activeUtterance = null;
        resolve(ok);
      };

      const watchdog = window.setTimeout(() => {
        if (!started && !settled) {
          try {
            synth.cancel();
          } catch {
            // ignore
          }
          finish(false);
        }
      }, 650);

      utter.onstart = () => {
        started = true;
      };
      utter.onend = () => finish(true);
      utter.onerror = () => finish(false);

      try {
        synth.speak(utter);
      } catch {
        finish(false);
      }
    };

    if (needCancel) {
      window.setTimeout(run, 40);
    } else {
      run();
    }
  });
}

export async function speakJapanese(rawText: string, rate = 1.0): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  const text = cleanTextForSpeech(rawText);
  if (!text) return false;

  stopAllSpeech();
  const seqId = speakSeqId;
  const chunks = splitSpeechChunks(text);

  if (!japaneseVoice) {
    japaneseVoice = pickJapaneseVoice();
  }

  for (const chunk of chunks) {
    if (seqId !== speakSeqId) return false;

    if (!preferFallbackAudio && japaneseVoice) {
      const ok = await speakNativeChunk(chunk, rate, japaneseVoice, seqId);
      if (ok) continue;
      if (seqId !== speakSeqId) return false;
      preferFallbackAudio = true;
    }

    const fallbackOk = await playFallbackChunk(chunk, rate, seqId);
    if (!fallbackOk) return false;
  }

  return true;
}

function playLocalUrlChunk(url: string, rate: number, seqId: number): Promise<boolean> {
  return new Promise((resolve) => {
    if (seqId !== speakSeqId || typeof window === 'undefined') {
      resolve(false);
      return;
    }
    const audio = new Audio(url);
    audio.playbackRate = Math.max(0.5, Math.min(1.5, rate));
    audio.volume = 1;
    activeAudioEl = audio;

    const cleanup = (ok: boolean) => {
      if (activeAudioEl === audio) activeAudioEl = null;
      resolve(ok);
    };

    audio.onended = () => cleanup(true);
    audio.onerror = () => cleanup(false);

    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => cleanup(false));
    }
  });
}

export async function playAudioUrl(
  url: string,
  rate = 1.0,
  fallbackText?: string
): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  stopAllSpeech();
  const seqId = speakSeqId;
  const ok = await playLocalUrlChunk(url, rate, seqId);
  if (ok || seqId !== speakSeqId) return ok;
  if (fallbackText) {
    return speakJapanese(fallbackText, rate);
  }
  return false;
}

export async function speakDialogueSequence(
  items: Array<string | { text: string; audioUrl?: string }>,
  rate = 1.0,
  onLineChange?: (index: number) => void,
  pauseMs = 450
): Promise<void> {
  stopAllSpeech();
  const mySeq = ++speakSeqId;

  for (let i = 0; i < items.length; i++) {
    if (mySeq !== speakSeqId) return;
    onLineChange?.(i);

    const entry = typeof items[i] === 'string' ? { text: items[i] as string } : (items[i] as { text: string; audioUrl?: string });
    let playedLocal = false;

    if (entry.audioUrl) {
      playedLocal = await playLocalUrlChunk(entry.audioUrl, rate, mySeq);
      if (mySeq !== speakSeqId) return;
    }

    if (!playedLocal) {
      const text = cleanTextForSpeech(entry.text);
      if (text) {
        if (!japaneseVoice) japaneseVoice = pickJapaneseVoice();
        const chunks = splitSpeechChunks(text);
        for (const chunk of chunks) {
          if (mySeq !== speakSeqId) return;
          if (!preferFallbackAudio && japaneseVoice) {
            const ok = await speakNativeChunk(chunk, rate, japaneseVoice, mySeq);
            if (!ok && mySeq === speakSeqId) {
              preferFallbackAudio = true;
              await playFallbackChunk(chunk, rate, mySeq);
            }
          } else {
            await playFallbackChunk(chunk, rate, mySeq);
          }
        }
      }
    }

    if (i < items.length - 1 && mySeq === speakSeqId) {
      await new Promise((r) => window.setTimeout(r, pauseMs));
    }
  }

  if (mySeq === speakSeqId) {
    onLineChange?.(-1);
  }
}

const sfxCache: Partial<Record<'step' | 'correct' | 'wrong', HTMLAudioElement>> = {};

export function playSfx(type: 'step' | 'correct' | 'wrong', enabled = true): void {
  if (!enabled || typeof window === 'undefined') return;
  try {
    let audio = sfxCache[type];
    if (!audio) {
      audio = new Audio(`./audio/${type}.wav`);
      audio.volume = type === 'step' ? 0.28 : 0.35;
      sfxCache[type] = audio;
    }
    audio.currentTime = 0;
    const promise = audio.play();
    if (promise && typeof promise.catch === 'function') {
      promise.catch(() => {
        // Ignore autoplay restrictions gracefully
      });
    }
  } catch {
    // Ignore audio errors gracefully
  }
}
