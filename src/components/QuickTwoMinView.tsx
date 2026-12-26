import { useState, useEffect, useMemo } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  XCircle,
  Volume2,
  Timer,
  Zap,
} from 'lucide-react';
import { playUiCue, speakEnglish, stopAllSpeech } from '../engine/audio';
import { getAllVocab } from '../engine/curriculum';
import type { CustomModule, KeyStat, SpeechSpeed, VocabItem } from '../engine/types';

interface QuickTwoMinViewProps {
  words: VocabItem[];
  customModules: CustomModule[];
  speed: SpeechSpeed;
  useNeuralVoice: boolean;
  soundEffects: boolean;
  onWordEvaluated: (wordId: string, quality: 1 | 2 | 3 | 4 | 5) => void;
  onSessionComplete: (summary: {
    accuracy: number;
    wpm: number;
    wordsMastered: number;
    durationSeconds: number;
    correct: number;
    errors: number;
    keyStatsDelta: Record<string, KeyStat>;
  }) => void;
  onExit: () => void;
}

const TOTAL_SECONDS = 120;

export function QuickTwoMinView({
  words,
  customModules,
  speed,
  useNeuralVoice,
  soundEffects,
  onWordEvaluated,
  onSessionComplete,
  onExit,
}: QuickTwoMinViewProps) {
  const [secondsLeft, setSecondsLeft] = useState(TOTAL_SECONDS);
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [hits, setHits] = useState(0);
  const [misses, setMisses] = useState(0);
  const [streak, setStreak] = useState(0);
  const [finished, setFinished] = useState(false);
  const [sessionReported, setSessionReported] = useState(false);

  const pool = useMemo(() => getAllVocab(customModules), [customModules]);
  const current = words[index];

  const options = useMemo(() => {
    if (!current) return [];
    const distractors = pool
      .filter((w) => w.id !== current.id && w.portuguese !== current.portuguese)
      .sort((a, b) => {
        const scoreA = a.level === current.level ? 0 : 1;
        const scoreB = b.level === current.level ? 0 : 1;
        if (scoreA !== scoreB) return scoreA - scoreB;
        return a.english.length - b.english.length;
      });
    // Deterministic spread based on index so choices vary cleanly without jitter
    const pickedDistractors: VocabItem[] = [];
    const step = Math.max(1, Math.floor(distractors.length / 4));
    for (let i = 0; i < distractors.length && pickedDistractors.length < 3; i += 1) {
      const candidate = distractors[(i * step + index * 3) % distractors.length];
      if (!pickedDistractors.some((d) => d.portuguese === candidate.portuguese)) {
        pickedDistractors.push(candidate);
      }
    }
    const all = [current, ...pickedDistractors];
    // Deterministic shuffle
    return all.sort((a, b) => {
      const ha = (a.id.charCodeAt(a.id.length - 1) + index * 7) % 13;
      const hb = (b.id.charCodeAt(b.id.length - 1) + index * 7) % 13;
      return ha - hb;
    });
  }, [current, pool, index]);

  useEffect(() => {
    if (finished || words.length === 0) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setFinished(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [finished, words.length]);

  useEffect(() => {
    if (current && !finished) {
      speakEnglish(current.english, { accent: 'en-US', speed, useNeural: useNeuralVoice });
    }
    return () => {
      stopAllSpeech();
    };
  }, [current, finished, speed, useNeuralVoice]);

  useEffect(() => {
    if (finished && !sessionReported) {
      setSessionReported(true);
      const total = hits + misses;
      const accuracy = total > 0 ? Math.round((hits / total) * 100) : 0;
      const durationSeconds = Math.max(5, TOTAL_SECONDS - secondsLeft);
      playUiCue('complete', soundEffects);
      onSessionComplete({
        accuracy,
        wpm: 0,
        wordsMastered: hits,
        durationSeconds,
        correct: hits,
        errors: misses,
        keyStatsDelta: {},
      });
    }
  }, [finished, sessionReported, hits, misses, secondsLeft, soundEffects, onSessionComplete]);

  const handlePick = (opt: VocabItem) => {
    if (picked || finished || !current) return;
    setPicked(opt.id);
    const isCorrect = opt.id === current.id;
    if (isCorrect) {
      setHits((h) => h + 1);
      setStreak((s) => s + 1);
      onWordEvaluated(current.id, 4);
      playUiCue('success', soundEffects);
    } else {
      setMisses((m) => m + 1);
      setStreak(0);
      onWordEvaluated(current.id, 2);
      playUiCue('error', soundEffects);
    }
    window.setTimeout(() => {
      if (index >= words.length - 1) {
        setFinished(true);
      } else {
        setIndex((i) => i + 1);
        setPicked(null);
      }
    }, isCorrect ? 520 : 1050);
  };

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');
  const timerPct = Math.round((secondsLeft / TOTAL_SECONDS) * 100);
  const accuracy = hits + misses > 0 ? Math.round((hits / (hits + misses)) * 100) : 100;

  if (finished || !current) {
    return (
      <div className="max-w-lg mx-auto px-4 py-10 animate-stage-enter">
        <div className="surface-stage rounded-3xl p-7 text-center space-y-5">
          <Zap className="w-11 h-11 text-[#fde8a6] mx-auto animate-badge-pop" />
          <div>
            <p className="text-xs font-semibold text-[#88d4ad] uppercase tracking-wider mb-1">
              Revisão rápida concluída
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-white">
              {hits} {hits === 1 ? 'acerto' : 'acertos'} em {TOTAL_SECONDS - secondsLeft}s
            </h1>
          </div>
          <div className="grid grid-cols-3 gap-2.5 tabular-nums">
            <div className="surface-well rounded-2xl p-3.5">
              <p className="text-xl font-bold text-[#88d4ad]">{hits}</p>
              <p className="text-[11px] text-[var(--ink-muted)]">Acertos</p>
            </div>
            <div className="surface-well rounded-2xl p-3.5">
              <p className="text-xl font-bold text-[#ffb3ab]">{misses}</p>
              <p className="text-[11px] text-[var(--ink-muted)]">Erros</p>
            </div>
            <div className="surface-well rounded-2xl p-3.5">
              <p className="text-xl font-bold text-[#fde8a6]">{accuracy}%</p>
              <p className="text-[11px] text-[var(--ink-muted)]">Precisão</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onExit}
            className="glass-btn-primary w-full py-3 rounded-xl text-sm font-semibold"
          >
            Concluir e voltar
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-lg mx-auto px-4 py-6 sm:py-10 space-y-4 animate-stage-enter">
      {/* Compact mobile header */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => {
            playUiCue('nav', soundEffects);
            onExit();
          }}
          className="glass-btn inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Sair</span>
        </button>

        <div className="flex items-center gap-2 text-xs tabular-nums">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border font-mono font-bold ${
              secondsLeft <= 20
                ? 'bg-[#f08074]/22 border-[#f08074]/55 text-[#ffd2cc]'
                : 'bg-[#f2c14e]/18 border-[#f2c14e]/45 text-[#fde8a6]'
            }`}
          >
            <Timer className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {mm}:{ss}
            </span>
          </span>
          <span className="px-2.5 py-1.5 rounded-xl bg-white/8 border border-white/15 text-[var(--ink-secondary)]">
            {index + 1}/{words.length}
          </span>
        </div>
      </div>

      {/* Countdown bar */}
      <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
        <div
          className={`h-full transition-all duration-1000 linear ${
            secondsLeft <= 20 ? 'bg-[#f08074]' : 'bg-[#f2c14e]'
          }`}
          style={{ width: `${timerPct}%` }}
        />
      </div>

      {/* Card */}
      <div className="surface-stage rounded-3xl p-6 space-y-5 text-center">
        <div className="flex items-center justify-between text-xs text-[var(--ink-muted)]">
          <span>Modo rápido · 2 min</span>
          {streak >= 2 && (
            <span className="text-[#fde8a6] font-semibold animate-badge-pop">
              Sequência: {streak}🔥
            </span>
          )}
        </div>

        <div className="space-y-2 py-2">
          <p className="text-xs font-mono text-[var(--ink-muted)]">{current.ipa}</p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-white">
            {current.english}
          </h1>
          <button
            type="button"
            onClick={() => speakEnglish(current.english, { accent: 'en-US', speed, useNeural: useNeuralVoice })}
            className="glass-btn-sky inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold mt-1"
          >
            <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Ouvir pronúncia</span>
          </button>
        </div>

        {/* Thumb-friendly choice buttons */}
        <div className="grid grid-cols-1 gap-2.5">
          {options.map((opt) => {
            const isPicked = picked === opt.id;
            const isRight = opt.id === current.id;
            let cls =
              'bg-white/8 border-white/18 text-white hover:bg-white/14 hover:border-[#88d4ad]/55 active:scale-[0.98]';
            if (picked) {
              if (isRight) {
                cls = 'bg-[#6ec498]/26 border-[#88d4ad] text-[#ecfff4]';
              } else if (isPicked) {
                cls = 'bg-[#f08074]/24 border-[#f08074] text-[#ffd8d3] animate-soft-shake';
              } else {
                cls = 'bg-white/4 border-white/8 text-[var(--ink-muted)] opacity-55';
              }
            }
            return (
              <button
                key={opt.id}
                type="button"
                disabled={Boolean(picked)}
                onClick={() => handlePick(opt)}
                className={`w-full py-3.5 px-4 rounded-2xl border text-sm sm:text-base font-semibold flex items-center justify-between transition-all ${cls}`}
              >
                <span className="text-left">{opt.portuguese}</span>
                {picked && isRight && <CheckCircle2 className="w-5 h-5 text-[#88d4ad] shrink-0" />}
                {picked && isPicked && !isRight && <XCircle className="w-5 h-5 text-[#f08074] shrink-0" />}
              </button>
            );
          })}
        </div>

        <p className="text-[11px] text-[var(--ink-muted)]">
          Toque na tradução correta para reforçar sua memória e atualizar seu SM-2.
        </p>
      </div>
    </div>
  );
}
