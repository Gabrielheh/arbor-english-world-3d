import { Volume2, RotateCcw } from 'lucide-react';
import type { SpeechSpeed } from '../engine/types';

interface AudioControlsProps {
  onPlay: (overrideSpeed?: SpeechSpeed) => void;
  onStop?: () => void;
  isSpeaking?: boolean;
  speed: SpeechSpeed;
  onSpeedChange: (speed: SpeechSpeed) => void;
  label?: string;
  compact?: boolean;
}

export function AudioControls({
  onPlay,
  onStop,
  isSpeaking = false,
  speed,
  onSpeedChange,
  label = 'Ouvir pronúncia',
  compact = false,
}: AudioControlsProps) {
  return (
    <div className={`flex flex-wrap items-center gap-2 ${compact ? '' : 'justify-center'}`}>
      <button
        type="button"
        onClick={() => {
          if (isSpeaking && onStop) onStop();
          else onPlay(speed);
        }}
        className="glass-btn-primary inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold whitespace-nowrap shrink-0"
      >
        <Volume2 className={`w-4 h-4 ${isSpeaking ? 'animate-pulse' : ''}`} aria-hidden="true" />
        <span>{isSpeaking ? (onStop ? 'Parar áudio' : 'Reproduzindo...') : label}</span>
      </button>

      <button
        type="button"
        onClick={() => onPlay('slow')}
        title="Ouvir em velocidade reduzida"
        className="glass-btn inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0"
      >
        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Lento (0.65×)</span>
      </button>

      <div
        className="surface-well inline-flex items-center rounded-lg p-0.5"
        role="group"
        aria-label="Velocidade padrão da pronúncia"
      >
        <button
          type="button"
          onClick={() => onSpeedChange('normal')}
          aria-pressed={speed === 'normal'}
          className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
            speed === 'normal'
              ? 'bg-white/18 text-[var(--ink-primary)] shadow-sm'
              : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
          }`}
        >
          Normal
        </button>
        <button
          type="button"
          onClick={() => onSpeedChange('slow')}
          aria-pressed={speed === 'slow'}
          className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
            speed === 'slow'
              ? 'bg-white/18 text-[var(--ink-primary)] shadow-sm'
              : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
          }`}
        >
          Devagar
        </button>
      </div>

      <span className="text-xs font-medium text-[var(--ink-muted)] px-1 whitespace-nowrap">
        Inglês americano
      </span>
    </div>
  );
}
