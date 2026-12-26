import { useEffect, useMemo } from 'react';
import { Trophy, Sparkles, Flame, Target, ArrowRight, X } from 'lucide-react';
import type { CEFRLevel } from '../engine/types';

interface DailyGoalCelebrationModalProps {
  open: boolean;
  todayWordsPracticed: number;
  dailyGoalWords: number;
  streakDays: number;
  level: CEFRLevel;
  onContinue: () => void;
  onViewProgress: () => void;
}

interface ConfettiPiece {
  id: number;
  color: string;
  sizeW: number;
  sizeH: number;
  rounded: boolean;
  txMid: string;
  tyMid: string;
  txEnd: string;
  tyEnd: string;
  rotMid: string;
  rotEnd: string;
  dur: string;
  delay: string;
}

const CONFETTI_COLORS = [
  '#f2c14e', // warm amber gold
  '#88d4ad', // bright mint
  '#6ec498', // botanical sage
  '#fde8a6', // pale champagne gold
  '#f6f9f7', // ivory
  '#e8b07b', // soft apricot
];

function buildConfettiPieces(count = 54): ConfettiPiece[] {
  const pieces: ConfettiPiece[] = [];
  for (let i = 0; i < count; i += 1) {
    // Full 360-degree celebratory fountain wide enough to sparkle clearly around the modal
    const angleDeg = (i * 137.5) % 360;
    const rad = (angleDeg * Math.PI) / 180;
    const midRadius = 210 + ((i * 47) % 260);
    const endDrift = (i % 2 === 0 ? 1 : -1) * (50 + ((i * 31) % 180));
    const tyEnd = Math.round(Math.sin(rad) * midRadius + 240 + ((i * 23) % 160));
    const isCircle = i % 4 === 0;
    const isStrip = i % 3 === 0;

    pieces.push({
      id: i,
      color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
      sizeW: isCircle ? 10 : isStrip ? 7 : 11,
      sizeH: isCircle ? 10 : isStrip ? 18 : 11,
      rounded: isCircle,
      txMid: `${Math.round(Math.cos(rad) * midRadius)}px`,
      tyMid: `${Math.round(Math.sin(rad) * midRadius - 60)}px`,
      txEnd: `${Math.round(Math.cos(rad) * midRadius + endDrift)}px`,
      tyEnd: `${tyEnd}px`,
      rotMid: `${140 + ((i * 53) % 240)}deg`,
      rotEnd: `${460 + ((i * 89) % 360)}deg`,
      dur: `${(2.6 + (i % 7) * 0.25).toFixed(2)}s`,
      delay: `${((i % 9) * 0.12).toFixed(2)}s`,
    });
  }
  return pieces;
}

