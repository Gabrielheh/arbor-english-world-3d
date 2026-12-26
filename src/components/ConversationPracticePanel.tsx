import { useState, useRef, useEffect } from 'react';
import {
  Mic,
  MicOff,
  Send,
  Volume2,
  Sparkles,
  RotateCcw,
  Loader2,
  MessageSquare,
} from 'lucide-react';
import { sendConversationTurn, transcribeAudioWithAi } from '../engine/aiClient';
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
import {
  isSpeechRecognitionSupported,
  startEnglishSpeechRecognition,
  type RecognitionHandle,
} from '../engine/speechEval';
import type { CEFRLevel, ConversationTurn, SpeechSpeed } from '../engine/types';

interface ConversationScenario {
  id: string;
  labelPt: string;
  promptEn: string;
  openingEn: string;
  openingPt: string;
  suggestionsEn: string[];
}

const SCENARIOS: ConversationScenario[] = [
  {
    id: 'cafe',
    labelPt: 'Cafeteria',
    promptEn: 'Ordering coffee and snacks at an American cafe',
    openingEn: 'Hi there! Welcome in. What can I get started for you today?',
    openingPt: 'Olá! Bem-vindo. O que posso preparar para você hoje?',
    suggestionsEn: [
      'Hi! Can I get a medium iced coffee, please?',
      'Hello, what kind of pastries do you have?',
    ],
  },
  {
    id: 'work',
    labelPt: 'Trabalho',
    promptEn: 'A casual morning check-in with an American coworker',
    openingEn: 'Hey! Good morning. How is your project coming along this week?',
    openingPt: 'Ei! Bom dia. Como está andando o seu projeto esta semana?',
    suggestionsEn: [
      'Good morning! It is going well, I am almost done.',
      'Pretty busy, I need to finish a report today.',
    ],
  },
  {
    id: 'airport',
    labelPt: 'Aeroporto',
    promptEn: 'Checking in for a flight at an American airport',
    openingEn: 'Hello! May I see your passport and where are you flying today?',
    openingPt: 'Olá! Posso ver seu passaporte? Para onde você vai viajar hoje?',
    suggestionsEn: [
      'Here is my passport. I am flying to Chicago.',
      'Good afternoon! I have a flight to New York.',
    ],
  },
  {
    id: 'interview',
    labelPt: 'Entrevista',
    promptEn: 'A friendly job interview in American English',
    openingEn: 'Thanks for coming in today. Could you tell me a little about yourself?',
    openingPt: 'Obrigado por vir hoje. Você poderia me contar um pouco sobre você?',
    suggestionsEn: [
      'Sure! I have been working with software for three years.',
      'Thank you! I enjoy learning new skills and solving problems.',
    ],
  },
  {
    id: 'hotel',
    labelPt: 'Hotel',
    promptEn: 'Checking into a hotel in the United States',
    openingEn: 'Good evening! Do you have a reservation under your name?',
    openingPt: 'Boa noite! Você tem uma reserva no seu nome?',
    suggestionsEn: [
      'Yes, I booked a room for three nights.',
      'Hi, yes. My reservation is under my last name.',
    ],
  },
  {
    id: 'supermarket',
    labelPt: 'Supermercado',
    promptEn: 'Asking for help finding items and checking out at an American grocery store',
    openingEn: 'Hi there! Can I help you find anything in the store today?',
    openingPt: 'Olá! Posso ajudar você a encontrar alguma coisa no mercado hoje?',
    suggestionsEn: [
      'Yes, please! Where can I find fresh fruit?',
      'Hi! Which aisle is the olive oil in?',
    ],
  },
  {
    id: 'pharmacy',
    labelPt: 'Farmácia / Médico',
    promptEn: 'Describing mild symptoms and asking for basic medicine at an American pharmacy',
    openingEn: 'Hello! How can I help you today? Are you looking for something specific?',
    openingPt: 'Olá! Como posso ajudar hoje? Você procura algum remédio específico?',
    suggestionsEn: [
      'Hi, I have a slight headache and a sore throat.',
      'Hello! Do you have anything for seasonal allergies?',
    ],
  },
  {
    id: 'restaurant',
    labelPt: 'Restaurante',
    promptEn: 'Ordering food and asking for the check at an American restaurant',
    openingEn: 'Welcome! Are you ready to order, or do you need a few more minutes?',
    openingPt: 'Bem-vindo! Já estão prontos para pedir ou precisam de mais alguns minutos?',
    suggestionsEn: [
      'I think I am ready! Could I have the grilled chicken salad?',
      'Could we have two more minutes and some water, please?',
    ],
  },
  {
    id: 'transit',
    labelPt: 'Transporte',
    promptEn: 'Talking with a rideshare driver or asking directions in an American city',
    openingEn: 'Hey! Just confirming, we are heading downtown to Main Street, right?',
    openingPt: 'Ei! Só confirmando, estamos indo para o centro na Main Street, certo?',
    suggestionsEn: [
      'Yes, that is right! How long will it take?',
      'Exactly! You can drop me off near the corner.',
    ],
  },
  {
    id: 'smalltalk',
    labelPt: 'Small talk',
    promptEn: 'Friendly casual conversation with a new American neighbor or colleague',
    openingEn: 'Hey! Nice weather today, right? Do you have any fun plans for the weekend?',
    openingPt: 'Ei! O tempo está ótimo hoje, né? Tem algum plano legal para o fim de semana?',
    suggestionsEn: [
      'Yeah, it is super nice! I might go to the park on Saturday.',
      'Not yet, probably just relax and catch up with family.',
    ],
  },
];

