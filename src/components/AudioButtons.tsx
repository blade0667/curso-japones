import { Volume2, Turtle } from 'lucide-react';
import { speakJapanese } from '../lib/audio';

interface AudioButtonsProps {
  text: string;
  compact?: boolean;
  showSlow?: boolean;
}

export function AudioButtons({ text, compact = false, showSlow = true }: AudioButtonsProps) {
  return (
    <span className="table-actions">
      <button
        type="button"
        className="audio-btn"
        onClick={(e) => {
          e.stopPropagation();
          speakJapanese(text, 1.0);
        }}
        title={`Ouvir pronúncia: ${text}`}
        aria-label={`Ouvir pronúncia de ${text}`}
      >
        <Volume2 size={14} strokeWidth={1.8} />
        {!compact && <span>Ouvir</span>}
      </button>
      {showSlow && (
        <button
          type="button"
          className="audio-btn slow"
          onClick={(e) => {
            e.stopPropagation();
            speakJapanese(text, 0.7);
          }}
          title="Ouvir devagar (0.7x)"
          aria-label={`Ouvir devagar ${text}`}
        >
          <Turtle size={14} strokeWidth={1.8} />
        </button>
      )}
    </span>
  );
}
