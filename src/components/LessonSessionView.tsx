import { useState, useEffect, useRef, useMemo } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  XCircle,
  Volume2,
  RotateCcw,
  Eye,
  ChevronDown,
  ChevronUp,
  Keyboard,
  Headphones,
  Gauge,
  Sparkles,
} from 'lucide-react';
import { VirtualKeyboard } from './VirtualKeyboard';
import {
  playUiCue,
  preloadEnglishAudio,
  speakEnglish,
  speakLetter,
  stopAllSpeech,
} from '../engine/audio';
import { evaluateInlineDrill } from '../engine/keyboard';
import { getWeakKeys } from '../engine/storage';
import {
  REQUIRED_PRACTICE_REPS,
  buildApplicationCloze,
  computeAccuracyPercent,
  computeTypingWpm,
  explainTypingErrorPt,
  normalizeWordForCompare,
  parseIpaStressSegments,
} from '../engine/typing';
import type { KeyStat, SessionMode, SpeechSpeed, VocabItem } from '../engine/types';

type CardPhase = 'drill' | 'recall' | 'apply' | 'dictation' | 'summary';

interface LessonSessionViewProps {
  title: string;
  subtitle?: string;
  words: VocabItem[];
  mode: SessionMode;
  speed: SpeechSpeed;
  useNeuralVoice: boolean;
  letterPronunciation: boolean;
  soundEffects: boolean;
  showKeyboard: boolean;
  showFingerHint: boolean;
  onSpeedChange: (speed: SpeechSpeed) => void;
  onToggleNeuralVoice: () => void;
  onToggleLetterPronunciation: () => void;
  onToggleSoundEffects: () => void;
  onToggleKeyboard: () => void;
  onToggleFingerHint: () => void;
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

export function LessonSessionView({
  title,
  subtitle,
  words,
  mode,
  speed,
  useNeuralVoice,
  letterPronunciation,
  soundEffects,
  showKeyboard,
  showFingerHint,
  onSpeedChange,
  onToggleNeuralVoice,
  onToggleLetterPronunciation,
  onToggleSoundEffects,
  onToggleKeyboard,
  onToggleFingerHint,
  onWordEvaluated,
  onSessionComplete,
  onExit,
}: LessonSessionViewProps) {
  const isDictation = mode === 'dictation';
  const initialPhase: CardPhase = isDictation ? 'dictation' : 'drill';

  const [phase, setPhase] = useState<CardPhase>(initialPhase);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [drillInput, setDrillInput] = useState('');
  const [lastMistakeChar, setLastMistakeChar] = useState<string | null>(null);
  const [recallInput, setRecallInput] = useState('');
  const [applyInput, setApplyInput] = useState('');
  const [dictationInput, setDictationInput] = useState('');
  const [lastCompletedReps, setLastCompletedReps] = useState(0);

  const [masteredIds, setMasteredIds] = useState<string[]>([]);
  const [requeueIds, setRequeueIds] = useState<string[]>([]);
  const [mistakesInCurrent, setMistakesInCurrent] = useState(0);
  const [sessionCorrect, setSessionCorrect] = useState(0);
  const [sessionErrors, setSessionErrors] = useState(0);
  const [totalKeystrokesOk, setTotalKeystrokesOk] = useState(0);
  const [totalKeystrokesErr, setTotalKeystrokesErr] = useState(0);
  const [liveWpm, setLiveWpm] = useState(0);
  const [sessionKeyStats, setSessionKeyStats] = useState<Record<string, KeyStat>>({});

  const [isSpeaking, setIsSpeaking] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [hintShown, setHintShown] = useState(false);
  const [errorFlash, setErrorFlash] = useState(false);
  const [lastPressedKey, setLastPressedKey] = useState<string | null>(null);
  const [lastPressedCorrect, setLastPressedCorrect] = useState<boolean | null>(null);
  const [recallFeedback, setRecallFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [applyFeedback, setApplyFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [dictationFeedback, setDictationFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const startedAtRef = useRef(Date.now());
  const firstTypeAtRef = useRef<number | null>(null);
  const correctCharsRef = useRef(0);
  const keyStatsRef = useRef<Record<string, KeyStat>>({});
  const hiddenInputRef = useRef<HTMLInputElement | null>(null);
  const recallInputRef = useRef<HTMLInputElement | null>(null);
  const applyInputRef = useRef<HTMLInputElement | null>(null);
  const dictationInputRef = useRef<HTMLInputElement | null>(null);
  const completedReportedRef = useRef(false);
  const advanceTimerRef = useRef<number | null>(null);
  const keyFlashTimerRef = useRef<number | null>(null);
  const justRejectedWrongRef = useRef(false);

  const currentWord = words[currentIndex];
  const cloze = useMemo(() => {
    if (!currentWord) return null;
    return buildApplicationCloze(currentWord.exampleEn, currentWord.english);
  }, [currentWord]);

  const drillEval = useMemo(() => {
    if (!currentWord) return null;
    return evaluateInlineDrill(currentWord.english, drillInput, REQUIRED_PRACTICE_REPS);
  }, [currentWord, drillInput]);

  const recordKeyOutcome = (expectedKey: string, ok: boolean) => {
    const k = expectedKey.toLowerCase();
    if (!/^[a-z0-9' -]$/.test(k)) return;
    const prev = keyStatsRef.current[k] ?? { hits: 0, errors: 0 };
    keyStatsRef.current[k] = {
      hits: prev.hits + (ok ? 1 : 0),
      errors: prev.errors + (ok ? 0 : 1),
    };
    if (ok) {
      if (firstTypeAtRef.current === null) firstTypeAtRef.current = Date.now();
      correctCharsRef.current += 1;
      setTotalKeystrokesOk((c) => c + 1);
      setLiveWpm(computeTypingWpm(correctCharsRef.current, Date.now() - firstTypeAtRef.current));
    } else {
      setTotalKeystrokesErr((c) => c + 1);
    }
  };

  // Refresh live PPM smoothly while typing
  useEffect(() => {
    if (phase === 'summary') return;
    const id = window.setInterval(() => {
      if (firstTypeAtRef.current !== null && correctCharsRef.current >= 2) {
        setLiveWpm(computeTypingWpm(correctCharsRef.current, Date.now() - firstTypeAtRef.current));
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase]);

  // Auto-focus typing surface smoothly on every card/phase change
  useEffect(() => {
    const t = window.setTimeout(() => {
      if (phase === 'drill') hiddenInputRef.current?.focus();
      else if (phase === 'recall' && !recallFeedback) recallInputRef.current?.focus();
      else if (phase === 'apply' && !applyFeedback?.ok) applyInputRef.current?.focus();
      else if (phase === 'dictation' && !dictationFeedback) dictationInputRef.current?.focus();
    }, 50);
    return () => window.clearTimeout(t);
  }, [phase, currentIndex, recallFeedback, applyFeedback, dictationFeedback]);

  // Auto-pronounce the new card in American English and preload the next card
  useEffect(() => {
    if ((phase === 'drill' || phase === 'dictation') && currentWord) {
      speakEnglish(currentWord.english, {
        accent: 'en-US',
        speed,
        useNeural: useNeuralVoice,
        onStart: () => setIsSpeaking(true),
        onEnd: () => setIsSpeaking(false),
      });
      const nextWord = words[currentIndex + 1];
      if (nextWord && useNeuralVoice) {
        preloadEnglishAudio(nextWord.english, 'word');
      }
    }
    return () => {
      stopAllSpeech();
      if (advanceTimerRef.current) window.clearTimeout(advanceTimerRef.current);
      if (keyFlashTimerRef.current) window.clearTimeout(keyFlashTimerRef.current);
      justRejectedWrongRef.current = false;
    };
  }, [phase, currentIndex]);

  // Report summary when session completes
  useEffect(() => {
    if (phase === 'summary' && !completedReportedRef.current) {
      completedReportedRef.current = true;
      playUiCue('module_complete', soundEffects);
      const durationSeconds = Math.max(
        10,
        Math.round((Date.now() - startedAtRef.current) / 1000)
      );
      const finalWpm =
        firstTypeAtRef.current !== null
          ? computeTypingWpm(correctCharsRef.current, Date.now() - firstTypeAtRef.current)
          : 0;
      setLiveWpm(finalWpm);
      setSessionKeyStats({ ...keyStatsRef.current });

      const finalAccuracy =
        totalKeystrokesOk + totalKeystrokesErr > 0
          ? computeAccuracyPercent(totalKeystrokesOk, totalKeystrokesErr)
          : computeAccuracyPercent(sessionCorrect, sessionErrors);

      onSessionComplete({
        accuracy: finalAccuracy,
        wpm: finalWpm,
        wordsMastered: masteredIds.length,
        durationSeconds,
        correct: sessionCorrect,
        errors: sessionErrors,
        keyStatsDelta: { ...keyStatsRef.current },
      });
    }
  }, [phase]);

  const flashKeyboardFeedback = (key: string, correct: boolean) => {
    setLastPressedKey(key);
    setLastPressedCorrect(correct);
    if (keyFlashTimerRef.current) window.clearTimeout(keyFlashTimerRef.current);
    keyFlashTimerRef.current = window.setTimeout(() => {
      setLastPressedKey(null);
      setLastPressedCorrect(null);
    }, 220);
  };

  const handlePlayWord = (overrideSpeed?: SpeechSpeed) => {
    if (!currentWord) return;
    speakEnglish(currentWord.english, {
      accent: 'en-US',
      speed: overrideSpeed ?? speed,
      useNeural: useNeuralVoice,
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
    });
  };

  const handlePlayExample = () => {
    if (!currentWord) return;
    speakEnglish(currentWord.exampleEn, {
      accent: 'en-US',
      speed,
      useNeural: useNeuralVoice,
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
    });
  };

  const focusActiveInput = () => {
    if (phase === 'drill') hiddenInputRef.current?.focus();
    else if (phase === 'recall') recallInputRef.current?.focus();
    else if (phase === 'apply') applyInputRef.current?.focus();
    else if (phase === 'dictation') dictationInputRef.current?.focus();
  };

  // Stage 1: Inline AgileFingers 3× typing drill ("word word word")
  const handleDrillChange = (nextRaw: string) => {
    if (!currentWord || !drillEval) return;
    if (advanceTimerRef.current) return;

    const prevLen = drillInput.length;

    // Backspace / Delete always succeeds smoothly — never triggers an error!
    if (nextRaw.length < prevLen) {
      if (justRejectedWrongRef.current) {
        // Absorb one instinctive Backspace after a rejected wrong letter
        // so the user clears the error state without losing the previous valid letter.
        justRejectedWrongRef.current = false;
        setLastMistakeChar(null);
        setErrorFlash(false);
        return;
      }
      setDrillInput(nextRaw);
      setLastMistakeChar(null);
      setErrorFlash(false);
      return;
    }

    const nextEval = evaluateInlineDrill(currentWord.english, nextRaw, REQUIRED_PRACTICE_REPS);

    if (nextEval.hasMismatch) {
      const typedChar = nextRaw[nextRaw.length - 1] ?? '';
      const expected = drillEval.expectedChar;
      if (expected) {
        recordKeyOutcome(expected, false);
      }
      // Keep the matched prefix clean so typing the right letter immediately continues
      // without trapping the user behind wrong characters.
      const cleanPrefix = drillEval.targetLine.slice(0, nextEval.matchedLength);
      setDrillInput(cleanPrefix);
      setLastMistakeChar(typedChar || expected || '?');
      setErrorFlash(true);
      setSessionErrors((c) => c + 1);
      setMistakesInCurrent((c) => c + 1);
      flashKeyboardFeedback(typedChar, false);
      playUiCue('error', soundEffects);
      justRejectedWrongRef.current = true;
      window.setTimeout(() => setErrorFlash(false), 260);
      return;
    }

    justRejectedWrongRef.current = false;
    setLastMistakeChar(null);
    setDrillInput(nextRaw);

    if (nextRaw.length === prevLen + 1) {
      const ch = nextRaw[nextRaw.length - 1];
      recordKeyOutcome(ch, true);
      flashKeyboardFeedback(ch, true);

      if (nextEval.completedReps > lastCompletedReps) {
        const repNum = nextEval.completedReps;
        setLastCompletedReps(repNum);
        setSessionCorrect((c) => c + 1);
        playUiCue(repNum === 1 ? 'rep1' : repNum === 2 ? 'rep2' : 'rep3', soundEffects);
      } else {
        // Gentle crisp keystroke feedback so every valid letter feels responsive
        if (!letterPronunciation || !/[a-z]/i.test(ch)) {
          playUiCue('key', soundEffects);
        }
        if (letterPronunciation && /[a-z]/i.test(ch) && !nextEval.isComplete) {
          speakLetter(ch, 'en-US', true);
        }
      }
    }

    if (nextEval.isComplete) {
      advanceTimerRef.current = window.setTimeout(() => {
        advanceTimerRef.current = null;
        playUiCue('phase', soundEffects);
        setPhase('recall');
        setRecallInput('');
        setRecallFeedback(null);
        setHintShown(false);
      }, 520);
    }
  };

  // Stage 2: Blind Recall (Portuguese only -> type English word from memory)
  const handleRecallKeyChange = (val: string) => {
    const prevLen = recallInput.length;
    setRecallInput(val);
    if (val.length === prevLen + 1 && currentWord) {
      const ch = val[val.length - 1];
      const expected = normalizeWordForCompare(currentWord.english)[val.length - 1];
      const ok = Boolean(expected && ch.toLowerCase() === expected);
      if (expected) recordKeyOutcome(expected, ok);
      flashKeyboardFeedback(ch, ok);
    }
  };

  const handleRecallSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentWord || recallFeedback) return;

    const target = normalizeWordForCompare(currentWord.english);
    const attempt = normalizeWordForCompare(recallInput);
    const isCorrect = attempt === target;

    if (isCorrect) {
      playUiCue('success', soundEffects);
      setSessionCorrect((c) => c + 1);
      setRecallFeedback({
        ok: true,
        message: 'Perfeito! Você lembrou de memória. Agora aplique a palavra em uma frase.',
      });
    } else {
      playUiCue('error', soundEffects);
      setSessionErrors((c) => c + 1);
      setMistakesInCurrent((c) => c + 1);
      setRequeueIds((prev) =>
        prev.includes(currentWord.id) ? prev : [...prev, currentWord.id]
      );
      onWordEvaluated(currentWord.id, 1);
      handlePlayWord('slow');
      setRecallFeedback({
        ok: false,
        message: `${explainTypingErrorPt(currentWord.english, recallInput)} Ouvindo devagar para reforçar a pronúncia.`,
      });
    }
  };

  const handleAfterRecall = () => {
    if (!recallFeedback) return;
    if (recallFeedback.ok) {
      playUiCue('phase', soundEffects);
      setRecallFeedback(null);
      setApplyInput('');
      setApplyFeedback(null);
      setHintShown(false);
      setPhase('apply');
    } else {
      playUiCue('click', soundEffects);
      setRecallFeedback(null);
      setDrillInput('');
      setLastMistakeChar(null);
      setLastCompletedReps(0);
      setRecallInput('');
      setHintShown(false);
      setPhase('drill');
    }
  };

  // Dictation mode: Audio-only prompt -> type exact English word without seeing text or translation
  const handleDictationKeyChange = (val: string) => {
    const prevLen = dictationInput.length;
    setDictationInput(val);
    if (val.length === prevLen + 1 && currentWord) {
      const ch = val[val.length - 1];
      const expected = normalizeWordForCompare(currentWord.english)[val.length - 1];
      const ok = Boolean(expected && ch.toLowerCase() === expected);
      if (expected) recordKeyOutcome(expected, ok);
      if (ok) playUiCue('key', soundEffects);
      else playUiCue('error', soundEffects);
      flashKeyboardFeedback(ch, ok);
    }
  };

  const handleDictationSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentWord || dictationFeedback) return;

    const target = normalizeWordForCompare(currentWord.english);
    const attempt = normalizeWordForCompare(dictationInput);
    const isCorrect = attempt === target;

    if (isCorrect) {
      playUiCue('success', soundEffects);
      const quality: 1 | 2 | 3 | 4 | 5 = hintShown || mistakesInCurrent > 0 ? 3 : 5;
      onWordEvaluated(currentWord.id, quality);
      setSessionCorrect((c) => c + 1);
      setMasteredIds((prev) =>
        prev.includes(currentWord.id) ? prev : [...prev, currentWord.id]
      );
      setDictationFeedback({
        ok: true,
        message: 'Excelente ouvido e grafia!',
      });
    } else {
      playUiCue('error', soundEffects);
      setSessionErrors((c) => c + 1);
      setMistakesInCurrent((c) => c + 1);
      setRequeueIds((prev) =>
        prev.includes(currentWord.id) ? prev : [...prev, currentWord.id]
      );
      onWordEvaluated(currentWord.id, 1);
      handlePlayWord('slow');
      setDictationFeedback({
        ok: false,
        message: `${explainTypingErrorPt(currentWord.english, dictationInput)} Reproduzindo devagar para reforçar o som.`,
      });
    }
  };

  // Stage 3: Context sentence cloze application
  const handleApplySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentWord || !cloze || applyFeedback?.ok) return;

    const attempt = normalizeWordForCompare(applyInput);
    const expectedTarget = normalizeWordForCompare(cloze.blankTarget);
    const baseTarget = normalizeWordForCompare(currentWord.english);
    const isCorrect = attempt === expectedTarget || attempt === baseTarget;

    if (isCorrect) {
      playUiCue('success', soundEffects);
      const quality: 1 | 2 | 3 | 4 | 5 =
        hintShown || mistakesInCurrent > 0 ? 3 : 5;
      onWordEvaluated(currentWord.id, quality);
      setSessionCorrect((c) => c + 1);
      setMasteredIds((prev) =>
        prev.includes(currentWord.id) ? prev : [...prev, currentWord.id]
      );
      setApplyFeedback({
        ok: true,
        message: `Frase completa: “${currentWord.exampleEn}”`,
      });
    } else {
      playUiCue('error', soundEffects);
      setSessionErrors((c) => c + 1);
      setMistakesInCurrent((c) => c + 1);
      setRequeueIds((prev) =>
        prev.includes(currentWord.id) ? prev : [...prev, currentWord.id]
      );
      handlePlayWord('slow');
      setApplyFeedback({
        ok: false,
        message: `${explainTypingErrorPt(cloze.blankTarget, applyInput)} Ouvindo devagar para reforçar a pronúncia.`,
      });
    }
  };

  const handleAdvanceWord = () => {
    stopAllSpeech();
    if (currentIndex >= words.length - 1) {
      setPhase('summary');
      return;
    }
    setCurrentIndex((i) => i + 1);
    setDrillInput('');
    setLastMistakeChar(null);
    setRecallInput('');
    setApplyInput('');
    setDictationInput('');
    setLastCompletedReps(0);
    setMistakesInCurrent(0);
    setHintShown(false);
    setRecallFeedback(null);
    setApplyFeedback(null);
    setDictationFeedback(null);
    setPhase(initialPhase);
  };

  const handleRestartSession = () => {
    completedReportedRef.current = false;
    startedAtRef.current = Date.now();
    firstTypeAtRef.current = null;
    correctCharsRef.current = 0;
    keyStatsRef.current = {};
    setPhase(initialPhase);
    setCurrentIndex(0);
    setDrillInput('');
    setLastMistakeChar(null);
    setRecallInput('');
    setApplyInput('');
    setDictationInput('');
    setLastCompletedReps(0);
    setMasteredIds([]);
    setRequeueIds([]);
    setMistakesInCurrent(0);
    setSessionCorrect(0);
    setSessionErrors(0);
    setTotalKeystrokesOk(0);
    setTotalKeystrokesErr(0);
    setLiveWpm(0);
    setSessionKeyStats({});
    setHintShown(false);
    setRecallFeedback(null);
    setApplyFeedback(null);
    setDictationFeedback(null);
  };

  // Allow pressing Enter to smoothly advance between completed stages, cards, and summary
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || e.shiftKey || e.ctrlKey || e.altKey || e.metaKey) return;
      const targetEl = e.target as HTMLElement | null;
      const isEditable =
        targetEl &&
        ((targetEl.tagName === 'INPUT' && !(targetEl as HTMLInputElement).disabled) ||
          targetEl.tagName === 'TEXTAREA' ||
          targetEl.tagName === 'SELECT');

      if (phase === 'drill' && drillEval?.isComplete) {
        e.preventDefault();
        if (advanceTimerRef.current) {
          window.clearTimeout(advanceTimerRef.current);
          advanceTimerRef.current = null;
        }
        playUiCue('phase', soundEffects);
        setPhase('recall');
        setRecallInput('');
        setRecallFeedback(null);
        setHintShown(false);
        return;
      }

      if (phase === 'dictation' && dictationFeedback) {
        e.preventDefault();
        handleAdvanceWord();
        return;
      }

      if (phase === 'recall' && recallFeedback) {
        e.preventDefault();
        handleAfterRecall();
        return;
      }

      if (phase === 'apply' && applyFeedback?.ok) {
        e.preventDefault();
        handleAdvanceWord();
        return;
      }

      if (phase === 'summary' && !isEditable) {
        e.preventDefault();
        onExit();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (words.length === 0) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
        <div className="surface-stage rounded-3xl p-8 sm:p-10 text-center">
          <p className="text-base text-[var(--ink-secondary)] mb-5">
            Nenhuma palavra disponível para esta sessão no momento.
          </p>
          <button
            type="button"
            onClick={onExit}
            className="glass-btn-primary px-5 py-2.5 rounded-xl text-sm font-semibold"
          >
            Voltar
          </button>
        </div>
      </div>
    );
  }

  if (phase === 'summary') {
    const accuracy =
      totalKeystrokesOk + totalKeystrokesErr > 0
        ? computeAccuracyPercent(totalKeystrokesOk, totalKeystrokesErr)
        : computeAccuracyPercent(sessionCorrect, sessionErrors);
    const weakKeysThisSession = getWeakKeys(sessionKeyStats, 1, 6);

    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 sm:py-14 animate-stage-enter">
        <section className="surface-stage rounded-3xl p-7 sm:p-12 text-center">
          <p className="text-xs font-medium text-[#88d4ad] mb-2">
            {mode === 'review'
              ? 'Revisão concluída'
              : mode === 'dictation'
                ? 'Sessão de ditado concluída'
                : mode === 'weak-keys'
                  ? 'Treino de teclas fracas concluído'
                  : 'Cartões concluídos'}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[var(--ink-primary)] mb-3 hero-text-shadow">
            Ótimo treino em {title}!
          </h1>
          <p className="text-sm sm:text-base text-[var(--ink-secondary)] mb-8 max-w-lg mx-auto">
            {requeueIds.length > 0
              ? `${requeueIds.length} ${requeueIds.length === 1 ? 'palavra foi marcada' : 'palavras foram marcadas'} para reforço inteligente nas próximas revisões.`
              : 'Todas as palavras desta sessão foram praticadas e registradas no seu histórico.'}
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-2xl mx-auto mb-7 tabular-nums">
            <div className="surface-well rounded-2xl p-4">
              <p className="text-xs text-[var(--ink-muted)] mb-1">Precisão</p>
              <p className="text-2xl font-semibold text-[var(--ink-primary)]">{accuracy}%</p>
            </div>
            <div className="surface-well rounded-2xl p-4">
              <p className="text-xs text-[var(--ink-muted)] mb-1">Velocidade</p>
              <p className="text-2xl font-semibold text-[#f7d87c]">
                {liveWpm > 0 ? `${liveWpm} PPM` : '—'}
              </p>
            </div>
            <div className="surface-well rounded-2xl p-4">
              <p className="text-xs text-[var(--ink-muted)] mb-1">Acertadas</p>
              <p className="text-2xl font-semibold text-[#88d4ad]">
                {masteredIds.length}/{words.length}
              </p>
            </div>
            <div className="surface-well rounded-2xl p-4">
              <p className="text-xs text-[var(--ink-muted)] mb-1">Erros</p>
              <p className="text-2xl font-semibold text-[var(--ink-primary)]">{sessionErrors}</p>
            </div>
          </div>

          {weakKeysThisSession.length > 0 && (
            <div className="surface-well rounded-2xl p-4 max-w-xl mx-auto mb-8 text-left">
              <p className="text-xs font-semibold text-[#f7d87c] mb-2.5">
                Teclas para reforçar nesta sessão
              </p>
              <div className="flex flex-wrap gap-2">
                {weakKeysThisSession.map((wk) => (
                  <span
                    key={wk.key}
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#f08074]/14 border border-[#f08074]/35 text-xs tabular-nums"
                  >
                    <kbd className="font-mono font-bold text-white uppercase">{wk.key}</kbd>
                    <span className="text-[#ffb3ab]">{wk.errors} erro(s)</span>
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleRestartSession}
              className="glass-btn inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Refazer cartões</span>
            </button>
            <button
              type="button"
              onClick={onExit}
              className="glass-btn-primary inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-semibold"
            >
              <span>Voltar à trilha</span>
              <kbd className="hidden sm:inline text-[10px] font-mono opacity-80 px-1.5 py-0.5 rounded bg-black/20">
                Enter ↵
              </kbd>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </section>
      </div>
    );
  }

  if (!currentWord || !cloze || !drillEval) return null;

  const liveAccuracy =
    totalKeystrokesOk + totalKeystrokesErr > 0
      ? computeAccuracyPercent(totalKeystrokesOk, totalKeystrokesErr)
      : 100;

  const masteryLevel =
    phase === 'drill'
      ? Math.max(1, drillEval.completedReps + (drillEval.isComplete ? 0 : 1))
      : 3;
  const masteryDone =
    (phase === 'apply' && Boolean(applyFeedback?.ok)) ||
    (phase === 'dictation' && Boolean(dictationFeedback?.ok));

  const progressPct = Math.min(
    100,
    Math.round(
      ((currentIndex +
        (phase === 'dictation'
          ? dictationFeedback
            ? 0.95
            : 0.3
          : phase === 'drill'
            ? (drillEval.matchedLength / Math.max(1, drillEval.targetLine.length)) * 0.5
            : phase === 'recall'
              ? 0.65
              : 0.9)) /
        words.length) *
        100
    )
  );

  const keyboardNextChar = phase === 'drill' ? drillEval.expectedChar : null;

  return (
    <div className="max-w-5xl mx-auto px-3 sm:px-6 py-3.5 sm:py-5 animate-stage-enter space-y-3">
      {/* Top session header with live PPM & Accuracy */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <button
          type="button"
          onClick={() => {
            stopAllSpeech();
            onExit();
          }}
          className="glass-btn inline-flex items-center gap-1.5 text-sm font-medium px-3.5 py-2 rounded-xl"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Voltar</span>
        </button>

        <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-[var(--ink-secondary)] tabular-nums">
          <span className="font-medium text-[var(--ink-primary)] hidden md:inline mr-1">
            {title}
            {subtitle ? ` · ${subtitle}` : ''}
          </span>
          <span
            className="surface-elevated inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-medium"
            title="Velocidade de digitação em palavras por minuto"
          >
            <Gauge className="w-3.5 h-3.5 text-[#f7d87c]" aria-hidden="true" />
            <span className="text-[#fde8a6]">{liveWpm} PPM</span>
          </span>
          <span className="surface-elevated px-3 py-1.5 rounded-xl font-medium">
            Precisão: <strong className="text-[#88d4ad]">{liveAccuracy}%</strong>
          </span>
          <span className="surface-elevated px-3 py-1.5 rounded-xl font-medium hidden sm:inline">
            Erros: {sessionErrors}
          </span>
        </div>
      </div>

      {/* Main Flashcard */}
      <section
        className={`surface-stage rounded-3xl p-5 sm:p-7 transition-all duration-200 ${
          errorFlash ? 'border-[#f08074]/85 animate-soft-shake shadow-[0_0_28px_-8px_rgba(240,128,116,0.45)]' : ''
        }`}
        onClick={focusActiveInput}
      >
        {/* Top row inside card: explicit color-coded 3-step stepper + "1 de 8" + progress bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3.5">
          {isDictation ? (
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-[#78c8e8]/18 border border-[#78c8e8]/45 text-xs font-semibold text-[#b8ecff]">
              <Headphones className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Modo Ditado · Ouça e digite em inglês</span>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border transition-colors ${
                  phase === 'drill'
                    ? 'bg-[#f2c14e]/22 border-[#f2c14e]/60 text-[#fff0c2] font-semibold'
                    : 'bg-[#6ec498]/15 border-[#6ec498]/40 text-[#9ce0bd]'
                }`}
              >
                {phase !== 'drill' && <CheckCircle2 className="w-3 h-3" aria-hidden="true" />}
                <span>1. Digitar 3×</span>
              </span>
              <span className="text-[var(--ink-muted)]" aria-hidden="true">→</span>
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border transition-colors ${
                  phase === 'recall'
                    ? 'bg-[#78c8e8]/22 border-[#78c8e8]/60 text-[#cceeff] font-semibold'
                    : phase === 'apply'
                      ? 'bg-[#6ec498]/15 border-[#6ec498]/40 text-[#9ce0bd]'
                      : 'bg-white/5 border-white/12 text-[var(--ink-muted)]'
                }`}
              >
                {phase === 'apply' && <CheckCircle2 className="w-3 h-3" aria-hidden="true" />}
                <span>2. Memorizar</span>
              </span>
              <span className="text-[var(--ink-muted)]" aria-hidden="true">→</span>
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border transition-colors ${
                  phase === 'apply'
                    ? 'bg-[#6ec498]/24 border-[#88d4ad]/65 text-[#e6fbf0] font-semibold'
                    : 'bg-white/5 border-white/12 text-[var(--ink-muted)]'
                }`}
              >
                <span>3. Aplicar</span>
              </span>
            </div>
          )}

          <div className="flex items-center gap-3 tabular-nums">
            <span className="text-xs sm:text-sm font-semibold text-[var(--ink-primary)] whitespace-nowrap">
              Cartão {currentIndex + 1} de {words.length}
            </span>
            <div className="w-24 sm:w-32 h-2.5 rounded-full bg-white/12 overflow-hidden border border-white/10">
              <div
                className="h-full bg-gradient-to-r from-[#459c73] to-[#88d4ad] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Word sequence pills */}
        <div
          className="flex items-center gap-1.5 overflow-x-auto pb-1.5 mb-3.5"
          aria-label="Sequência de cartões desta sessão"
        >
          {words.map((w, idx) => {
            const isActive = idx === currentIndex;
            const isDone = masteredIds.includes(w.id);
            const pillLabel = isDictation && !isDone ? `Áudio ${idx + 1}` : isDone && !isActive ? w.english : w.portuguese;
            return (
              <span
                key={w.id}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium whitespace-nowrap shrink-0 border tabular-nums ${
                  isActive
                    ? 'bg-[#f2c14e]/20 border-[#f2c14e]/55 text-[#fde8a6]'
                    : isDone
                      ? 'bg-[#6ec498]/15 border-[#6ec498]/40 text-[#9ce0bd]'
                      : 'bg-white/5 border-white/10 text-[var(--ink-muted)]'
                }`}
              >
                {!isDictation && <span>{idx + 1}.</span>}
                <span>{pillLabel}</span>
              </span>
            );
          })}
        </div>

        {/* Card Header: hidden text during unanswered dictation, full PT meaning otherwise */}
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-white/15">
          <div className="min-w-0">
            {phase === 'dictation' && !dictationFeedback ? (
              <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[var(--ink-primary)] leading-tight hero-text-shadow">
                Ouça e escreva exatamente o que ouvir
              </h1>
            ) : (
              <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[var(--ink-primary)] leading-tight hero-text-shadow">
                {phase === 'dictation' ? currentWord.english : currentWord.portuguese}
                {phase === 'dictation' && (
                  <span className="font-normal text-xl sm:text-2xl text-[var(--ink-secondary)] ml-3">
                    — {currentWord.portuguese}
                  </span>
                )}
              </h1>
            )}

            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 mt-2 text-sm text-[var(--ink-muted)]">
              <span>
                pronúncia:{' '}
                <strong className="font-mono font-normal text-[var(--ink-secondary)]">
                  {(phase === 'recall' && !recallFeedback) ||
                  (phase === 'dictation' && !dictationFeedback) ? (
                    '/•••/'
                  ) : (
                    <>
                      <span>/</span>
                      {parseIpaStressSegments(currentWord.ipa).map((seg, si) =>
                        seg.stress === 'primary' ? (
                          <span
                            key={si}
                            title="Sílaba tônica (mais forte)"
                            className="font-bold text-[#fde8a6] bg-[#f2c14e]/18 rounded px-0.5"
                          >
                            {seg.text}
                          </span>
                        ) : seg.stress === 'secondary' ? (
                          <span
                            key={si}
                            title="Ênfase secundária"
                            className="font-medium text-[#b4ecd0]"
                          >
                            {seg.text}
                          </span>
                        ) : (
                          <span key={si}>{seg.text}</span>
                        )
                      )}
                      <span>/</span>
                    </>
                  )}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {currentWord.level} · {currentWord.partOfSpeech}
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handlePlayWord();
                }}
                className="glass-btn inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium text-[var(--ink-primary)]"
                aria-label="Ouvir pronúncia em inglês americano"
              >
                <Volume2 className="w-3.5 h-3.5 text-[#88d4ad]" aria-hidden="true" />
                <span>{isSpeaking ? 'Ouvindo...' : 'Ouvir'}</span>
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handlePlayWord('slow');
                }}
                className="glass-btn inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium"
                aria-label="Ouvir mais devagar"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                <span>Lento</span>
              </button>
            </div>
          </div>

          <div
            key={`${currentIndex}-${phase}-${masteryLevel}-${masteryDone ? 'done' : 'act'}`}
            className={`w-11 h-11 rounded-full border-2 flex items-center justify-center shrink-0 font-bold text-base tabular-nums animate-badge-pop ${
              masteryDone
                ? 'bg-[#6ec498]/28 border-[#88d4ad] text-[#d6f9e7] animate-success-ring'
                : phase === 'recall' || phase === 'dictation'
                  ? 'bg-[#78c8e8]/22 border-[#78c8e8] text-[#d2f2ff]'
                  : 'bg-[#f2c14e]/20 border-[#f2c14e]/75 text-[#fff0c2]'
            }`}
            title={
              masteryDone
                ? 'Palavra concluída!'
                : phase === 'dictation'
                  ? 'Ouça e digite em inglês'
                  : phase === 'recall'
                    ? 'Etapa 2: Memorização ativa'
                    : `Repetição ${masteryLevel} de ${REQUIRED_PRACTICE_REPS}`
            }
          >
            {masteryDone ? (
              <CheckCircle2 className="w-5 h-5" />
            ) : phase === 'dictation' ? (
              <Headphones className="w-5 h-5" />
            ) : (
              masteryLevel
            )}
          </div>
        </div>

        {/* DICTATION PHASE */}
        {phase === 'dictation' && (
          <div className="pt-6 pb-2">
            <div className="flex flex-wrap items-center gap-2.5 mb-4">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handlePlayWord('normal');
                }}
                className="glass-btn-primary inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold"
              >
                <Volume2 className="w-4 h-4" aria-hidden="true" />
                <span>Repetir palavra</span>
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handlePlayWord('slow');
                }}
                className="glass-btn inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Devagar (0.7×)</span>
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handlePlayExample();
                }}
                className="glass-btn inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium"
              >
                <Headphones className="w-3.5 h-3.5 text-[#88d4ad]" aria-hidden="true" />
                <span>Ouvir em frase</span>
              </button>
            </div>

            <form onSubmit={handleDictationSubmit} className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <input
                  ref={dictationInputRef}
                  type="text"
                  autoComplete="off"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  disabled={Boolean(dictationFeedback)}
                  value={dictationInput}
                  onChange={(e) => handleDictationKeyChange(e.target.value)}
                  placeholder="Digite o que você ouviu em inglês..."
                  className="glass-input flex-1 min-w-[220px] font-mono text-2xl sm:text-3xl px-4 py-3.5 rounded-2xl tracking-wide"
                />

                {!dictationFeedback && (
                  <>
                    <button
                      type="submit"
                      className="glass-btn-primary px-6 py-3.5 rounded-2xl text-sm font-semibold whitespace-nowrap"
                    >
                      Verificar
                    </button>
                    <button
                      type="button"
                      onClick={() => setHintShown(true)}
                      className="glass-btn inline-flex items-center gap-1.5 px-4 py-3.5 rounded-2xl text-xs font-medium whitespace-nowrap"
                    >
                      <Eye className="w-4 h-4" aria-hidden="true" />
                      <span>
                        {hintShown
                          ? `${currentWord.english.length} letras · ${currentWord.portuguese}`
                          : 'Dica'}
                      </span>
                    </button>
                  </>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5 pt-1" aria-hidden="true">
                {currentWord.english.split('').map((ch, i) => {
                  const typed = dictationInput[i];
                  if (ch === ' ') return <span key={i} className="w-4" />;
                  return (
                    <span
                      key={i}
                      className={`w-6 sm:w-7 h-8 border-b-2 flex items-center justify-center font-mono text-lg ${
                        typed
                          ? 'border-[#88d4ad] text-[var(--ink-primary)]'
                          : i === dictationInput.length
                            ? 'border-[#f2c14e]'
                            : 'border-white/25'
                      }`}
                    >
                      {typed ?? ''}
                    </span>
                  );
                })}
              </div>
            </form>

            {dictationFeedback && (
              <div
                className={`surface-well rounded-2xl p-4 mt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border ${
                  dictationFeedback.ok ? 'border-[#6ec498]/55' : 'border-[#f08074]/60'
                }`}
              >
                <div className="space-y-1 text-sm text-[var(--ink-secondary)]">
                  <p>
                    <strong className={dictationFeedback.ok ? 'text-[#88d4ad]' : 'text-[#ffb3ab]'}>
                      {dictationFeedback.ok ? 'Acertou! ' : 'Quase lá. '}
                    </strong>
                    {dictationFeedback.message}
                  </p>
                  <p className="text-xs text-[var(--ink-muted)] italic">
                    “{currentWord.exampleEn}” — {currentWord.examplePt}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleAdvanceWord}
                  className="glass-btn-primary inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold whitespace-nowrap shrink-0"
                >
                  <span>
                    {currentIndex >= words.length - 1 ? 'Ver resultado' : 'Próximo áudio'}
                  </span>
                  <kbd className="hidden sm:inline text-[10px] font-mono opacity-80 px-1.5 py-0.5 rounded bg-black/20">
                    Enter ↵
                  </kbd>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        )}

        {/* STAGE 1: AGILEFINGERS INLINE 3× DRILL */}
        {phase === 'drill' && (
          <div className="pt-4 pb-1">
            <input
              ref={hiddenInputRef}
              type="text"
              autoComplete="off"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              aria-label={`Digite ${currentWord.english} três vezes seguidas`}
              value={drillInput}
              onChange={(e) => handleDrillChange(e.target.value)}
              className="sr-only"
            />

            <div
              className={`font-mono text-2xl sm:text-4xl leading-relaxed tracking-wide min-h-[72px] flex flex-wrap items-center gap-y-2 cursor-text py-2 px-1 rounded-xl ${
                errorFlash ? 'bg-[#f08074]/10' : ''
              }`}
            >
              {drillEval.targetLine.split('').map((expectedChar, idx) => {
                const isMatched = idx < drillEval.matchedLength;
                const isWrong = drillEval.hasMismatch && idx === drillEval.matchedLength;
                const isCursor = !drillEval.hasMismatch && idx === drillEval.matchedLength;
                const isSpace = expectedChar === ' ';

                return (
                  <span
                    key={idx}
                    className={`relative inline-flex items-center justify-center ${
                      isSpace ? 'w-4 sm:w-6' : ''
                    } ${
                      isMatched
                        ? 'text-[#88d4ad]'
                        : isWrong
                          ? 'text-[#ff9c92] bg-[#f08074]/25 rounded'
                          : 'text-[var(--ink-primary)]/90'
                    }`}
                  >
                    {isCursor && (
                      <span
                        className="absolute -left-[2px] top-0.5 bottom-0.5 w-[3px] rounded-full bg-[#f2c14e] animate-pulse"
                        aria-hidden="true"
                      />
                    )}
                    {isWrong && (
                      <span
                        className="absolute -left-[2px] top-0.5 bottom-0.5 w-[3px] rounded-full bg-[#f08074]"
                        aria-hidden="true"
                      />
                    )}
                    {isSpace ? (
                      isCursor || isWrong ? (
                        <span className="text-base text-[#f2c14e] leading-none">␣</span>
                      ) : (
                        '\u00A0'
                      )
                    ) : (
                      expectedChar
                    )}
                  </span>
                );
              })}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm">
              {drillEval.hasMismatch || lastMistakeChar ? (
                <p className="text-[#ffb3ab] font-medium inline-flex items-center gap-1.5">
                  <XCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>
                    Tecla incorreta — digite{' '}
                    <strong className="font-mono text-white">
                      {drillEval.expectedChar === ' '
                        ? 'Espaço'
                        : `“${drillEval.expectedChar}”`}
                    </strong>{' '}
                    para continuar (a letra errada não foi mantida).
                  </span>
                </p>
              ) : drillEval.isComplete ? (
                <p className="text-[#88d4ad] font-medium inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Ótimo! Avançando para a etapa de memorização...</span>
                </p>
              ) : (
                <p className="text-[var(--ink-muted)] tabular-nums">
                  Digite a palavra{' '}
                  <strong className="text-[var(--ink-secondary)]">
                    {REQUIRED_PRACTICE_REPS} vezes seguidas
                  </strong>{' '}
                  com espaço entre elas ·{' '}
                  <span className="text-[#88d4ad]">
                    {drillEval.completedReps}/{REQUIRED_PRACTICE_REPS}
                  </span>
                </p>
              )}

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handlePlayExample();
                }}
                className="text-xs font-medium text-[var(--ink-secondary)] hover:text-[#88d4ad] underline underline-offset-4 whitespace-nowrap"
              >
                Ouvir frase: “{currentWord.exampleEn}”
              </button>
            </div>

            <p className="mt-2.5 text-xs text-[var(--ink-muted)]">
              <strong className="text-[var(--ink-secondary)]">Dica:</strong> {currentWord.tip}
            </p>
          </div>
        )}

        {/* STAGE 2: BLIND RECALL */}
        {phase === 'recall' && (
          <div className="pt-7 pb-3">
            <p className="text-xs sm:text-sm font-medium text-[#f7d87c] mb-4">
              Memorização ativa — digite a palavra em inglês sem olhar e pressione Enter.
            </p>

            <form onSubmit={handleRecallSubmit} className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <input
                  ref={recallInputRef}
                  type="text"
                  autoComplete="off"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  disabled={Boolean(recallFeedback)}
                  value={recallInput}
                  onChange={(e) => handleRecallKeyChange(e.target.value)}
                  placeholder="Digite em inglês de memória..."
                  className="glass-input flex-1 min-w-[220px] font-mono text-2xl sm:text-3xl px-4 py-3.5 rounded-2xl tracking-wide"
                />

                {!recallFeedback && (
                  <>
                    <button
                      type="submit"
                      className="glass-btn-primary px-6 py-3.5 rounded-2xl text-sm font-semibold whitespace-nowrap"
                    >
                      Verificar
                    </button>
                    <button
                      type="button"
                      onClick={() => setHintShown(true)}
                      className="glass-btn inline-flex items-center gap-1.5 px-4 py-3.5 rounded-2xl text-xs font-medium whitespace-nowrap"
                    >
                      <Eye className="w-4 h-4" aria-hidden="true" />
                      <span>
                        {hintShown
                          ? `${currentWord.english.slice(0, 2)}... (${currentWord.english.length} letras)`
                          : 'Dica'}
                      </span>
                    </button>
                  </>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5 pt-1" aria-hidden="true">
                {currentWord.english.split('').map((ch, i) => {
                  const typed = recallInput[i];
                  if (ch === ' ') return <span key={i} className="w-4" />;
                  return (
                    <span
                      key={i}
                      className={`w-6 sm:w-7 h-8 border-b-2 flex items-center justify-center font-mono text-lg ${
                        typed
                          ? 'border-[#88d4ad] text-[var(--ink-primary)]'
                          : i === recallInput.length
                            ? 'border-[#f2c14e]'
                            : 'border-white/25'
                      }`}
                    >
                      {typed ?? ''}
                    </span>
                  );
                })}
              </div>
            </form>

            {recallFeedback && (
              <div
                className={`surface-well rounded-2xl p-4 mt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border ${
                  recallFeedback.ok ? 'border-[#6ec498]/55' : 'border-[#f08074]/60'
                }`}
              >
                <div className="text-sm text-[var(--ink-secondary)]">
                  <strong className={recallFeedback.ok ? 'text-[#88d4ad]' : 'text-[#ffb3ab]'}>
                    {recallFeedback.ok ? 'Acertou! ' : 'Quase lá. '}
                  </strong>
                  {recallFeedback.message}
                </div>
                <button
                  type="button"
                  onClick={handleAfterRecall}
                  className="glass-btn-primary inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold whitespace-nowrap shrink-0"
                >
                  <span>{recallFeedback.ok ? 'Aplicar em frase' : 'Redigitar 3×'}</span>
                  <kbd className="hidden sm:inline text-[10px] font-mono opacity-80 px-1.5 py-0.5 rounded bg-black/20">
                    Enter ↵
                  </kbd>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        )}

        {/* STAGE 3: CONTEXT SENTENCE APPLICATION */}
        {phase === 'apply' && (
          <div className="pt-7 pb-3">
            <p className="text-xs sm:text-sm font-medium text-[#88d4ad] mb-3">
              Aplicação em frase real — complete a lacuna usando a palavra aprendida.
            </p>

            <div className="surface-well rounded-2xl p-5 mb-5 space-y-2">
              <p className="font-display text-xl sm:text-2xl font-medium text-[var(--ink-primary)] leading-relaxed">
                {applyFeedback?.ok ? currentWord.exampleEn : cloze.maskedSentence}
              </p>
              <p className="text-sm text-[var(--ink-muted)] italic">{currentWord.examplePt}</p>
            </div>

            <form onSubmit={handleApplySubmit} className="flex flex-wrap items-center gap-3">
              <input
                ref={applyInputRef}
                type="text"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                disabled={Boolean(applyFeedback?.ok)}
                value={applyInput}
                onChange={(e) => setApplyInput(e.target.value)}
                placeholder="Complete a lacuna em inglês..."
                className="glass-input flex-1 min-w-[220px] font-mono text-xl px-4 py-3 rounded-2xl"
              />
              {!applyFeedback?.ok ? (
                <button
                  type="submit"
                  className="glass-btn-primary px-6 py-3 rounded-2xl text-sm font-semibold whitespace-nowrap"
                >
                  Verificar frase
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleAdvanceWord}
                  className="glass-btn-primary inline-flex items-center gap-2 px-6 py-3 rounded-2xl text-sm font-semibold whitespace-nowrap"
                >
                  <span>
                    {currentIndex >= words.length - 1 ? 'Concluir sessão' : 'Próximo cartão'}
                  </span>
                  <kbd className="hidden sm:inline text-[10px] font-mono opacity-80 px-1.5 py-0.5 rounded bg-black/20">
                    Enter ↵
                  </kbd>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
            </form>

            {applyFeedback && (
              <p
                className={`mt-3 text-sm font-medium ${
                  applyFeedback.ok ? 'text-[#88d4ad]' : 'text-[#ffb3ab]'
                }`}
              >
                {applyFeedback.ok ? 'Excelente! ' : 'Tente novamente: '}
                {applyFeedback.message}
              </p>
            )}
          </div>
        )}
      </section>

      {/* Compact Options toggle strip */}
      <div className="px-1">
        <button
          type="button"
          onClick={() => {
            playUiCue(optionsOpen ? 'toggle_off' : 'toggle_on', soundEffects);
            setOptionsOpen((v) => !v);
          }}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--ink-secondary)] hover:text-white transition-colors"
        >
          {optionsOpen ? (
            <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          <Keyboard className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Opções de digitação e áudio</span>
          <span className="text-[var(--ink-muted)]">
            · Inglês americano {useNeuralVoice ? '(Voz neural)' : '(Voz local)'}
          </span>
        </button>

        {optionsOpen && (
          <div className="surface-elevated animate-stage-enter rounded-2xl p-4 mt-2 flex flex-wrap items-center gap-x-5 gap-y-3 text-xs sm:text-sm text-[var(--ink-secondary)]">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={useNeuralVoice}
                onChange={() => {
                  playUiCue(useNeuralVoice ? 'toggle_off' : 'toggle_on', soundEffects);
                  onToggleNeuralVoice();
                }}
                className="w-4 h-4 accent-[#6ec498]"
              />
              <span className="inline-flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-[#f7d87c]" aria-hidden="true" />
                Voz neural (IA)
              </span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={showKeyboard}
                onChange={() => {
                  playUiCue(showKeyboard ? 'toggle_off' : 'toggle_on', soundEffects);
                  onToggleKeyboard();
                }}
                className="w-4 h-4 accent-[#6ec498]"
              />
              <span>Teclado virtual</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={showFingerHint}
                onChange={() => {
                  playUiCue(showFingerHint ? 'toggle_off' : 'toggle_on', soundEffects);
                  onToggleFingerHint();
                }}
                className="w-4 h-4 accent-[#6ec498]"
              />
              <span>Dica de dedo</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={letterPronunciation}
                onChange={() => {
                  playUiCue(letterPronunciation ? 'toggle_off' : 'toggle_on', soundEffects);
                  onToggleLetterPronunciation();
                }}
                className="w-4 h-4 accent-[#6ec498]"
              />
              <span>Soletrar ao digitar (opcional)</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={soundEffects}
                onChange={() => {
                  if (!soundEffects) playUiCue('toggle_on', true);
                  onToggleSoundEffects();
                }}
                className="w-4 h-4 accent-[#6ec498]"
              />
              <span>Efeitos sonoros</span>
            </label>
            <div className="inline-flex items-center gap-1.5 ml-auto">
              <span className="text-[var(--ink-muted)]">Velocidade:</span>
              <button
                type="button"
                onClick={() => {
                  playUiCue('click', soundEffects);
                  onSpeedChange(speed === 'normal' ? 'slow' : 'normal');
                }}
                className="glass-btn px-2.5 py-1 rounded-lg text-xs font-medium"
              >
                {speed === 'normal' ? 'Normal (1×)' : 'Devagar (0.7×)'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Visual QWERTY Keyboard right beneath the card */}
      {showKeyboard && (phase === 'drill' || phase === 'recall' || phase === 'dictation') && (
        <div className="hidden sm:block pt-1">
          <VirtualKeyboard
            nextChar={keyboardNextChar}
            lastPressedKey={lastPressedKey}
            lastPressedCorrect={lastPressedCorrect}
            showFingerHint={showFingerHint}
            hideHint={phase === 'recall' || phase === 'dictation'}
          />
        </div>
      )}
    </div>
  );
}