interface ConversationPracticePanelProps {
  level: CEFRLevel;
  speed: SpeechSpeed;
  useNeuralVoice: boolean;
  soundEffects: boolean;
  showTranslationsDefault: boolean;
  onPracticeTurn: (passed: boolean) => void;
}

export function ConversationPracticePanel({
  level,
  speed,
  useNeuralVoice,
  soundEffects,
  showTranslationsDefault,
  onPracticeTurn,
}: ConversationPracticePanelProps) {
  const [scenarioIdx, setScenarioIdx] = useState(0);
  const scenario = SCENARIOS[scenarioIdx];

  const [turns, setTurns] = useState<ConversationTurn[]>([
    { role: 'tutor', textEn: scenario.openingEn, translationPt: scenario.openingPt },
  ]);
  const [suggestions, setSuggestions] = useState<string[]>(scenario.suggestionsEn);
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showPt, setShowPt] = useState(showTranslationsDefault);
  const [speechSupported] = useState(() => isSpeechRecognitionSupported());
  const [recorderSupported] = useState(() => isMediaRecorderSupported());
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [speakingIdx, setSpeakingIdx] = useState<number | null>(null);
  const recRef = useRef<RecognitionHandle | null>(null);
  const audioRecRef = useRef<AudioRecorderHandle | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setShowPt(showTranslationsDefault);
  }, [showTranslationsDefault]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [turns, sending]);

  // Preload latest tutor reply audio so clicking the speaker plays instantaneously
  useEffect(() => {
    if (!useNeuralVoice) return;
    const lastTutor = [...turns].reverse().find((t) => t.role === 'tutor');
    if (lastTutor?.textEn && lastTutor.textEn.length <= 260) {
      preloadEnglishAudio(lastTutor.textEn, 'sentence');
    }
  }, [turns, useNeuralVoice]);

  useEffect(() => {
    return () => {
      stopAllSpeech();
      recRef.current?.stop();
      audioRecRef.current?.cancel();
      audioRecRef.current = null;
    };
  }, []);

  const speakTutor = (text: string, idx?: number) => {
    if (idx !== undefined && speakingIdx === idx) {
      stopAllSpeech();
      setSpeakingIdx(null);
      return;
    }
    speakEnglish(text, {
      accent: 'en-US',
      speed,
      useNeural: useNeuralVoice,
      onStart: () => setSpeakingIdx(idx ?? -1),
      onEnd: () => setSpeakingIdx(null),
    });
  };

  const switchScenario = (nextIdx: number) => {
    stopAllSpeech();
    setSpeakingIdx(null);
    recRef.current?.stop();
    audioRecRef.current?.cancel();
    audioRecRef.current = null;
    setIsRecording(false);
    setIsTranscribing(false);
    setMicLevel(0);
    playUiCue('click', soundEffects);
    const next = SCENARIOS[nextIdx];
    setScenarioIdx(nextIdx);
    setTurns([{ role: 'tutor', textEn: next.openingEn, translationPt: next.openingPt }]);
    setSuggestions(next.suggestionsEn);
    setInputText('');
    setErrorMsg(null);
  };

  const handleSend = async (rawMessage?: string) => {
    const message = (rawMessage ?? inputText).trim();
    if (!message || sending) return;

    playUiCue('click', soundEffects);
    setErrorMsg(null);
    setInputText('');

    const nextHistory: ConversationTurn[] = [...turns, { role: 'user', textEn: message }];
    setTurns(nextHistory);
    setSending(true);

    try {
      const res = await sendConversationTurn({
        level,
        scenario: scenario.promptEn,
        history: turns,
        userMessage: message,
      });
      setTurns((prev) => {
        const updated = [...prev];
        // Attach gentle correction / tip to the learner's latest turn
        const lastUserIdx = updated.length - 1;
        if (lastUserIdx >= 0 && updated[lastUserIdx].role === 'user') {
          updated[lastUserIdx] = {
            ...updated[lastUserIdx],
            correctionEn: res.correctionEn,
            tipPt: res.tipPt,
          };
        }
        updated.push({
          role: 'tutor',
          textEn: res.replyEn,
          translationPt: res.translationPt,
        });
        return updated;
      });
      setSuggestions(res.suggestedRepliesEn ?? []);
      playUiCue('success', soundEffects);
      onPracticeTurn(!res.correctionEn);
      speakTutor(res.replyEn);
    } catch (err) {
      playUiCue('error', soundEffects);
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Não foi possível continuar a conversa agora.'
      );
    } finally {
      setSending(false);
    }
  };

  const handleToggleMic = async () => {
    if (isTranscribing || sending) return;

    if (isRecording) {
      if (audioRecRef.current) {
        const handle = audioRecRef.current;
        audioRecRef.current = null;
        setIsRecording(false);
        setMicLevel(0);
        setIsTranscribing(true);
        const rec = await handle.stop();
        if (!rec) {
          setIsTranscribing(false);
          setErrorMsg('Gravação muito curta. Fale por pelo menos 1 segundo.');
          return;
        }
        try {
          const transcript = await transcribeAudioWithAi({
            audioBase64: rec.base64,
            mimeType: rec.mimeType,
          });
          if (!transcript) {
            setErrorMsg(
              rec.peakLevel < 0.05
                ? 'O áudio chegou muito baixo. Aproxime-se do microfone e tente novamente.'
                : 'Não foi possível entender palavras claras em inglês. Tente novamente.'
            );
          } else {
            setInputText(transcript);
            void handleSend(transcript);
          }
        } catch (err) {
          setErrorMsg(
            err instanceof Error ? err.message : 'Não foi possível transcrever agora.'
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

    stopAllSpeech();
    setSpeakingIdx(null);
    setErrorMsg(null);
    playUiCue('hint', soundEffects);

    if (recorderSupported) {
      const handle = await startSmartAudioRecording({
        maxDurationMs: 20_000,
        onLevel: (lvl) => setMicLevel(lvl),
        onError: (msg) => {
          if (speechSupported) {
            setIsRecording(true);
            recRef.current = startEnglishSpeechRecognition({
              lang: 'en-US',
              onResult: (transcript) => {
                setInputText(transcript);
                void handleSend(transcript);
              },
              onError: (m) => {
                setErrorMsg(m);
                setIsRecording(false);
              },
              onEnd: () => setIsRecording(false),
            });
          } else {
            setErrorMsg(msg);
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
      setIsRecording(true);
      recRef.current = startEnglishSpeechRecognition({
        lang: 'en-US',
        onResult: (transcript) => {
          setInputText(transcript);
          void handleSend(transcript);
        },
        onError: (msg) => {
          setErrorMsg(msg);
          setIsRecording(false);
        },
        onEnd: () => setIsRecording(false),
      });
    }
  };

  return (
    <div className="space-y-4 animate-phase-slide">
      {/* Scenario selector + controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {SCENARIOS.map((sc, idx) => (
            <button
              key={sc.id}
              type="button"
              onClick={() => switchScenario(idx)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-150 ${
                idx === scenarioIdx
                  ? 'bg-[#8f74d9]/28 text-[#efe9ff] border border-[#b7a0e8]/55 shadow-[0_0_12px_-4px_rgba(143,116,217,0.55)]'
                  : 'bg-white/6 text-[var(--ink-secondary)] border border-white/12 hover:bg-white/12 hover:text-white'
              }`}
            >
              {sc.labelPt}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              playUiCue(showPt ? 'toggle_off' : 'toggle_on', soundEffects);
              setShowPt((v) => !v);
            }}
            className="glass-btn px-3 py-1.5 rounded-lg text-xs font-medium"
          >
            {showPt ? 'Ocultar tradução' : 'Mostrar tradução'}
          </button>
          <button
            type="button"
            onClick={() => switchScenario(scenarioIdx)}
            className="glass-btn inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium"
            title="Reiniciar diálogo"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reiniciar</span>
          </button>
        </div>
      </div>

      {/* Chat thread */}
      <div className="surface-well rounded-2xl p-4 sm:p-5 space-y-3 max-h-[380px] overflow-y-auto">
        <div className="flex items-center gap-2 text-xs text-[#c9b8f7] pb-2 border-b border-white/10">
          <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
          <span>
            Cenário: <strong className="text-white">{scenario.labelPt}</strong> · Inglês americano ({level})
          </span>
        </div>

        {turns.map((turn, idx) => {
          const isTutor = turn.role === 'tutor';
          return (
            <div
              key={`${turn.role}-${idx}`}
              className={`flex flex-col ${isTutor ? 'items-start' : 'items-end'} gap-1.5`}
            >
              <div
                className={`max-w-[88%] sm:max-w-[78%] rounded-2xl px-4 py-3 text-sm leading-relaxed border ${
                  isTutor
                    ? 'bg-[#6ec498]/14 border-[#88d4ad]/35 text-[var(--ink-primary)]'
                    : 'bg-[#8f74d9]/22 border-[#b7a0e8]/45 text-white'
                }`}
              >
                <div className="flex items-start justify-between gap-2.5">
                  <p className="font-medium">{turn.textEn}</p>
                  {isTutor && (
                    <button
                      type="button"
                      onClick={() => speakTutor(turn.textEn, idx)}
                      className={`shrink-0 p-1 rounded-lg transition-colors ${
                        speakingIdx === idx
                          ? 'bg-[#6ec498]/30 text-white'
                          : 'bg-white/10 hover:bg-white/20 text-[#9ce0bd]'
                      }`}
                      aria-label={speakingIdx === idx ? 'Parar áudio' : 'Ouvir resposta em inglês americano'}
                    >
                      <Volume2 className={`w-3.5 h-3.5 ${speakingIdx === idx ? 'animate-pulse' : ''}`} />
                    </button>
                  )}
                </div>
                {isTutor && showPt && turn.translationPt && (
                  <p className="text-xs text-[var(--ink-muted)] mt-1.5 italic">
                    {turn.translationPt}
                  </p>
                )}
              </div>

              {!isTutor && (turn.correctionEn || turn.tipPt) && (
                <div className="max-w-[88%] sm:max-w-[78%] rounded-xl px-3 py-2 bg-[#f2c14e]/12 border border-[#f2c14e]/35 text-xs space-y-0.5">
                  {turn.correctionEn && (
                    <p className="text-[#fde8a6]">
                      <strong>Forma mais natural:</strong> “{turn.correctionEn}”
                    </p>
                  )}
                  {turn.tipPt && <p className="text-[var(--ink-secondary)]">{turn.tipPt}</p>}
                </div>
              )}
            </div>
          );
        })}

        {sending && (
          <div className="flex items-center gap-2 text-xs text-[#9ce0bd] px-2">
            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            <span>Preparando resposta natural...</span>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Quick reply suggestions */}
      {suggestions.length > 0 && !sending && (
        <div className="space-y-1.5">
          <p className="text-[11px] font-medium text-[var(--ink-muted)] inline-flex items-center gap-1">
            <Sparkles className="w-3 h-3 text-[#f7d87c]" aria-hidden="true" />
            <span>Sugestões para responder (clique para enviar):</span>
          </p>
          <div className="flex flex-wrap gap-2">
            {suggestions.map((sug) => (
              <button
                key={sug}
                type="button"
                onClick={() => void handleSend(sug)}
                className="text-left text-xs px-3 py-1.5 rounded-xl bg-white/7 border border-white/15 text-[#d7e8df] hover:bg-[#6ec498]/16 hover:border-[#88d4ad]/50 transition-colors"
              >
                “{sug}”
              </button>
            ))}
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl px-4 py-2.5 bg-[#f08074]/14 border border-[#f08074]/40 text-xs text-[#ffd2cc]">
          {errorMsg}
        </div>
      )}

      {/* Voice + text input bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleSend();
        }}
        className="flex flex-wrap sm:flex-nowrap items-center gap-2.5"
      >
        {(recorderSupported || speechSupported) && (
          <button
            type="button"
            disabled={sending || isTranscribing}
            onClick={() => void handleToggleMic()}
            className={`inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl text-xs font-semibold shrink-0 transition-all disabled:opacity-60 ${
              isRecording
                ? 'bg-[#c44c3e] text-white border border-white/30'
                : 'glass-btn-violet'
            }`}
            aria-label={isRecording ? 'Parar e enviar fala' : 'Falar em inglês americano'}
          >
            {isTranscribing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Transcrevendo...</span>
              </>
            ) : isRecording ? (
              <>
                <MicOff className="w-4 h-4 animate-pulse" />
                <span>Parar ({Math.round(micLevel * 100)}%)</span>
              </>
            ) : (
              <>
                <Mic className="w-4 h-4" />
                <span>Falar</span>
              </>
            )}
          </button>
        )}

        <input
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          disabled={sending}
          placeholder="Digite ou fale sua resposta em inglês..."
          className="glass-input flex-1 min-w-[200px] px-4 py-3 rounded-xl text-sm"
        />

        <button
          type="submit"
          disabled={sending || !inputText.trim()}
          className="glass-btn-primary inline-flex items-center justify-center gap-1.5 px-5 py-3 rounded-xl text-sm font-semibold shrink-0 disabled:opacity-45 disabled:cursor-not-allowed"
        >
          <Send className="w-4 h-4" aria-hidden="true" />
          <span>Enviar</span>
        </button>
      </form>
    </div>
  );
}
