import { useState, useRef, useEffect } from 'react';
import { Volume2, Mic, ArrowRight, CheckCircle2, XCircle, RotateCcw, SkipForward } from 'lucide-react';
import {
  DIAGNOSTIC_SPEAKING_ITEM,
  computeDiagnosticResult,
  createAdaptiveDiagnosticState,
  isFillAnswerCorrect,
  recordDiagnosticAnswer,
  selectNextDiagnosticQuestion,
  type AdaptiveDiagnosticState,
} from '../engine/diagnostic';
import { speakEnglish, stopAllSpeech } from '../engine/audio';
import {
  compareSpokenPhrase,
  isSpeechRecognitionSupported,
  startEnglishSpeechRecognition,
  type RecognitionHandle,
} from '../engine/speechEval';
import {
  getCefrLabelPt,
  type DiagnosticQuestion,
  type DiagnosticResult,
  type DiagnosticSkill,
  type SpeechSpeed,
} from '../engine/types';

interface DiagnosticViewProps {
  speed: SpeechSpeed;
  onSpeedChange: (speed: SpeechSpeed) => void;
  onComplete: (result: DiagnosticResult) => void;
  canCancel?: boolean;
  onCancel?: () => void;
}

type DiagnosticPhase = 'intro' | 'questions' | 'speaking' | 'result';

const SKILL_LABEL_PT: Record<DiagnosticSkill, string> = {
  vocabulary: 'Vocabulário',
  grammar: 'Gramática',
  reading: 'Leitura',
  listening: 'Audição',
  speaking: 'Pronúncia',
};

