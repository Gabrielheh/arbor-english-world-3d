import { Moon, Sun, Sunrise, Sunset, Volume2, VolumeX } from 'lucide-react';
import type { NatureCycleState } from '../engine/natureCycle';

interface AmbientAudioControlProps {
  cycle: NatureCycleState;
  volume: number;
  muted: boolean;
  onVolumeChange: (volume: number) => void;
  onToggleMute: () => void;
}

export function AmbientAudioControl({
  cycle,
  volume,
  muted,
  onVolumeChange,
  onToggleMute,
}: AmbientAudioControlProps) {
  const PeriodIcon =
    cycle.period === 'morning'
      ? Sunrise
      : cycle.period === 'afternoon'
        ? Sun
        : cycle.period === 'dusk'
          ? Sunset
          : Moon;

  return (
    <div
      className="surface-elevated fixed right-4 bottom-4 z-30 flex items-center gap-3 rounded-full px-3.5 py-2 text-xs"
      aria-label="Áudio ambiente e ciclo natural automático"
    >
      {/* Read-only automatic 30-min cycle status (NO manual day/night toggle) */}
      <div className="flex items-center gap-1.5 border-r border-white/15 pr-3">
        <PeriodIcon className="h-3.5 w-3.5 text-[#88d4ad]" />
        <span className="font-medium text-[var(--ink-primary)]">{cycle.periodLabelPt}</span>
        <span className="hidden font-mono text-[11px] tabular-nums text-[var(--ink-muted)] sm:inline">
          {cycle.formattedTime} / 30:00
        </span>
      </div>

      {/* Independent ambient sound toggle */}
      <button
        type="button"
        onClick={onToggleMute}
        aria-label={muted ? 'Ativar som ambiente da natureza' : 'Silenciar som ambiente da natureza'}
        title={muted ? 'Ativar som ambiente' : 'Silenciar som ambiente'}
        className="flex h-6 w-6 items-center justify-center rounded-full text-[var(--ink-primary)] transition hover:bg-white/15"
      >
        {muted || volume === 0 ? (
          <VolumeX className="h-3.5 w-3.5 text-[var(--ink-muted)]" />
        ) : (
          <Volume2 className="h-3.5 w-3.5 text-[#88d4ad]" />
        )}
      </button>

      {/* Independent volume slider */}
      <input
        type="range"
        min={0}
        max={1}
        step={0.02}
        value={muted ? 0 : volume}
        onChange={(e) => onVolumeChange(parseFloat(e.target.value))}
        aria-label="Volume do som ambiente"
        className="glass-slider hidden w-20 sm:block"
      />
    </div>
  );
}
