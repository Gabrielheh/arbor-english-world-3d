import { useState, useRef, useEffect } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Gauge,
  Volume2,
  Eye,
  EyeOff,
  RotateCcw,
} from 'lucide-react';
import { playUiCue, speakEnglish, stopAllSpeech } from '../engine/audio';
import { computeAccuracyPercent, computeTypingWpm } from '../engine/typing';
import type { KeyStat, SpeechSpeed, VocabItem } from '../engine/types';

interface SentenceDrillViewProps {
  words: VocabItem[];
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

export function SentenceDrillView({
  words,
  speed,
  useNeuralVoice,
  soundEffects,
  onWordEvaluated,
  onSessionComplete,
  onExit,
}: SentenceDrillViewProps) {
  const [index, setIndex] = useState(0);
  const [typed, setTyped] = useState('');
  const [errorFlash, setErrorFlash] = useState(false);
  const [showTranslation, setShowTranslation] = useState(true);
  const [sentenceDone, setSentenceDone] = useState(false);
  const [finished, setFinished] = useState(false);

  const [correctChars, setCorrectChars] = useState(0);
  const [errorChars, setErrorChars] = useState(0);
  const [sentenceErrors, setSentenceErrors] = useState(0);
  const [completedCount, setCompletedCount] = useState(0);
  const [startMs] = useState(() => Date.now());
  const keyDeltaRef = useRef<Record<string, KeyStat>>({});
  const inputRef = useRef<HTMLInputElement | null>(null);

  const current = words[index];
  const target = current?.exampleEn ?? '';

  useEffect(() => {
    inputRef.current?.focus();
    if (current?.exampleEn) {
      speakEnglish(current.exampleEn, {
        accent: 'en-US',
        speed,
        useNeural: useNeuralVoice,
      });
    }
    return () => {
      stopAllSpeech();
    };
  }, [index, current?.exampleEn, speed, useNeuralVoice]);

  const recordKey = (ch: string, isError: boolean) => {
    const key = ch.toLowerCase();
    if (!/^[a-z0-9' -]$/.test(key)) return;
    const prev = keyDeltaRef.current[key] ?? { hits: 0, errors: 0 };
    keyDeltaRef.current[key] = {
      hits: prev.hits + (isError ? 0 : 1),
      errors: prev.errors + (isError ? 1 : 0),
    };
  };

  const handleChange = (nextVal: string) => {
    if (sentenceDone || finished || !target) return;

    // Backspace always allowed
    if (nextVal.length < typed.length) {
      setTyped(nextVal);
      setErrorFlash(false);
      return;
    }

    const pos = typed.length;
    const added = nextVal.slice(pos, pos + 1);
    const expected = target[pos];
    if (!added || expected === undefined) return;

    if (added === expected) {
      const updated = target.slice(0, pos + 1);
      setTyped(updated);
      setErrorFlash(false);
      setCorrectChars((c) => c + 1);
      recordKey(expected, false);
      playUiCue('key', soundEffects);

      if (updated.length === target.length) {
        setSentenceDone(true);
        setCompletedCount((n) => n + 1);
        const quality: 1 | 2 | 3 | 4 | 5 =
          sentenceErrors === 0 ? 5 : sentenceErrors <= 2 ? 4 : 3;
        onWordEvaluated(current.id, quality);
        playUiCue('success', soundEffects);
      }
    } else {
      setErrorChars((e) => e + 1);
      setSentenceErrors((e) => e + 1);
      recordKey(expected, true);
      setErrorFlash(true);
      playUiCue('error', soundEffects);
      window.setTimeout(() => setErrorFlash(false), 320);
    }
  };

  const handleNext = () => {
    playUiCue('phase', soundEffects);
    if (index >= words.length - 1) {
      const durationSeconds = Math.max(10, Math.round((Date.now() - startMs) / 1000));
      const accuracy = computeAccuracyPercent(correctChars, errorChars);
      const wpm = computeTypingWpm(correctChars, durationSeconds);
      playUiCue('module_complete', soundEffects);
      onSessionComplete({
        accuracy,
        wpm,
        wordsMastered: completedCount,
        durationSeconds,
        correct: correctChars,
        errors: errorChars,
        keyStatsDelta: keyDeltaRef.current,
      });
      setFinished(true);
      return;
    }
    setIndex((i) => i + 1);
    setTyped('');
    setSentenceErrors(0);
    setSentenceDone(false);
    setErrorFlash(false);
  };

  const elapsedSec = Math.max(1, (Date.now() - startMs) / 1000);
  const liveWpm = computeTypingWpm(correctChars, elapsedSec);
  const liveAccuracy = computeAccuracyPercent(correctChars, errorChars);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || e.shiftKey || e.ctrlKey || e.altKey || e.metaKey) return;
      if (sentenceDone) {
        e.preventDefault();
        handleNext();
      } else if (finished) {
        e.preventDefault();
        onExit();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (words.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12 text-center">
        <div className="surface-stage rounded-3xl p-8 space-y-4">
          <p className="text-[var(--ink-secondary)]">Nenhuma frase disponível agora.</p>
          <button type="button" onClick={onExit} className="glass-btn-primary px-5 py-2.5 rounded-xl text-sm font-semibold">
            Voltar
          </button>
        </div>
      </div>
    );
  }

  if (finished) {
    const durationSeconds = Math.max(10, Math.round((Date.now() - startMs) / 1000));
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 animate-stage-enter">
        <div className="surface-stage rounded-3xl p-8 text-center space-y-6">
          <CheckCircle2 className="w-12 h-12 text-[#88d4ad] mx-auto animate-badge-pop" />
          <div>
            <p className="text-xs font-semibold text-[#88d4ad] uppercase tracking-wider mb-1">
              Desafio concluído
            </p>
            <h1 className="font-display text-3xl font-semibold text-white">
              Frases completas praticadas!
            </h1>
          </div>
          <div className="grid grid-cols-3 gap-3 max-w-md mx-auto">
            <div className="surface-well rounded-2xl p-4 tabular-nums">
              <p className="text-2xl font-bold text-[#fde8a6]">
                {computeTypingWpm(correctChars, durationSeconds)}
              </p>
              <p className="text-xs text-[var(--ink-muted)]">PPM</p>
            </div>
            <div className="surface-well rounded-2xl p-4 tabular-nums">
              <p className="text-2xl font-bold text-[#88d4ad]">{liveAccuracy}%</p>
              <p className="text-xs text-[var(--ink-muted)]">Precisão</p>
            </div>
            <div className="surface-well rounded-2xl p-4 tabular-nums">
              <p className="text-2xl font-bold text-white">{completedCount}</p>
              <p className="text-xs text-[var(--ink-muted)]">Frases</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onExit}
            className="glass-btn-primary px-6 py-3 rounded-xl text-sm font-semibold"
          >
            Voltar para a jornada
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-7 sm:py-10 space-y-5 animate-stage-enter">
      {/* Top metrics bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => {
            playUiCue('nav', soundEffects);
            onExit();
          }}
          className="glass-btn inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Voltar</span>
        </button>

        <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
          <span className="px-3 py-1.5 rounded-xl bg-[#f2c14e]/16 border border-[#f2c14e]/40 text-[#fde8a6] inline-flex items-center gap-1.5 font-semibold">
            <Gauge className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{liveWpm} PPM</span>
          </span>
          <span className="px-3 py-1.5 rounded-xl bg-[#6ec498]/16 border border-[#88d4ad]/40 text-[#9ce0bd] font-semibold">
            Precisão: {liveAccuracy}%
          </span>
          <span className="px-3 py-1.5 rounded-xl bg-white/8 border border-white/15 text-[var(--ink-secondary)]">
            Frase {index + 1} de {words.length}
          </span>
        </div>
      </div>

      {/* Main sentence card */}
      <div
        className={`surface-stage rounded-3xl p-6 sm:p-9 space-y-6 transition-all ${
          errorFlash ? 'animate-soft-shake border-[#f08074]/70' : ''
        }`}
        onClick={() => inputRef.current?.focus()}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-[#78c8e8] mb-0.5">
              Desafio de frase completa · Nível {current.level}
            </p>
            <p className="text-xs text-[var(--ink-muted)]">
              Palavra-chave: <strong className="text-white">{current.english}</strong> ({current.portuguese})
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                speakEnglish(target, { accent: 'en-US', speed, useNeural: useNeuralVoice });
              }}
              className="glass-btn-sky inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold"
            >
              <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Ouvir</span>
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                speakEnglish(target, { accent: 'en-US', speed: 'slow', useNeural: useNeuralVoice });
              }}
              className="glass-btn inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Lento</span>
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                playUiCue(showTranslation ? 'toggle_off' : 'toggle_on', soundEffects);
                setShowTranslation((v) => !v);
              }}
              className="glass-btn inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium"
            >
              {showTranslation ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{showTranslation ? 'Ocultar PT' : 'Ver PT'}</span>
            </button>
          </div>
        </div>

        {/* Visual inline typing display */}
        <div className="surface-well rounded-2xl p-5 sm:p-6 cursor-text relative">
          <input
            ref={inputRef}
            type="text"
            value={typed}
            onChange={(e) => handleChange(e.target.value)}
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            aria-label={`Digite a frase completa: ${target}`}
            className="sr-only"
          />
          <p className="font-mono text-xl sm:text-3xl leading-relaxed tracking-wide break-words">
            {target.split('').map((ch, idx) => {
              const isMatched = idx < typed.length;
              const isCursor = idx === typed.length && !sentenceDone;
              return (
                <span
                  key={idx}
                  className={
                    isMatched
                      ? 'text-[#88d4ad]'
                      : isCursor
                        ? `border-b-2 ${
                            errorFlash
                              ? 'border-[#f08074] bg-[#f08074]/25 text-[#ffd2cc]'
                              : 'border-[#f2c14e] bg-[#f2c14e]/15 text-white'
                          }`
                        : 'text-white/45'
                  }
                >
                  {ch}
                </span>
              );
            })}
          </p>
          {showTranslation && current.examplePt && (
            <p className="mt-4 pt-3 border-t border-white/10 text-sm text-[var(--ink-secondary)] italic">
              {current.examplePt}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-[var(--ink-muted)] tabular-nums">
            {typed.length}/{target.length} caracteres ·{' '}
            {sentenceErrors === 0
              ? 'Sem erros nesta frase'
              : `${sentenceErrors} erro(s) nesta frase`}
          </div>

          {sentenceDone ? (
            <button
              type="button"
              onClick={handleNext}
              className="glass-btn-primary inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-semibold animate-badge-pop"
            >
              <span>{index >= words.length - 1 ? 'Ver resultado' : 'Próxima frase'}</span>
              <kbd className="hidden sm:inline text-[10px] font-mono opacity-80 px-1.5 py-0.5 rounded bg-black/20">
                Enter ↵
              </kbd>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          ) : (
            <span className="text-xs text-[#fde8a6]">
              Clique no quadro e digite exatamente como acima (com pontuação).
            </span>
          )}
        </div>

        {/* Progress bar */}
        <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
          <div
            className="h-full bg-[#78c8e8] transition-all duration-300"
            style={{ width: `${Math.round(((index + (sentenceDone ? 1 : typed.length / Math.max(1, target.length))) / words.length) * 100)}%` }}
          />
        </div>
      </div>
    </div>
  );
}
