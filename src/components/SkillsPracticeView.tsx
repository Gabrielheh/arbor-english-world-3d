import { useState, useRef, useEffect } from 'react';
import {
  Headphones,
  BookOpen,
  PenLine,
  Mic,
  CheckCircle2,
  XCircle,
  Volume2,
  ArrowRight,
  RotateCcw,
  Languages,
  Sparkles,
  Loader2,
  MessageSquare,
} from 'lucide-react';
import { AudioControls } from './AudioControls';
import { ConversationPracticePanel } from './ConversationPracticePanel';
import {
  LISTENING_EXERCISES,
  READING_PASSAGES,
  SPEAKING_PROMPTS,
  WRITING_PROMPTS,
} from '../engine/skillsContent';
import {
  evaluateWritingWithAi,
  generateListeningExercise,
  generateReadingExercise,
  transcribeAudioWithAi,
} from '../engine/aiClient';
import {
  playUiCue,
  preloadEnglishAudio,
  speakEnglish,
  stopAllSpeech,
} from '../engine/audio';
import {
  isMediaRecorderSupported,
  startSmartAudioRecording,
  type AudioRecorderHandle,
} from '../engine/audioRecorder';
import { evaluateWritingResponse, type WritingEvaluationResult } from '../engine/writingEval';
import {
  compareSpokenPhrase,
  isSpeechRecognitionSupported,
  startEnglishSpeechRecognition,
  type PronunciationComparison,
  type RecognitionHandle,
} from '../engine/speechEval';
import { normalizeWordForCompare } from '../engine/typing';
import type {
  CEFRLevel,
  ListeningExercise,
  ReadingPassage,
  SkillDomain,
  SpeechSpeed,
  TranslationVisibility,
  WritingAiFeedback,
} from '../engine/types';

type PracticeTab = SkillDomain | 'conversation';

interface SkillsPracticeViewProps {
  level: CEFRLevel;
  speed: SpeechSpeed;
  useNeuralVoice: boolean;
  soundEffects: boolean;
  showTranslations: TranslationVisibility;
  completedExercises: Record<SkillDomain, string[]>;
  onSpeedChange: (speed: SpeechSpeed) => void;
  initialTab?: SkillDomain | 'conversation';
  onRecordSkillAttempt: (
    domain: SkillDomain,
    exerciseId: string,
    passed: boolean,
    scorePercent: number
  ) => void;
}

