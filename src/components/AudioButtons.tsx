import { useState } from 'react';
import { Volume2, Turtle } from 'lucide-react';
import { playAudioUrl, speakJapanese } from '../lib/audio';

interface AudioButtonsProps {
  text: string;
  audioUrl?: string;
  compact?: boolean;
  showSlow?: boolean;
}

export function AudioButtons({
  text,
  audioUrl,
  compact = false,
  showSlow = true,
}: AudioButtonsProps) {
  const [playingMode, setPlayingMode] = useState<'normal' | 'slow' | null>(null);

  const handlePlay = async (e: React.MouseEvent, mode: 'normal' | 'slow') => {
    e.stopPropagation();
    setPlayingMode(mode);
    const rate = mode === 'slow' ? 0.72 : 1.0;
    try {
      if (audioUrl) {
        await playAudioUrl(audioUrl, rate, text);
      } else {
        await speakJapanese(text, rate);
      }
    } finally {
      setPlayingMode((curr) => (curr === mode ? null : curr));
    }
  };

  return (
    <span className="table-actions">
      <button
        type="button"
        className={`audio-btn ${playingMode === 'normal' ? 'playing' : ''}`}
        onClick={(e) => handlePlay(e, 'normal')}
        title={`Ouvir pronúncia: ${text}`}
        aria-label={`Ouvir pronúncia de ${text}`}
      >
        <Volume2 size={14} strokeWidth={1.8} />
        {!compact && <span>{playingMode === 'normal' ? 'Falando...' : 'Ouvir'}</span>}
      </button>
      {showSlow && (
        <button
          type="button"
          className={`audio-btn slow ${playingMode === 'slow' ? 'playing' : ''}`}
          onClick={(e) => handlePlay(e, 'slow')}
          title="Ouvir devagar (0.7x)"
          aria-label={`Ouvir devagar ${text}`}
        >
          <Turtle size={14} strokeWidth={1.8} />
        </button>
      )}
    </span>
  );
}