export function DailyGoalCelebrationModal({
  open,
  todayWordsPracticed,
  dailyGoalWords,
  streakDays,
  level,
  onContinue,
  onViewProgress,
}: DailyGoalCelebrationModalProps) {
  const confetti = useMemo(() => buildConfettiPieces(54), []);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onContinue();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onContinue]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-md overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="daily-celebration-title"
    >
      {/* Celebratory confetti burst layer floating vividly around the modal */}
      <div
        className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center overflow-hidden"
        aria-hidden="true"
      >
        {confetti.map((p) => (
          <span
            key={p.id}
            className={`absolute animate-celebration-confetti ${p.rounded ? 'rounded-full' : 'rounded-[2px]'}`}
            style={
              {
                width: `${p.sizeW}px`,
                height: `${p.sizeH}px`,
                backgroundColor: p.color,
                boxShadow: `0 0 12px ${p.color}88`,
                '--tx-mid': p.txMid,
                '--ty-mid': p.tyMid,
                '--tx-end': p.txEnd,
                '--ty-end': p.tyEnd,
                '--rot-mid': p.rotMid,
                '--rot-end': p.rotEnd,
                '--dur': p.dur,
                '--delay': p.delay,
              } as React.CSSProperties
            }
          />
        ))}
      </div>

      {/* Modal card */}
      <div className="relative z-20 surface-stage celebration-border-glow animate-celebration-pop rounded-3xl p-7 sm:p-10 max-w-lg w-full text-center overflow-hidden">
        {/* Soft radiant glow backdrop inside card */}
        <div
          className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-80 h-80 rounded-full bg-[radial-gradient(circle,rgba(242,193,78,0.22)_0%,rgba(110,196,152,0.12)_42%,transparent_72%)]"
          aria-hidden="true"
        />

        <button
          type="button"
          onClick={onContinue}
          aria-label="Fechar comemoração"
          className="absolute top-4 right-4 w-9 h-9 rounded-full bg-white/8 hover:bg-white/15 border border-white/12 flex items-center justify-center text-[var(--ink-secondary)] hover:text-white transition-colors"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>

        {/* Animated Trophy Emblem with Halo Ring & Sparkles */}
        <div className="relative mx-auto w-24 h-24 flex items-center justify-center mb-6">
          <span
            className="absolute inset-0 rounded-full border-2 border-[#f2c14e]/60 animate-celebration-halo"
            aria-hidden="true"
          />
          <span
            className="absolute inset-0 rounded-full border border-[#88d4ad]/55 animate-celebration-halo"
            style={{ animationDelay: '0.8s' }}
            aria-hidden="true"
          />

          <div className="relative w-20 h-20 rounded-full bg-gradient-to-br from-[#f2c14e] via-[#e5b340] to-[#6ec498] p-[2px] shadow-[0_0_32px_rgba(242,193,78,0.45)]">
            <div className="w-full h-full rounded-full bg-[#101c16] flex items-center justify-center">
              <Trophy className="w-9 h-9 text-[#f2c14e]" aria-hidden="true" />
            </div>
          </div>

          <Sparkles
            className="w-5 h-5 text-[#fde8a6] absolute -top-1 -right-2 animate-celebration-sparkle"
            style={{ '--delay': '0s' } as React.CSSProperties}
            aria-hidden="true"
          />
          <Sparkles
            className="w-4 h-4 text-[#88d4ad] absolute bottom-1 -left-3 animate-celebration-sparkle"
            style={{ '--delay': '0.6s' } as React.CSSProperties}
            aria-hidden="true"
          />
          <Sparkles
            className="w-3.5 h-3.5 text-[#f2c14e] top-2 -left-2 absolute animate-celebration-sparkle"
            style={{ '--delay': '1.1s' } as React.CSSProperties}
            aria-hidden="true"
          />
        </div>

        <p className="relative text-xs sm:text-sm font-semibold uppercase tracking-widest text-[#f7d87c] mb-2">
          Parabéns!
        </p>
        <h2
          id="daily-celebration-title"
          className="relative font-display text-3xl sm:text-4xl font-semibold text-[var(--ink-primary)] leading-tight mb-3 hero-text-shadow"
        >
          Meta do dia concluída!
        </h2>
        <p className="relative text-sm sm:text-base text-[var(--ink-secondary)] leading-relaxed mb-7 max-w-sm mx-auto">
          Você completou todas as{' '}
          <strong className="text-[#88d4ad]">{dailyGoalWords} palavras</strong> planejadas para
          hoje. Constância assim transforma memória em fluência real!
        </p>

        {/* Compact milestone summary */}
        <div className="relative grid grid-cols-3 gap-2.5 mb-7 tabular-nums">
          <div className="surface-well rounded-2xl p-3.5 border border-[#6ec498]/25">
            <Target className="w-4 h-4 text-[#88d4ad] mx-auto mb-1" aria-hidden="true" />
            <p className="text-lg font-semibold text-[var(--ink-primary)]">
              {todayWordsPracticed}/{dailyGoalWords}
            </p>
            <p className="text-[11px] text-[var(--ink-muted)]">Hoje</p>
          </div>
          <div className="surface-well rounded-2xl p-3.5 border border-[#f2c14e]/25">
            <Flame className="w-4 h-4 text-[#f2c14e] mx-auto mb-1" aria-hidden="true" />
            <p className="text-lg font-semibold text-[var(--ink-primary)]">
              {streakDays} {streakDays === 1 ? 'dia' : 'dias'}
            </p>
            <p className="text-[11px] text-[var(--ink-muted)]">Sequência</p>
          </div>
          <div className="surface-well rounded-2xl p-3.5 border border-white/15">
            <Sparkles className="w-4 h-4 text-[#fde8a6] mx-auto mb-1" aria-hidden="true" />
            <p className="text-lg font-semibold text-[var(--ink-primary)]">{level}</p>
            <p className="text-[11px] text-[var(--ink-muted)]">Nível</p>
          </div>
        </div>

        {/* Actions */}
        <div className="relative flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            type="button"
            onClick={onContinue}
            className="glass-btn-primary w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold whitespace-nowrap"
          >
            <span>Continuar praticando</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onViewProgress}
            className="glass-btn w-full sm:w-auto px-5 py-3 rounded-xl text-sm font-medium whitespace-nowrap"
          >
            Ver meu progresso
          </button>
        </div>
      </div>
    </div>
  );
}