export function SkillsPracticeView({
  level,
  speed,
  useNeuralVoice,
  soundEffects,
  showTranslations,
  completedExercises,
  onSpeedChange,
  onRecordSkillAttempt,
  initialTab = 'listening',
}: SkillsPracticeViewProps) {
  const [tab, setTab] = useState<PracticeTab>(initialTab);
  useEffect(() => { setTab(initialTab); }, [initialTab]);
  const [lisList, setLisList] = useState<ListeningExercise[]>(LISTENING_EXERCISES);
  const [readList, setReadList] = useState<ReadingPassage[]>(READING_PASSAGES);
  const [lisIndex, setLisIndex] = useState(0);
  const [readIndex, setReadIndex] = useState(0);
  const [writeIndex, setWriteIndex] = useState(0);
  const [speakIndex, setSpeakIndex] = useState(0);

  // Dynamic AI generation controls
  const [aiTheme, setAiTheme] = useState('');
  const [lisGenType, setLisGenType] = useState<'comprehension' | 'dictation'>('comprehension');
  const [isGeneratingLis, setIsGeneratingLis] = useState(false);
  const [lisGenError, setLisGenError] = useState<string | null>(null);
  const [isGeneratingRead, setIsGeneratingRead] = useState(false);
  const [readGenError, setReadGenError] = useState<string | null>(null);

  // Automatic bilingual translation exposure: visible by default A1-B2, collapsible hint at C1/C2
  const defaultTranslationsOpen =
    showTranslations === 'always' ||
    (showTranslations === 'auto' && level !== 'C1' && level !== 'C2');
  const [translationsRevealed, setTranslationsRevealed] = useState(defaultTranslationsOpen);

  useEffect(() => {
    setTranslationsRevealed(defaultTranslationsOpen);
  }, [defaultTranslationsOpen, tab, lisIndex, readIndex, writeIndex, speakIndex]);

  // Listening state
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [dictationInput, setDictationInput] = useState('');
  const [lisOption, setLisOption] = useState<string | null>(null);
  const [lisResult, setLisResult] = useState<{ ok: boolean; message: string } | null>(null);

  // Reading state
  const [readAnswers, setReadAnswers] = useState<Record<string, number>>({});
  const [readSubmitted, setReadSubmitted] = useState(false);

  // Writing state
  const [writingText, setWritingText] = useState('');
  const [writingEval, setWritingEval] = useState<WritingEvaluationResult | null>(null);
  const [writingAiEval, setWritingAiEval] = useState<WritingAiFeedback | null>(null);
  const [isEvaluatingWriting, setIsEvaluatingWriting] = useState(false);
  const [writingAiError, setWritingAiError] = useState<string | null>(null);

  // Speaking state
  const [speechSupported] = useState(() => isSpeechRecognitionSupported());
  const [recorderSupported] = useState(() => isMediaRecorderSupported());
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [liveInterim, setLiveInterim] = useState('');
  const [spokenTranscript, setSpokenTranscript] = useState('');
  const [speechComparison, setSpeechComparison] = useState<PronunciationComparison | null>(null);
  const [speechError, setSpeechError] = useState<string | null>(null);
  const [transcriptionSource, setTranscriptionSource] = useState<'ai' | 'local' | null>(null);
  const recRef = useRef<RecognitionHandle | null>(null);
  const audioRecRef = useRef<AudioRecorderHandle | null>(null);

  const currentLis = lisList[lisIndex % lisList.length];
  const currentRead = readList[readIndex % readList.length];
  const currentWrite = WRITING_PROMPTS[writeIndex % WRITING_PROMPTS.length];
  const currentSpeak = SPEAKING_PROMPTS[speakIndex % SPEAKING_PROMPTS.length];

  // Always clean up audio and recording when switching tab or exercise
  useEffect(() => {
    setIsSpeaking(false);
    return () => {
      stopAllSpeech();
      recRef.current?.stop();
      audioRecRef.current?.cancel();
      audioRecRef.current = null;
      setIsSpeaking(false);
      setIsRecording(false);
      setMicLevel(0);
    };
  }, [tab, lisIndex, readIndex, speakIndex]);

  // Preload active Listening/Speaking audio so clicking "Ouvir" responds instantly
  useEffect(() => {
    if (!useNeuralVoice) return;
    if (tab === 'listening' && currentLis?.audioText && currentLis.audioText.length <= 260) {
      preloadEnglishAudio(currentLis.audioText, 'sentence');
    } else if (tab === 'speaking' && currentSpeak?.phrase && currentSpeak.phrase.length <= 260) {
      preloadEnglishAudio(currentSpeak.phrase, 'sentence');
    }
  }, [tab, lisIndex, speakIndex, useNeuralVoice, currentLis?.audioText, currentSpeak?.phrase]);

  const handleStopAudio = () => {
    stopAllSpeech();
    setIsSpeaking(false);
  };

  const handlePlay = (text: string, overrideSpeed?: SpeechSpeed) => {
    speakEnglish(text, {
      accent: 'en-US',
      speed: overrideSpeed ?? speed,
      useNeural: useNeuralVoice,
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
    });
  };

  const handleGenerateListening = async () => {
    if (isGeneratingLis) return;
    setIsGeneratingLis(true);
    setLisGenError(null);
    playUiCue('click', soundEffects);
    try {
      const created = await generateListeningExercise(level, lisGenType, aiTheme);
      setLisList((prev) => {
        const next = [created, ...prev];
        return next;
      });
      setLisIndex(0);
      setDictationInput('');
      setLisOption(null);
      setLisResult(null);
      playUiCue('phase', soundEffects);
    } catch (err) {
      playUiCue('error', soundEffects);
      setLisGenError(err instanceof Error ? err.message : 'Erro ao gerar exercício.');
    } finally {
      setIsGeneratingLis(false);
    }
  };

  const handleGenerateReading = async () => {
    if (isGeneratingRead) return;
    setIsGeneratingRead(true);
    setReadGenError(null);
    playUiCue('click', soundEffects);
    try {
      const created = await generateReadingExercise(level, aiTheme);
      setReadList((prev) => [created, ...prev]);
      setReadIndex(0);
      setReadAnswers({});
      setReadSubmitted(false);
      playUiCue('phase', soundEffects);
    } catch (err) {
      playUiCue('error', soundEffects);
      setReadGenError(err instanceof Error ? err.message : 'Erro ao gerar texto.');
    } finally {
      setIsGeneratingRead(false);
    }
  };

  // Listening submit
  const handleCheckListening = (answer: string) => {
    const cleanAns = normalizeWordForCompare(answer).replace(/[.,!?]/g, '');
    const cleanExpected = normalizeWordForCompare(currentLis.correctAnswer).replace(/[.,!?]/g, '');
    const ok = cleanAns === cleanExpected;

    playUiCue(ok ? 'success' : 'error', soundEffects);
    setLisResult({
      ok,
      message: ok
        ? `Correto! Tradução: “${currentLis.translationPt}”`
        : `Resposta esperada: “${currentLis.correctAnswer}”. ${currentLis.explanationPt}`,
    });
    onRecordSkillAttempt('listening', currentLis.id, ok, ok ? 100 : 25);
  };

  const resetListening = (nextIdx: number) => {
    stopAllSpeech();
    playUiCue('click', soundEffects);
    setLisIndex(nextIdx % lisList.length);
    setDictationInput('');
    setLisOption(null);
    setLisResult(null);
  };

  // Reading submit
  const handleSubmitReading = () => {
    if (readSubmitted) return;
    setReadSubmitted(true);
    const total = currentRead.questions.length;
    const correct = currentRead.questions.filter(
      (q) => readAnswers[q.id] === q.correctIndex
    ).length;
    const pct = Math.round((correct / total) * 100);
    const ok = correct >= Math.ceil(total * 0.6);
    playUiCue(ok ? 'success' : 'error', soundEffects);
    onRecordSkillAttempt('reading', currentRead.id, ok, pct);
  };

  const resetReading = (nextIdx: number) => {
    stopAllSpeech();
    playUiCue('click', soundEffects);
    setReadIndex(nextIdx % readList.length);
    setReadAnswers({});
    setReadSubmitted(false);
  };

  // Writing submit (AI tutor correction in PT-BR)
  const handleCheckWritingAi = async () => {
    if (isEvaluatingWriting) return;
    const trimmed = writingText.trim();
    if (trimmed.length < 3) {
      setWritingAiError('Escreva pelo menos uma frase curta em inglês antes de avaliar.');
      playUiCue('error', soundEffects);
      return;
    }
    setIsEvaluatingWriting(true);
    setWritingAiError(null);
    setWritingEval(null);
    playUiCue('click', soundEffects);
    try {
      const feedback = await evaluateWritingWithAi({
        level,
        promptEn: currentWrite.promptEn,
        grammarHintPt: currentWrite.grammarHintPt,
        userText: trimmed,
      });
      setWritingAiEval(feedback);
      playUiCue(feedback.passed ? 'success' : 'error', soundEffects);
      onRecordSkillAttempt('writing', currentWrite.id, feedback.passed, feedback.score);
    } catch (err) {
      playUiCue('error', soundEffects);
      setWritingAiError(
        err instanceof Error ? err.message : 'Erro ao avaliar escrita com o tutor IA.'
      );
    } finally {
      setIsEvaluatingWriting(false);
    }
  };

  // Instant local heuristic fallback button
  const handleCheckWritingLocal = () => {
    const evalRes = evaluateWritingResponse(currentWrite, writingText);
    setWritingEval(evalRes);
    setWritingAiEval(null);
    setWritingAiError(null);
    if (evalRes.wordCount > 0) {
      playUiCue(evalRes.passed ? 'success' : 'error', soundEffects);
      onRecordSkillAttempt('writing', currentWrite.id, evalRes.passed, evalRes.score);
    }
  };

  const resetWriting = (nextIdx: number) => {
    playUiCue('click', soundEffects);
    setWriteIndex(nextIdx % WRITING_PROMPTS.length);
    setWritingText('');
    setWritingEval(null);
    setWritingAiEval(null);
    setWritingAiError(null);
  };

  const applySpokenResult = (text: string, source: 'ai' | 'local') => {
    setSpokenTranscript(text);
    setLiveInterim('');
    setTranscriptionSource(source);
    const cmp = compareSpokenPhrase(currentSpeak.phrase, text);
    setSpeechComparison(cmp);
    playUiCue(cmp.passed ? 'success' : 'error', soundEffects);
    onRecordSkillAttempt('speaking', currentSpeak.id, cmp.passed, cmp.similarityPercent);
  };

  const startLocalFallbackRecognition = () => {
    setIsRecording(true);
    recRef.current = startEnglishSpeechRecognition({
      lang: 'en-US',
      expectedPhrase: currentSpeak.phrase,
      onInterim: (interim) => setLiveInterim(interim),
      onResult: (text) => {
        applySpokenResult(text, 'local');
      },
      onError: (msg) => {
        setSpeechError(msg);
        setIsRecording(false);
        setLiveInterim('');
      },
      onEnd: () => {
        setIsRecording(false);
        setLiveInterim('');
      },
    });
  };

  // Speaking toggle: prefer AI audio transcription (auto-gain + noise suppression)
  // and fall back cleanly to upgraded multi-alternative Web Speech if needed.
  const handleToggleRecord = async () => {
    if (isTranscribing) return;

    if (isRecording) {
      if (audioRecRef.current) {
        const handle = audioRecRef.current;
        audioRecRef.current = null;
        setIsRecording(false);
        setIsTranscribing(true);
        setMicLevel(0);
        const rec = await handle.stop();
        if (!rec) {
          setIsTranscribing(false);
          setSpeechError('Gravação muito curta. Segure por pelo menos 1 segundo enquanto fala.');
          return;
        }
        try {
          const transcript = await transcribeAudioWithAi({
            audioBase64: rec.base64,
            mimeType: rec.mimeType,
          });
          if (!transcript) {
            if (rec.peakLevel < 0.05) {
              setSpeechError(
                'O áudio chegou muito baixo. Aproxime-se do microfone ou aumente o volume de entrada.'
              );
            } else {
              setSpeechError(
                'Não identificamos palavras claras em inglês. Tente falar um pouco mais devagar.'
              );
            }
            playUiCue('error', soundEffects);
          } else {
            applySpokenResult(transcript, 'ai');
          }
        } catch (err) {
          playUiCue('error', soundEffects);
          setSpeechError(
            err instanceof Error
              ? err.message
              : 'Não foi possível transcrever agora. Tente novamente.'
          );
        } finally {
          setIsTranscribing(false);
        }
        return;
      }

      recRef.current?.stop();
      setIsRecording(false);
      return;
    }

    handleStopAudio();
    setSpeechError(null);
    setSpeechComparison(null);
    setSpokenTranscript('');
    setLiveInterim('');
    setTranscriptionSource(null);
    playUiCue('hint', soundEffects);

    if (recorderSupported) {
      const handle = await startSmartAudioRecording({
        maxDurationMs: 18_000,
        onLevel: (lvl) => setMicLevel(lvl),
        onError: (msg) => {
          if (speechSupported) {
            startLocalFallbackRecognition();
          } else {
            setSpeechError(msg);
          }
        },
      });
      if (handle) {
        audioRecRef.current = handle;
        setIsRecording(true);
        return;
      }
      return;
    }

    if (speechSupported) {
      startLocalFallbackRecognition();
    }
  };

  const resetSpeaking = (nextIdx: number) => {
    handleStopAudio();
    recRef.current?.stop();
    audioRecRef.current?.cancel();
    audioRecRef.current = null;
    setIsRecording(false);
    setIsTranscribing(false);
    setMicLevel(0);
    setLiveInterim('');
    setSpeakIndex(nextIdx % SPEAKING_PROMPTS.length);
    setSpokenTranscript('');
    setSpeechComparison(null);
    setSpeechError(null);
    setTranscriptionSource(null);
  };

  const tabs: {
    id: PracticeTab;
    label: string;
    icon: typeof Headphones;
    accentClass: string;
    count?: number;
    done?: number;
  }[] = [
    { id: 'listening', label: 'Listening', icon: Headphones, accentClass: 'bg-[#6ec498]/22 text-[#e8fbf1] border-[#88d4ad]/55', count: lisList.length, done: completedExercises.listening.length },
    { id: 'reading', label: 'Reading', icon: BookOpen, accentClass: 'bg-[#78c8e8]/22 text-[#e6f7ff] border-[#78c8e8]/55', count: readList.length, done: completedExercises.reading.length },
    { id: 'writing', label: 'Writing', icon: PenLine, accentClass: 'bg-[#f2c14e]/22 text-[#fff5d6] border-[#f2c14e]/55', count: WRITING_PROMPTS.length, done: completedExercises.writing.length },
    { id: 'speaking', label: 'Speaking', icon: Mic, accentClass: 'bg-[#b7a0e8]/22 text-[#f1ecff] border-[#b7a0e8]/55', count: SPEAKING_PROMPTS.length, done: completedExercises.speaking.length },
    { id: 'conversation', label: 'Conversação', icon: MessageSquare, accentClass: 'bg-[#8f74d9]/28 text-white border-[#c4b0f8]/60' },
  ];

  return (
    <div className="max-w-5xl mx-auto px-3.5 sm:px-6 py-5 sm:py-10 space-y-5 sm:space-y-6 animate-stage-enter">
      <div className="surface-stage rounded-3xl p-4 sm:p-9 min-h-[520px]">
        <div className="space-y-4 mb-6">
          <div>
            <p className="text-xs font-medium text-[#88d4ad] mb-1">
              Prática inteligente em inglês americano · Seu nível: {level}
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[var(--ink-primary)] hero-text-shadow">
              Ouvir, ler, escrever, falar e conversar
            </h1>
          </div>

          <div
            className="surface-well flex w-full sm:w-fit max-w-full items-center gap-1.5 p-1 rounded-xl overflow-x-auto"
            role="tablist"
            aria-label="Habilidades de inglês"
          >
            {tabs.map((t) => {
              const Icon = t.icon;
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    playUiCue('nav', soundEffects);
                    setTab(t.id);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all duration-150 whitespace-nowrap shrink-0 border ${
                    active
                      ? t.accentClass
                      : 'border-transparent text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-white/8'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.label}</span>
                  {typeof t.done === 'number' && typeof t.count === 'number' && (
                    <span className="text-[11px] opacity-75 tabular-nums">
                      {t.done}/{t.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Bilingual translation toggle bar (useful at higher levels or when 'hint' mode is chosen) */}
        {!defaultTranslationsOpen && (
          <div className="flex justify-end mb-4">
            <button
              type="button"
              onClick={() => setTranslationsRevealed((v) => !v)}
              className="glass-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium"
            >
              <Languages className="w-3.5 h-3.5 text-[#88d4ad]" aria-hidden="true" />
              <span>{translationsRevealed ? 'Ocultar traduções de apoio' : 'Mostrar tradução de apoio'}</span>
            </button>
          </div>
        )}

        {/* LISTENING */}
        {tab === 'listening' && (
          <div className="space-y-5">
            {/* Dynamic AI exercise generator bar */}
            <div className="surface-well rounded-2xl p-3.5 flex flex-wrap items-center gap-2.5 border border-[#88d4ad]/25">
              <Sparkles className="w-4 h-4 text-[#f7d87c] shrink-0" aria-hidden="true" />
              <input
                type="text"
                value={aiTheme}
                onChange={(e) => setAiTheme(e.target.value)}
                placeholder="Tema opcional (ex.: trabalho, viagem, cafeteria)..."
                className="glass-input flex-1 min-w-[180px] px-3 py-2 rounded-lg text-xs"
              />
              <select
                aria-label="Tipo de exercício de Listening"
                value={lisGenType}
                onChange={(e) =>
                  setLisGenType(e.target.value === 'dictation' ? 'dictation' : 'comprehension')
                }
                className="glass-input px-2.5 py-2 rounded-lg text-xs font-medium"
              >
                <option value="comprehension" className="bg-[#121c17]">Compreensão</option>
                <option value="dictation" className="bg-[#121c17]">Ditado</option>
              </select>
              <button
                type="button"
                disabled={isGeneratingLis}
                onClick={() => void handleGenerateListening()}
                className="glass-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap disabled:opacity-60"
              >
                {isGeneratingLis ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Gerando...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Gerar novo ({level})</span>
                  </>
                )}
              </button>
            </div>
            {lisGenError && (
              <p className="text-xs text-[#ffb3ab] px-1">{lisGenError}</p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--ink-muted)] tabular-nums">
              <span>
                Exercício {lisIndex + 1} de {lisList.length} · Nível {currentLis.level} ·{' '}
                {currentLis.type === 'dictation' ? 'Ditado' : 'Compreensão'}
                {currentLis.id.startsWith('ai-lis-') ? ' · Gerado agora' : ''}
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {lisList.map((ex, i) => (
                  <button
                    key={ex.id}
                    type="button"
                    onClick={() => resetListening(i)}
                    className={`px-2 py-1 rounded-md text-xs transition-colors ${
                      i === lisIndex
                        ? 'bg-[#3d7e5e] text-white font-semibold border border-[#88d4ad]/45'
                        : 'text-[var(--ink-muted)] hover:bg-white/10'
                    }`}
                  >
                    {ex.id.startsWith('ai-lis-') ? `IA ${ex.level}` : ex.level}
                  </button>
                ))}
              </div>
            </div>

            <div className="surface-well rounded-2xl p-6 text-center space-y-2">
              <h2 className="text-lg font-semibold text-[var(--ink-primary)]">
                {currentLis.title}
              </h2>
              {currentLis.instructionPt && (
                <p className="text-xs sm:text-sm text-[#9ce0bd]">{currentLis.instructionPt}</p>
              )}
              <p className="text-base font-medium text-[var(--ink-primary)] pt-1">
                {currentLis.question}
              </p>
              {translationsRevealed && currentLis.questionPt && (
                <p className="text-xs sm:text-sm text-[var(--ink-muted)] italic">
                  {currentLis.questionPt}
                </p>
              )}

              <div className="pt-3">
                <AudioControls
                  onPlay={(override) => handlePlay(currentLis.audioText, override)}
                  onStop={handleStopAudio}
                  isSpeaking={isSpeaking}
                  speed={speed}
                  onSpeedChange={onSpeedChange}
                  label="Reproduzir áudio"
                />
              </div>
            </div>

            {currentLis.type === 'dictation' ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!lisResult) handleCheckListening(dictationInput);
                }}
                className="space-y-3"
              >
                <label htmlFor="listening-dictation" className="sr-only">
                  Digite o que você ouviu
                </label>
                <input
                  id="listening-dictation"
                  type="text"
                  disabled={Boolean(lisResult)}
                  value={dictationInput}
                  onChange={(e) => setDictationInput(e.target.value)}
                  placeholder="Digite a frase em inglês que você ouviu..."
                  className="glass-input w-full px-4 py-3.5 rounded-xl text-base font-mono"
                />
                {!lisResult && (
                  <button
                    type="submit"
                    className="glass-btn-primary inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold"
                  >
                    Verificar ditado
                  </button>
                )}
              </form>
            ) : (
              <div className="space-y-2.5">
                {currentLis.options?.map((opt) => {
                  const chosen = lisOption === opt;
                  const right = opt === currentLis.correctAnswer;
                  let cls = 'bg-white/7 border-white/15 text-[var(--ink-primary)] hover:bg-white/12 hover:border-[#6ec498]/55';
                  if (lisResult) {
                    if (right) {
                      cls = 'bg-[#6ec498]/20 border-[#6ec498]/70 text-[#e4f9ee]';
                    } else if (chosen) {
                      cls = 'bg-[#f08074]/18 border-[#f08074]/70 text-[#ffd8d3]';
                    } else {
                      cls = 'bg-white/4 border-white/8 text-[var(--ink-muted)] opacity-65';
                    }
                  }
                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={Boolean(lisResult)}
                      onClick={() => {
                        setLisOption(opt);
                        handleCheckListening(opt);
                      }}
                      className={`w-full text-left px-4 py-3.5 rounded-xl border text-sm font-medium flex items-center justify-between transition-colors disabled:cursor-default ${cls}`}
                    >
                      <span>{opt}</span>
                      {lisResult && right && <CheckCircle2 className="w-4 h-4 text-[#88d4ad]" />}
                      {lisResult && chosen && !right && <XCircle className="w-4 h-4 text-[#f08074]" />}
                    </button>
                  );
                })}
              </div>
            )}

            {lisResult && (
              <div className="surface-well rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="text-sm text-[var(--ink-secondary)]">
                  <p className={`font-semibold mb-0.5 ${lisResult.ok ? 'text-[#88d4ad]' : 'text-[#ffb3ab]'}`}>
                    {lisResult.ok ? 'Acertou!' : 'Quase lá!'}
                  </p>
                  <p>{lisResult.message}</p>
                  <p className="text-xs text-[var(--ink-muted)] mt-1">
                    Transcrição: “{currentLis.audioText}”
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => resetListening(lisIndex + 1)}
                  className="glass-btn-primary inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold whitespace-nowrap shrink-0"
                >
                  <span>Próximo áudio</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        )}

        {/* READING */}
        {tab === 'reading' && (
          <div className="space-y-5">
            {/* Dynamic AI reading generator bar */}
            <div className="surface-well rounded-2xl p-3.5 flex flex-wrap items-center gap-2.5 border border-[#78c8e8]/25">
              <Sparkles className="w-4 h-4 text-[#78c8e8] shrink-0" aria-hidden="true" />
              <input
                type="text"
                value={aiTheme}
                onChange={(e) => setAiTheme(e.target.value)}
                placeholder="Tema opcional para o texto (ex.: tecnologia, viagens, saúde)..."
                className="glass-input flex-1 min-w-[200px] px-3 py-2 rounded-lg text-xs"
              />
              <button
                type="button"
                disabled={isGeneratingRead}
                onClick={() => void handleGenerateReading()}
                className="glass-btn-sky inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap disabled:opacity-60"
              >
                {isGeneratingRead ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Gerando texto...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Gerar novo texto ({level})</span>
                  </>
                )}
              </button>
            </div>
            {readGenError && (
              <p className="text-xs text-[#ffb3ab] px-1">{readGenError}</p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--ink-muted)] tabular-nums">
              <span>
                Texto {readIndex + 1} de {readList.length} · Nível {currentRead.level}
                {currentRead.id.startsWith('ai-read-') ? ' · Gerado agora' : ''}
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {readList.map((p, i) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => resetReading(i)}
                    className={`px-2 py-1 rounded-md text-xs transition-colors ${
                      i === readIndex
                        ? 'bg-[#2c6d89] text-white font-semibold border border-[#78c8e8]/50'
                        : 'text-[var(--ink-muted)] hover:bg-white/10'
                    }`}
                  >
                    {p.id.startsWith('ai-read-') ? `IA ${p.level}` : p.level}
                  </button>
                ))}
              </div>
            </div>

            <div className="surface-well rounded-2xl p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
                <div>
                  <h2 className="font-display text-xl font-semibold text-[var(--ink-primary)]">
                    {currentRead.title}
                  </h2>
                  {translationsRevealed && currentRead.titlePt && (
                    <p className="text-xs text-[var(--ink-muted)] italic">{currentRead.titlePt}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => (isSpeaking ? handleStopAudio() : handlePlay(currentRead.text))}
                  className="glass-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium"
                >
                  <Volume2 className={`w-3.5 h-3.5 ${isSpeaking ? 'animate-pulse text-[#88d4ad]' : ''}`} aria-hidden="true" />
                  <span>{isSpeaking ? 'Parar leitura' : 'Ouvir texto'}</span>
                </button>
              </div>
              <p className="text-base leading-relaxed text-[var(--ink-primary)] mb-4">
                {currentRead.text}
              </p>
              <div className="pt-3 border-t border-white/10 text-xs text-[var(--ink-muted)] flex flex-wrap gap-x-4 gap-y-1">
                <strong className="text-[var(--ink-primary)]">Glossário:</strong>
                {currentRead.glossary.map((g) => (
                  <span key={g.en}>
                    <span className="font-medium text-[#88d4ad]">{g.en}</span> = {g.pt}
                  </span>
                ))}
              </div>
            </div>

            <div className="space-y-5">
              {currentRead.questions.map((q, qi) => (
                <div key={q.id} className="space-y-2">
                  <div>
                    <p className="text-sm sm:text-base font-semibold text-[var(--ink-primary)]">
                      {qi + 1}. {q.question}
                    </p>
                    {translationsRevealed && q.questionPt && (
                      <p className="text-xs text-[var(--ink-muted)] italic">{q.questionPt}</p>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {q.options.map((opt, oi) => {
                      const picked = readAnswers[q.id] === oi;
                      const isCorrect = oi === q.correctIndex;
                      let cls = 'bg-white/7 border-white/15 text-[var(--ink-primary)] hover:bg-white/12';
                      if (readSubmitted) {
                        if (isCorrect) {
                          cls = 'bg-[#6ec498]/20 border-[#6ec498]/70 text-[#e4f9ee]';
                        } else if (picked) {
                          cls = 'bg-[#f08074]/18 border-[#f08074]/70 text-[#ffd8d3]';
                        } else {
                          cls = 'bg-white/4 border-white/8 text-[var(--ink-muted)] opacity-65';
                        }
                      } else if (picked) {
                        cls = 'bg-[#6ec498]/18 border-[#88d4ad] text-white';
                      }

                      return (
                        <button
                          key={opt}
                          type="button"
                          disabled={readSubmitted}
                          onClick={() =>
                            setReadAnswers((prev) => ({ ...prev, [q.id]: oi }))
                          }
                          className={`text-left px-4 py-3 rounded-xl border text-sm font-medium transition-colors disabled:cursor-default ${cls}`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  {readSubmitted && (
                    <p className="text-xs text-[var(--ink-secondary)]">
                      {q.explanationPt}
                    </p>
                  )}
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 pt-3 border-t border-white/12">
              {!readSubmitted ? (
                <button
                  type="button"
                  disabled={Object.keys(readAnswers).length < currentRead.questions.length}
                  onClick={handleSubmitReading}
                  className="glass-btn-primary px-6 py-2.5 rounded-xl text-sm font-semibold disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  Conferir respostas
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => resetReading(readIndex + 1)}
                  className="glass-btn-primary inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-semibold"
                >
                  <span>Próximo texto</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* WRITING */}
        {tab === 'writing' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--ink-muted)] tabular-nums">
              <span>
                Proposta {writeIndex + 1} de {WRITING_PROMPTS.length} · Nível {currentWrite.level}
              </span>
              <div className="flex items-center gap-1.5">
                {WRITING_PROMPTS.map((w, i) => (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => resetWriting(i)}
                    className={`px-2 py-1 rounded-md text-xs transition-colors ${
                      i === writeIndex
                        ? 'bg-[#3d7e5e] text-white font-semibold border border-[#88d4ad]/45'
                        : 'text-[var(--ink-muted)] hover:bg-white/10'
                    }`}
                  >
                    {w.level}
                  </button>
                ))}
              </div>
            </div>

            <div className="surface-well rounded-2xl p-5">
              <h2 className="text-lg font-semibold text-[var(--ink-primary)] mb-1">
                {currentWrite.title}
              </h2>
              <p className="text-sm text-[var(--ink-secondary)] mb-3">
                {currentWrite.instructionPt}
              </p>
              <p className="font-display text-lg font-semibold text-[#88d4ad] mb-1">
                “{currentWrite.promptEn}”
              </p>
              {translationsRevealed && currentWrite.promptPt && (
                <p className="text-xs text-[var(--ink-muted)] italic mb-2">
                  {currentWrite.promptPt}
                </p>
              )}
              <p className="text-xs text-[var(--ink-muted)] pt-2 border-t border-white/10">
                <strong className="text-[var(--ink-primary)]">Dica:</strong> {currentWrite.grammarHintPt} · Meta mínima:{' '}
                {currentWrite.minWords} palavras.
              </p>
            </div>

            <div>
              <label htmlFor="writing-textarea" className="sr-only">
                Sua resposta em inglês
              </label>
              <textarea
                id="writing-textarea"
                rows={4}
                value={writingText}
                onChange={(e) => setWritingText(e.target.value)}
                placeholder="Write your answer in English here..."
                className="glass-input w-full p-4 rounded-xl text-base leading-relaxed resize-y"
              />
              <div className="flex flex-wrap items-center justify-between gap-3 mt-3">
                <span className="text-xs text-[var(--ink-muted)] tabular-nums">
                  {writingText.trim() ? writingText.trim().split(/\s+/).length : 0} palavras escritas
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={isEvaluatingWriting}
                    onClick={() => void handleCheckWritingAi()}
                    className="glass-btn-primary inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-sm font-semibold disabled:opacity-60"
                  >
                    {isEvaluatingWriting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Corrigindo...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" />
                        <span>Avaliar com tutor IA</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    disabled={isEvaluatingWriting}
                    onClick={handleCheckWritingLocal}
                    className="glass-btn px-3.5 py-2.5 rounded-xl text-xs font-medium"
                    title="Verificação rápida sem esperar o servidor"
                  >
                    Checagem rápida
                  </button>
                  <button
                    type="button"
                    onClick={() => resetWriting(writeIndex + 1)}
                    className="glass-btn inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-medium"
                  >
                    <span>Próxima</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>

            {writingAiError && (
              <div className="rounded-xl px-4 py-2.5 bg-[#f08074]/14 border border-[#f08074]/40 text-xs text-[#ffd2cc]">
                {writingAiError}
              </div>
            )}

            {writingAiEval && (
              <div className="surface-well rounded-2xl p-5 space-y-4 border border-[#88d4ad]/35 animate-phase-slide">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-[#88d4ad] inline-flex items-center gap-1 mb-0.5">
                      <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Correção detalhada do tutor IA</span>
                    </p>
                    <p className="text-sm font-semibold text-[var(--ink-primary)]">
                      {writingAiEval.summaryPt}
                    </p>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-xl text-sm font-bold tabular-nums border ${
                      writingAiEval.passed
                        ? 'bg-[#6ec498]/22 border-[#88d4ad]/55 text-[#b4ecd0]'
                        : 'bg-[#f2c14e]/20 border-[#f2c14e]/50 text-[#fde8a6]'
                    }`}
                  >
                    {writingAiEval.score}/100
                  </span>
                </div>

                {writingAiEval.strengthsPt.length > 0 && (
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-[#9ce0bd]">Pontos fortes</p>
                    <ul className="space-y-1 text-xs sm:text-sm text-[var(--ink-secondary)]">
                      {writingAiEval.strengthsPt.map((s) => (
                        <li key={s}>• {s}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {writingAiEval.corrections.length > 0 ? (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-[#fde8a6]">Ajustes sugeridos</p>
                    <div className="space-y-2">
                      {writingAiEval.corrections.map((c, idx) => (
                        <div
                          key={`${c.original}-${idx}`}
                          className="rounded-xl p-3 bg-white/5 border border-white/10 text-xs sm:text-sm space-y-1"
                        >
                          <p className="font-mono">
                            <span className="line-through text-[#ffb3ab]">{c.original}</span>{' '}
                            <span className="text-[var(--ink-muted)]">→</span>{' '}
                            <span className="text-[#9ce0bd] font-semibold">{c.suggestion}</span>
                          </p>
                          <p className="text-xs text-[var(--ink-secondary)]">{c.reasonPt}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p className="text-xs sm:text-sm text-[#9ce0bd] font-medium">
                    Nenhum erro gramatical ou de vocabulário encontrado na sua frase!
                  </p>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-3 border-t border-white/10">
                  <div className="rounded-xl p-3.5 bg-white/5 border border-white/10">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-[11px] font-semibold text-[var(--ink-muted)]">
                        Sua frase corrigida
                      </span>
                      <button
                        type="button"
                        onClick={() => handlePlay(writingAiEval.correctedText)}
                        className="p-1 rounded-md bg-white/10 hover:bg-white/20 text-[#9ce0bd]"
                        aria-label="Ouvir frase corrigida"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="text-sm text-[var(--ink-primary)] font-medium">
                      {writingAiEval.correctedText}
                    </p>
                  </div>

                  {writingAiEval.naturalAlternativeEn && (
                    <div className="rounded-xl p-3.5 bg-[#6ec498]/10 border border-[#88d4ad]/30">
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-[11px] font-semibold text-[#9ce0bd]">
                          Como um americano diria naturalmente
                        </span>
                        <button
                          type="button"
                          onClick={() => handlePlay(writingAiEval.naturalAlternativeEn)}
                          className="p-1 rounded-md bg-white/10 hover:bg-white/20 text-[#9ce0bd]"
                          aria-label="Ouvir alternativa natural"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <p className="text-sm text-white font-medium">
                        {writingAiEval.naturalAlternativeEn}
                      </p>
                      {writingAiEval.naturalAlternativePt && (
                        <p className="text-xs text-[var(--ink-muted)] mt-1 italic">
                          {writingAiEval.naturalAlternativePt}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            {writingEval && !writingAiEval && (
              <div className="surface-well rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-[var(--ink-primary)]">
                    {writingEval.passed ? 'Boa construção em inglês!' : 'Continue refinando sua frase'}
                  </p>
                  <span className="text-sm font-semibold text-[#88d4ad] tabular-nums">
                    Nota estimada: {writingEval.score}/100
                  </span>
                </div>
                <ul className="space-y-1 text-sm text-[var(--ink-secondary)]">
                  {writingEval.feedbackPt.map((fb) => (
                    <li key={fb}>• {fb}</li>
                  ))}
                </ul>
                <div className="pt-3 border-t border-white/10 text-sm">
                  <p className="font-medium text-[var(--ink-primary)]">
                    Exemplo de referência: “{currentWrite.sampleAnswer}”
                  </p>
                  <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                    {currentWrite.sampleTranslationPt}
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* SPEAKING */}
        {tab === 'speaking' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--ink-muted)] tabular-nums">
              <span>
                Frase {speakIndex + 1} de {SPEAKING_PROMPTS.length} · Nível {currentSpeak.level} ·{' '}
                {currentSpeak.category}
              </span>
              <div className="flex items-center gap-1.5">
                {SPEAKING_PROMPTS.map((sp, i) => (
                  <button
                    key={sp.id}
                    type="button"
                    onClick={() => resetSpeaking(i)}
                    className={`px-2 py-1 rounded-md text-xs transition-colors ${
                      i === speakIndex
                        ? 'bg-[#3d7e5e] text-white font-semibold border border-[#88d4ad]/45'
                        : 'text-[var(--ink-muted)] hover:bg-white/10'
                    }`}
                  >
                    {sp.level}
                  </button>
                ))}
              </div>
            </div>

            {!speechSupported && !recorderSupported && (
              <div className="glass-chip-warn rounded-2xl p-4 text-sm">
                Seu navegador não oferece captura de voz nesta janela. Você ainda pode ouvir o modelo
                abaixo e repetir em voz alta.
              </div>
            )}

            <div className="surface-well rounded-2xl p-6 text-center space-y-3">
              <p className="text-xs text-[var(--ink-muted)] font-mono">
                {currentSpeak.ipa}
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[var(--ink-primary)] hero-text-shadow">
                “{currentSpeak.phrase}”
              </h2>
              {translationsRevealed && (
                <p className="text-sm text-[#88d4ad]">
                  {currentSpeak.translationPt}
                </p>
              )}
              <p className="text-xs text-[var(--ink-secondary)]">
                <strong>Foco:</strong> {currentSpeak.focusTipPt}
              </p>

              <div className="pt-2">
                <AudioControls
                  onPlay={(override) => handlePlay(currentSpeak.phrase, override)}
                  onStop={handleStopAudio}
                  isSpeaking={isSpeaking}
                  speed={speed}
                  onSpeedChange={onSpeedChange}
                  label="Ouvir modelo"
                />
              </div>
            </div>

            <div className="flex flex-col items-center gap-3">
              <div className="flex flex-wrap items-center justify-center gap-3">
                {(recorderSupported || speechSupported) && (
                  <button
                    type="button"
                    disabled={isTranscribing}
                    onClick={() => void handleToggleRecord()}
                    className={`inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold transition-all disabled:opacity-70 ${
                      isRecording
                        ? 'bg-[#c44c3e] text-white border border-white/30 shadow-[0_0_20px_-6px_rgba(240,128,116,0.75)]'
                        : 'glass-btn-primary'
                    }`}
                  >
                    {isTranscribing ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                        <span>Transcrevendo sua fala...</span>
                      </>
                    ) : (
                      <>
                        <Mic className={`w-4 h-4 ${isRecording ? 'animate-pulse' : ''}`} aria-hidden="true" />
                        <span>
                          {isRecording ? 'Parar e analisar fala' : 'Falar e comparar'}
                        </span>
                      </>
                    )}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => resetSpeaking(speakIndex + 1)}
                  className="glass-btn inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-medium"
                >
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                  <span>Próxima frase</span>
                </button>
              </div>

              {isRecording && (
                <div className="w-full max-w-xs space-y-1.5 text-center">
                  <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden border border-white/12">
                    <div
                      className="h-full bg-gradient-to-r from-[#6ec498] via-[#88d4ad] to-[#f2c14e] transition-all duration-75"
                      style={{ width: `${Math.max(4, Math.round(micLevel * 100))}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-[var(--ink-secondary)]">
                    {liveInterim
                      ? `Ouvindo: “${liveInterim}”`
                      : micLevel > 0.08
                        ? 'Microfone captando sua voz com clareza — clique para analisar quando terminar.'
                        : 'Fale normalmente em inglês americano e clique em “Parar e analisar fala” ao terminar.'}
                  </p>
                </div>
              )}

              {!isRecording && !isTranscribing && recorderSupported && (
                <p className="text-[11px] text-[var(--ink-muted)] inline-flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-[#f7d87c]" aria-hidden="true" />
                  <span>Transcrição inteligente com ganho automático de microfone</span>
                </p>
              )}
            </div>

            {speechError && (
              <p className="text-sm text-center text-[#ffb3ab]">{speechError}</p>
            )}

            {speechComparison && (
              <div className="surface-well rounded-2xl p-5 space-y-4 animate-phase-slide">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[var(--ink-primary)]">
                    Reconhecido: “{spokenTranscript}”
                  </span>
                  <div className="flex items-center gap-2">
                    {transcriptionSource === 'ai' && (
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-[#8f74d9]/22 border border-[#b7a0e8]/40 text-[#e4dcff]">
                        Transcrição IA
                      </span>
                    )}
                    <span
                      className={`text-sm font-semibold tabular-nums ${
                        speechComparison.passed ? 'text-[#88d4ad]' : 'text-[#fde8a6]'
                      }`}
                    >
                      {speechComparison.similarityPercent}% de correspondência
                    </span>
                  </div>
                </div>

                {/* Word-by-word pronunciation matrix */}
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                  {speechComparison.wordDiffs.map((wd, idx) => {
                    const cls =
                      wd.status === 'exact'
                        ? 'bg-[#6ec498]/15 border-[#88d4ad]/45 text-[#d8f7e6]'
                        : wd.status === 'close'
                          ? 'bg-[#f2c14e]/15 border-[#f2c14e]/45 text-[#fff0c2]'
                          : 'bg-[#f08074]/14 border-[#f08074]/45 text-[#ffd5cf]';
                    const statusLabel =
                      wd.status === 'exact'
                        ? 'Exato'
                        : wd.status === 'close'
                          ? 'Quase'
                          : 'Reforçar';
                    return (
                      <div
                        key={`${wd.word}-${idx}`}
                        className={`rounded-xl border px-3 py-2 flex flex-col gap-0.5 ${cls}`}
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="font-mono text-sm font-semibold truncate">{wd.word}</span>
                          <span className="text-[10px] font-semibold opacity-85 shrink-0">
                            {statusLabel}
                          </span>
                        </div>
                        {wd.status === 'close' && wd.heard && (
                          <span className="text-[10px] opacity-80 truncate">
                            ouvido: “{wd.heard}”
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Targeted pronunciation tips for close/missing words */}
                {speechComparison.wordDiffs.some((wd) => wd.status !== 'exact' && wd.tipPt) && (
                  <div className="rounded-xl p-3.5 bg-white/5 border border-white/10 space-y-1.5">
                    <p className="text-xs font-semibold text-[#fde8a6]">
                      Dicas de pronúncia para ajustar
                    </p>
                    <ul className="space-y-1 text-xs text-[var(--ink-secondary)]">
                      {speechComparison.wordDiffs
                        .filter((wd) => wd.status !== 'exact' && wd.tipPt)
                        .slice(0, 3)
                        .map((wd, idx) => (
                          <li key={`tip-${wd.word}-${idx}`}>
                            <strong className="font-mono text-white">{wd.word}:</strong> {wd.tipPt}
                          </li>
                        ))}
                    </ul>
                  </div>
                )}

                <p className="text-sm text-[var(--ink-secondary)]">
                  {speechComparison.feedbackPt}
                </p>
              </div>
            )}
          </div>
        )}

        {/* GUIDED CONVERSATION */}
        {tab === 'conversation' && (
          <ConversationPracticePanel
            level={level}
            speed={speed}
            useNeuralVoice={useNeuralVoice}
            soundEffects={soundEffects}
            showTranslationsDefault={defaultTranslationsOpen}
            onPracticeTurn={(passed) =>
              onRecordSkillAttempt(
                'speaking',
                `conv-${Date.now()}`,
                passed,
                passed ? 95 : 75
              )
            }
          />
        )}
      </div>
    </div>
  );
}