export function DiagnosticView({
  speed,
  onSpeedChange,
  onComplete,
  canCancel = false,
  onCancel,
}: DiagnosticViewProps) {
  const [phase, setPhase] = useState<DiagnosticPhase>('intro');
  const [adaptive, setAdaptive] = useState<AdaptiveDiagnosticState>(() =>
    createAdaptiveDiagnosticState()
  );
  const [currentQuestion, setCurrentQuestion] = useState<DiagnosticQuestion | null>(null);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [fillInput, setFillInput] = useState('');
  const [fillAnswered, setFillAnswered] = useState<{ submitted: boolean; correct: boolean } | null>(null);
  const [isSpeakingAudio, setIsSpeakingAudio] = useState(false);

  // Speaking step state
  const [speechSupported] = useState(() => isSpeechRecognitionSupported());
  const [isRecording, setIsRecording] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [speechError, setSpeechError] = useState<string | null>(null);
  const [speechScore, setSpeechScore] = useState<number | null>(null);
  const [speechFeedback, setSpeechFeedback] = useState<string | null>(null);
  const [speakingResult, setSpeakingResult] = useState<{ tested: boolean; correct: boolean }>({
    tested: false,
    correct: false,
  });

  const [finalResult, setFinalResult] = useState<DiagnosticResult | null>(null);
  const recRef = useRef<RecognitionHandle | null>(null);

  useEffect(() => {
    return () => {
      stopAllSpeech();
      recRef.current?.stop();
    };
  }, []);

  const startTest = () => {
    const fresh = createAdaptiveDiagnosticState();
    const first = selectNextDiagnosticQuestion(fresh);
    setAdaptive(fresh);
    setCurrentQuestion(first);
    setSelectedOption(null);
    setFillInput('');
    setFillAnswered(null);
    setSpeakingResult({ tested: false, correct: false });
    setSpeechScore(null);
    setTranscript('');
    setSpeechError(null);
    setSpeechFeedback(null);
    setPhase('questions');
  };

  const handlePlayAudio = (text: string, overrideSpeed?: SpeechSpeed) => {
    speakEnglish(text, {
      accent: 'en-US',
      speed: overrideSpeed ?? speed,
      onStart: () => setIsSpeakingAudio(true),
      onEnd: () => setIsSpeakingAudio(false),
    });
  };

  const handleSelectOption = (index: number) => {
    if (selectedOption !== null || !currentQuestion) return;
    setSelectedOption(index);
  };

  const handleFillSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentQuestion || fillAnswered) return;
    if (!fillInput.trim()) return;
    const correct = isFillAnswerCorrect(currentQuestion, fillInput);
    setFillAnswered({ submitted: true, correct });
  };

  const handleNextQuestion = () => {
    if (!currentQuestion) return;
    const isFill = currentQuestion.type === 'fill';
    if (isFill && !fillAnswered) return;
    if (!isFill && selectedOption === null) return;

    stopAllSpeech();
    const isCorrect = isFill
      ? Boolean(fillAnswered?.correct)
      : selectedOption === currentQuestion.correctIndex;
    const updated = recordDiagnosticAnswer(adaptive, currentQuestion, isCorrect);
    setAdaptive(updated);
    setSelectedOption(null);
    setFillInput('');
    setFillAnswered(null);

    const nextQ = selectNextDiagnosticQuestion(updated);
    if (nextQ) {
      setCurrentQuestion(nextQ);
    } else {
      setPhase('speaking');
    }
  };

  const handleStartRecording = () => {
    if (isRecording) {
      recRef.current?.stop();
      setIsRecording(false);
      return;
    }
    setSpeechError(null);
    setSpeechFeedback(null);
    setTranscript('');
    setIsRecording(true);

    recRef.current = startEnglishSpeechRecognition({
      lang: 'en-US',
      onResult: (text) => {
        setTranscript(text);
        const target = DIAGNOSTIC_SPEAKING_ITEM.targetSpeech ?? '';
        const comparison = compareSpokenPhrase(target, text);
        setSpeechScore(comparison.similarityPercent);
        setSpeechFeedback(comparison.feedbackPt);
        setSpeakingResult({ tested: true, correct: comparison.passed });
      },
      onError: (msg) => {
        setSpeechError(msg);
        setIsRecording(false);
      },
      onEnd: () => {
        setIsRecording(false);
      },
    });
  };

  const finishDiagnostic = (spoken: { tested: boolean; correct: boolean }) => {
    stopAllSpeech();
    recRef.current?.stop();
    const result = computeDiagnosticResult(adaptive, spoken);
    setFinalResult(result);
    setPhase('result');
  };

  if (phase === 'intro') {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 sm:py-16 animate-stage-enter">
        <section className="surface-stage rounded-3xl p-7 sm:p-12 min-h-[420px] flex flex-col justify-center">
          <p className="text-xs sm:text-sm font-medium tracking-wide text-[#88d4ad] mb-3">
            Teste de nivelamento inicial · 8 perguntas adaptativas
          </p>
          <h1
            className="font-display text-3xl sm:text-5xl font-semibold text-[var(--ink-primary)] leading-tight mb-5 hero-text-shadow"
            style={{ textWrap: 'balance' }}
          >
            Vamos descobrir seu nível exato de inglês
          </h1>
          <p className="text-base sm:text-lg text-[var(--ink-secondary)] leading-relaxed mb-7 max-w-2xl">
            As perguntas e instruções aparecem em português para você entender tudo com clareza,
            enquanto as frases, textos e áudios avaliados ficam em inglês. Misturamos múltipla
            escolha, digitação e pronúncia opcional — ajustando a dificuldade às suas respostas.
          </p>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-x-4 gap-y-1.5 text-sm text-[var(--ink-muted)] mb-8 pb-6 border-b border-white/12">
            <span className="whitespace-nowrap">Escala A1 a C2</span>
            <span aria-hidden="true" className="hidden sm:inline">·</span>
            <span className="whitespace-nowrap">~3 minutos</span>
            <span aria-hidden="true" className="hidden sm:inline">·</span>
            <span className="whitespace-nowrap">Somente no primeiro acesso</span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <button
              type="button"
              onClick={startTest}
              className="glass-btn-primary inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold whitespace-nowrap shrink-0"
            >
              <span>Começar diagnóstico</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>

            <div className="flex items-center gap-4">
              {canCancel && onCancel && (
                <button
                  type="button"
                  onClick={onCancel}
                  className="text-sm font-medium text-[var(--ink-muted)] hover:text-[var(--ink-primary)] transition-colors whitespace-nowrap"
                >
                  Voltar
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  onComplete({
                    completedAt: Date.now(),
                    level: 'A1',
                    scorePercent: 0,
                    breakdown: {
                      vocabulary: { asked: 0, correct: 0 },
                      grammar: { asked: 0, correct: 0 },
                      reading: { asked: 0, correct: 0 },
                      listening: { asked: 0, correct: 0 },
                      speaking: { asked: 0, correct: 0 },
                    },
                    speakingSkipped: true,
                  })
                }
                className="text-sm font-medium text-[var(--ink-secondary)] underline underline-offset-4 hover:text-white transition-colors whitespace-nowrap"
              >
                Começar do A1 (iniciante)
              </button>
            </div>
          </div>
        </section>
      </div>
    );
  }

  if (phase === 'questions' && currentQuestion) {
    const isFill = currentQuestion.type === 'fill';
    const isAnswered = isFill ? Boolean(fillAnswered) : selectedOption !== null;
    const isCorrect = isFill
      ? Boolean(fillAnswered?.correct)
      : selectedOption === currentQuestion.correctIndex;

    const progressPct = Math.round(
      ((adaptive.answers.length + (isAnswered ? 1 : 0)) / (adaptive.maxQuestions + 1)) * 100
    );

    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-12 animate-stage-enter">
        <section className="surface-stage rounded-3xl p-7 sm:p-10 min-h-[500px] flex flex-col justify-between">
          <div>
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm text-[var(--ink-muted)] mb-3 tabular-nums">
            <span>
              Pergunta {adaptive.answers.length + 1} de {adaptive.maxQuestions} ·{' '}
              {SKILL_LABEL_PT[currentQuestion.skill]}
              {isFill ? ' · Digitação' : ''}
            </span>
            <span className="glass-chip-accent px-3 py-0.5 rounded-full text-xs font-medium">
              Nível {currentQuestion.level}
            </span>
          </div>

          <div className="w-full h-2 rounded-full bg-white/12 overflow-hidden mb-7">
            <div
              className="h-full bg-[#6ec498] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          {/* Primary question clearly in Portuguese */}
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[var(--ink-primary)] leading-snug mb-5">
            {currentQuestion.instructionPt}
          </h2>

          {currentQuestion.passage && (
            <div className="surface-well rounded-2xl p-5 sm:p-6 mb-5 space-y-2.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                Texto em inglês
              </p>
              <p className="text-base sm:text-lg leading-relaxed text-[var(--ink-primary)]">
                {currentQuestion.passage}
              </p>
              {currentQuestion.passagePt && (
                <p className="text-sm leading-relaxed text-[var(--ink-muted)] pt-2.5 border-t border-white/10">
                  <strong className="text-[var(--ink-secondary)]">Apoio em português:</strong>{' '}
                  {currentQuestion.passagePt}
                </p>
              )}
            </div>
          )}

          {currentQuestion.audioText && (
            <div className="surface-well rounded-2xl p-5 sm:p-6 mb-5 flex flex-wrap items-center justify-between gap-4">
              <p className="text-sm text-[var(--ink-secondary)]">
                Ouça a frase em inglês quantas vezes precisar antes de responder.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handlePlayAudio(currentQuestion.audioText!)}
                  className="glass-btn-primary inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold whitespace-nowrap shrink-0"
                >
                  <Volume2 className="w-4 h-4" aria-hidden="true" />
                  <span>{isSpeakingAudio ? 'Ouvindo...' : 'Ouvir áudio'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handlePlayAudio(currentQuestion.audioText!, 'slow')}
                  className="glass-btn inline-flex items-center gap-1.5 px-3 py-2.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Lento</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSpeedChange(speed === 'normal' ? 'slow' : 'normal')}
                  className="glass-btn px-3 py-2.5 rounded-lg text-xs font-medium"
                >
                  {speed === 'normal' ? '1×' : '0.65×'}
                </button>
                <span className="text-xs text-[var(--ink-muted)] pl-1 whitespace-nowrap">
                  Inglês americano
                </span>
              </div>
            </div>
          )}

          {/* Highlighted English sentence / stimulus being tested */}
          <div className="surface-well rounded-2xl p-5 sm:p-6 mb-6 space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
              Em inglês
            </p>
            <p className="text-lg sm:text-xl font-semibold text-[var(--ink-primary)] leading-snug">
              {currentQuestion.prompt}
            </p>
            {currentQuestion.translationPt && (
              <p className="text-sm sm:text-base text-[#9ce0bd] pt-2 border-t border-white/10">
                <strong className="text-[var(--ink-secondary)] font-medium">Tradução:</strong>{' '}
                {currentQuestion.translationPt}
              </p>
            )}
          </div>

          {isFill ? (
            <form onSubmit={handleFillSubmit} className="space-y-3 mb-6">
              <label htmlFor="diag-fill-input" className="sr-only">
                Digite sua resposta em inglês
              </label>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  id="diag-fill-input"
                  type="text"
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  disabled={isAnswered}
                  value={fillInput}
                  onChange={(e) => setFillInput(e.target.value)}
                  placeholder={currentQuestion.placeholderEn ?? 'Digite em inglês...'}
                  className="glass-input flex-1 px-4 py-3.5 rounded-xl text-base font-mono"
                />
                {!isAnswered && (
                  <button
                    type="submit"
                    className="glass-btn-primary px-6 py-3 rounded-xl text-sm font-semibold whitespace-nowrap"
                  >
                    Verificar
                  </button>
                )}
              </div>
            </form>
          ) : (
            <div className="space-y-2.5 mb-6">
              {currentQuestion.options?.map((option, idx) => {
                const isChosen = selectedOption === idx;
                const isRightOpt = idx === currentQuestion.correctIndex;
                let styleClass =
                  'bg-white/7 border-white/15 text-[var(--ink-primary)] hover:bg-white/12 hover:border-[#6ec498]/55';

                if (isAnswered) {
                  if (isRightOpt) {
                    styleClass = 'bg-[#6ec498]/20 border-[#6ec498]/70 text-[#e4f9ee]';
                  } else if (isChosen) {
                    styleClass = 'bg-[#f08074]/18 border-[#f08074]/70 text-[#ffd8d3]';
                  } else {
                    styleClass = 'bg-white/4 border-white/8 text-[var(--ink-muted)] opacity-65';
                  }
                }

                return (
                  <button
                    key={option}
                    type="button"
                    disabled={isAnswered}
                    onClick={() => handleSelectOption(idx)}
                    className={`w-full text-left px-4 py-3.5 rounded-xl border text-sm sm:text-base font-medium transition-colors flex items-center justify-between gap-3 disabled:cursor-default ${styleClass}`}
                  >
                    <span>{option}</span>
                    {isAnswered && isRightOpt && (
                      <CheckCircle2 className="w-4 h-4 shrink-0 text-[#88d4ad]" />
                    )}
                    {isAnswered && isChosen && !isRightOpt && (
                      <XCircle className="w-4 h-4 shrink-0 text-[#f08074]" />
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {isAnswered && (
            <div className="surface-well rounded-2xl p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="text-sm sm:text-base text-[var(--ink-secondary)]">
                <span className={`font-semibold ${isCorrect ? 'text-[#88d4ad]' : 'text-[#ffb3ab]'}`}>
                  {isCorrect ? 'Resposta correta. ' : 'Quase lá. '}
                </span>
                {isFill && !isCorrect && currentQuestion.acceptedAnswers?.[0] && (
                  <span>Esperado: “{currentQuestion.acceptedAnswers[0]}”. </span>
                )}
                {currentQuestion.explanationPt}
              </div>
              <button
                type="button"
                onClick={handleNextQuestion}
                className="glass-btn-primary inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-lg text-sm font-semibold whitespace-nowrap shrink-0"
              >
                <span>Próxima</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          )}
          </div>
        </section>
      </div>
    );
  }

  if (phase === 'speaking') {
    const targetPhrase = DIAGNOSTIC_SPEAKING_ITEM.targetSpeech ?? '';

    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-12 animate-stage-enter">
        <section className="surface-stage rounded-3xl p-7 sm:p-10">
          <p className="text-xs font-medium text-[#88d4ad] mb-2">
            Etapa final opcional · Pronúncia
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[var(--ink-primary)] mb-3">
            Leia esta frase em voz alta
          </h2>
          <p className="text-sm text-[var(--ink-secondary)] mb-6">
            {speechSupported
              ? 'Use o microfone para receber uma estimativa inicial. O reconhecimento nativo do navegador é uma referência aproximada.'
              : 'Seu navegador não oferece reconhecimento de voz nativo nesta sessão. Você pode ouvir o modelo e concluir o diagnóstico normalmente.'}
          </p>

          <div className="surface-well rounded-2xl p-5 mb-6 text-center space-y-2">
            <p className="font-display text-xl sm:text-2xl font-semibold text-[var(--ink-primary)]">
              “{targetPhrase}”
            </p>
            <p className="text-sm text-[var(--ink-muted)] italic">
              {DIAGNOSTIC_SPEAKING_ITEM.translationPt}
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => handlePlayAudio(targetPhrase)}
                className="glass-btn inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium"
              >
                <Volume2 className="w-4 h-4" aria-hidden="true" />
                <span>Ouvir modelo</span>
              </button>
            </div>
          </div>

          {speechSupported && (
            <div className="flex flex-col items-center gap-3 mb-6">
              <button
                type="button"
                onClick={handleStartRecording}
                className={`inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold transition-colors ${
                  isRecording
                    ? 'bg-[#c44c3e] text-white border border-white/25'
                    : 'glass-btn-primary'
                }`}
              >
                <Mic className="w-4 h-4" aria-hidden="true" />
                <span>{isRecording ? 'Ouvindo... clique para parar' : 'Falar agora'}</span>
              </button>

              {transcript && (
                <div className="w-full surface-well rounded-2xl p-4 text-sm text-[var(--ink-secondary)]">
                  <p className="mb-1">
                    <strong>Você disse:</strong> “{transcript}”
                  </p>
                  {speechScore !== null && (
                    <p className="mb-1 tabular-nums">
                      <strong>Correspondência estimada:</strong> {speechScore}%
                    </p>
                  )}
                  {speechFeedback && <p className="text-[var(--ink-muted)]">{speechFeedback}</p>}
                </div>
              )}

              {speechError && (
                <p className="text-sm text-[#ffb3ab] text-center">{speechError}</p>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-3 pt-4 border-t border-white/12">
            <button
              type="button"
              onClick={() => finishDiagnostic({ tested: false, correct: false })}
              className="glass-btn inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-sm font-medium"
            >
              <SkipForward className="w-4 h-4" aria-hidden="true" />
              <span>Pular pronúncia</span>
            </button>
            <button
              type="button"
              onClick={() => finishDiagnostic(speakingResult)}
              className="glass-btn-primary inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold"
            >
              <span>Ver meu nível</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </section>
      </div>
    );
  }

  if (phase === 'result' && finalResult) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-12 animate-stage-enter">
        <section className="surface-stage rounded-3xl p-7 sm:p-12">
          <p className="text-xs font-medium text-[#88d4ad] mb-2">
            Diagnóstico concluído
          </p>
          <div className="flex flex-wrap items-baseline gap-4 mb-4">
            <h1 className="font-display text-5xl sm:text-6xl font-semibold text-[var(--ink-primary)] tabular-nums hero-text-shadow">
              {finalResult.level}
            </h1>
            <span className="text-xl text-[var(--ink-secondary)]">
              {getCefrLabelPt(finalResult.level)} · {finalResult.scorePercent}% de acerto
            </span>
          </div>

          <p className="text-sm sm:text-base text-[var(--ink-secondary)] mb-7 leading-relaxed">
            Seu resultado foi salvo neste navegador e você não precisará repetir este teste ao
            voltar. A ordem dos módulos e a dificuldade dos exercícios já foram personalizadas para
            o nível <strong>{finalResult.level}</strong> — e você pode ajustar isso quando quiser.
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-8">
            {(['vocabulary', 'grammar', 'reading', 'listening'] as DiagnosticSkill[]).map((sk) => {
              const stat = finalResult.breakdown[sk];
              return (
                <div key={sk} className="surface-well rounded-2xl p-3.5">
                  <p className="text-xs text-[var(--ink-muted)] mb-1">
                    {SKILL_LABEL_PT[sk]}
                  </p>
                  <p className="text-lg font-semibold text-[var(--ink-primary)] tabular-nums">
                    {stat.asked > 0 ? `${stat.correct}/${stat.asked}` : '—'}
                  </p>
                </div>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => onComplete(finalResult)}
            className="glass-btn-primary inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold"
          >
            <span>Abrir meu plano personalizado</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </section>
      </div>
    );
  }

  return null;
}
