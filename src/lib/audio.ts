let japaneseVoice: SpeechSynthesisVoice | null = null;
let voicesLoaded = false;

function pickJapaneseVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  const jpVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('ja'));
  if (!jpVoices.length) return null;

  // Prefer natural/Google/Microsoft Japanese voices if present
  const preferred =
    jpVoices.find((v) => /google|natural|nanami|keita|kyoko|otoya|haruka/i.test(v.name)) ||
    jpVoices[0];
  return preferred;
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  japaneseVoice = pickJapaneseVoice();
  voicesLoaded = true;
  window.speechSynthesis.onvoiceschanged = () => {
    japaneseVoice = pickJapaneseVoice();
    voicesLoaded = true;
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

export function speakJapanese(rawText: string, rate = 1.0): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false;
  const text = cleanTextForSpeech(rawText);
  if (!text) return false;

  try {
    if (!voicesLoaded || !japaneseVoice) {
      japaneseVoice = pickJapaneseVoice();
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'ja-JP';
    utter.rate = rate;
    utter.pitch = 1;
    if (japaneseVoice) {
      utter.voice = japaneseVoice;
    }
    window.speechSynthesis.speak(utter);
    return true;
  } catch {
    return false;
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
