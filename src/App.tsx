import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { NatureVideoBackground } from './components/NatureVideoBackground';
import { AmbientAudioControl } from './components/AmbientAudioControl';
import { DiagnosticView } from './components/DiagnosticView';
import { CurriculumView } from './components/CurriculumView';
import { LessonSessionView } from './components/LessonSessionView';
import { SentenceDrillView } from './components/SentenceDrillView';
import { QuickTwoMinView } from './components/QuickTwoMinView';
import { SkillsPracticeView } from './components/SkillsPracticeView';
import { ProgressView } from './components/ProgressView';
import { DailyGoalCelebrationModal } from './components/DailyGoalCelebrationModal';
import {
  getAllTopics,
  getAllVocab,
  getVocabById,
  getVocabForTopic,
  getWordsForQuickReview,
  getWordsForSentenceDrill,
  getWordsForSession,
  getWordsForWeakKeys,
} from './engine/curriculum';
import { computePersonalizedPlan } from './engine/personalization';
import { getNatureCycleState, type NatureCycleState } from './engine/natureCycle';
import { ambientAudio } from './engine/ambientAudio';
import { getDueReviewWordIds, groupDueWordsByDifficulty, updateWordReview } from './engine/srs';
import {
  applyDiagnosticCompletion,
  applyStudyActivityStreak,
  getWeakKeys,
  isTopicFullyCompleted,
  loadAppState,
  mergeKeyStats,
  recordDailyActivity,
  resetAppState,
  saveAppState,
  shouldTriggerDailyGoalCelebration,
} from './engine/storage';
import { Compass, RotateCcw, Headphones, BarChart3, Play, ArrowLeft, MapPinned } from 'lucide-react';
import {
  playCelebrationFanfare,
  playUiCue,
  setNeuralVoiceEnabled,
  stopAllSpeech,
} from './engine/audio';
import type {
  AppState,
  CEFRLevel,
  CustomModule,
  DiagnosticResult,
  KeyStat,
  SessionMode,
  SkillDomain,
  SpeechSpeed,
  Topic,
  UserSettings,
  VocabItem,
} from './engine/types';

type ActiveRoute = 'learn' | 'review' | 'skills' | 'progress' | 'diagnostic';

interface ActiveSession {
  mode: SessionMode;
  topicId?: string;
  title: string;
  subtitle?: string;
  words: VocabItem[];
}

const NEXT_WORLD_STATION: Record<string, string> = {
  landing: 'projects',
  projects: 'lab',
  lab: 'career',
  career: 'circuit',
  circuit: 'bridge',
  bridge: 'cookie',
  cookie: 'altar',
  altar: 'achievements',
  achievements: 'timeMachine',
  timeMachine: 'social',
  social: 'bowling',
  bowling: 'projects',
};

const WORLD_STATION_LABELS: Record<string, string> = {
  landing: 'Praça do Diagnóstico', projects: 'Módulos de Inglês', lab: 'Listening',
  career: 'Pronúncia', circuit: 'Digitação', bridge: 'Escrita', cookie: 'Vocabulário',
  altar: 'Praça de Revisão', achievements: 'Progresso', bowling: 'Compreensão',
  timeMachine: 'Desafio Rápido', social: 'English Club',
};

export default function App() {
  const [state, setState] = useState<AppState>(() => loadAppState());
  const [worldMode, setWorldMode] = useState(true);
  const [worldDestination, setWorldDestination] = useState('landing');
  const [activeStationId, setActiveStationId] = useState('landing');
  const [worldFrameReady, setWorldFrameReady] = useState(false);
  const worldFrameRef = useRef<HTMLIFrameElement | null>(null);

  const [cycle, setCycle] = useState<NatureCycleState>(() =>
    getNatureCycleState(state.cycleAnchorTimestamp)
  );

  const [route, setRoute] = useState<ActiveRoute>(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') return 'learn';
    const initial = loadAppState();
    return initial.diagnostic ? 'learn' : 'diagnostic';
  });

  const [activeSession, setActiveSession] = useState<ActiveSession | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [dailyCelebrationOpen, setDailyCelebrationOpen] = useState(false);

  // Keep neural TTS preference synced with the audio engine
  useEffect(() => {
    setNeuralVoiceEnabled(state.settings.useNeuralVoice);
  }, [state.settings.useNeuralVoice]);

  // Sync ambient audio settings & unlock Web Audio smoothly on first user interaction
  useEffect(() => {
    ambientAudio.setVolume(state.settings.ambientVolume);
    ambientAudio.setMuted(worldMode || state.settings.ambientMuted);
  }, [state.settings.ambientVolume, state.settings.ambientMuted, worldMode]);

  useEffect(() => {
    const unlock = () => {
      if (!worldMode) {
        ambientAudio.initAndStart();
        ambientAudio.setVolume(state.settings.ambientVolume);
        ambientAudio.setMuted(state.settings.ambientMuted);
      }
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, [state.settings.ambientVolume, state.settings.ambientMuted, worldMode]);

  // Persist automatically on every state update
  useEffect(() => {
    saveAppState(state);
  }, [state]);

  // Trigger celebratory modal once per day when learner reaches their daily word goal
  useEffect(() => {
    if (!state.diagnostic) return;
    if (
      shouldTriggerDailyGoalCelebration(
        0,
        state.todayWordsPracticed,
        state.settings.dailyGoalWords,
        state.celebratedDailyDate,
        state.todayDate
      )
    ) {
      setState((prev) => ({ ...prev, celebratedDailyDate: prev.todayDate }));
      setDailyCelebrationOpen(true);
      playCelebrationFanfare(state.settings.soundEffects);
    }
  }, [
    state.diagnostic,
    state.todayWordsPracticed,
    state.settings.dailyGoalWords,
    state.celebratedDailyDate,
    state.todayDate,
    state.settings.soundEffects,
  ]);

  // Track active study time while inside a learning view
  useEffect(() => {
    if (route === 'diagnostic' && !state.diagnostic) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        setState((prev) => ({
          ...prev,
          totalStudySeconds: prev.totalStudySeconds + 15,
        }));
      }
    }, 15_000);
    return () => window.clearInterval(timer);
  }, [route, state.diagnostic]);

  useEffect(() => {
    document.body.dataset.view = activeSession ? `session-${activeSession.mode}` : route;
    document.body.dataset.level = state.level;
    document.body.dataset.period = cycle.period;
  }, [route, activeSession, state.level, cycle.period]);

  const dueReviewIds = useMemo(
    () => getDueReviewWordIds(state.wordProgress, 12),
    [state.wordProgress]
  );

  const dueReviewWords = useMemo(
    () =>
      dueReviewIds
        .map((id) => getVocabById(id, state.customModules))
        .filter((w): w is VocabItem => Boolean(w)),
    [dueReviewIds, state.customModules]
  );

  const reviewBuckets = useMemo(
    () => groupDueWordsByDifficulty(dueReviewWords, state.wordProgress),
    [dueReviewWords, state.wordProgress]
  );

  const weakKeys = useMemo(() => getWeakKeys(state.keyStats, 2, 8), [state.keyStats]);

  const updateSettings = useCallback((patch: Partial<UserSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  }, []);

  const handleSpeedChange = useCallback(
    (speed: SpeechSpeed) => updateSettings({ speed }),
    [updateSettings]
  );

  const handleDiagnosticComplete = useCallback((result: DiagnosticResult) => {
    setState((prev) => applyDiagnosticCompletion(prev, result));
    setRoute('learn');
    setWorldDestination('projects');
    setWorldMode(true);
  }, []);

  const handleStartTopic = useCallback(
    (topic: Topic) => {
      stopAllSpeech();
      playUiCue('click', state.settings.soundEffects);
      const words = getWordsForSession(
        topic.id,
        state.level,
        state.settings.cardsPerSession,
        state.wordProgress,
        state.customModules
      );
      setActiveSession({
        mode: 'lesson',
        topicId: topic.id,
        title: topic.titlePt,
        subtitle: topic.titleEn,
        words,
      });
    },
    [
      state.level,
      state.settings.cardsPerSession,
      state.wordProgress,
      state.settings.soundEffects,
      state.customModules,
    ]
  );

  const handleStartDictation = useCallback(
    (topic: Topic) => {
      stopAllSpeech();
      playUiCue('hint', state.settings.soundEffects);
      const words = getWordsForSession(
        topic.id,
        state.level,
        state.settings.cardsPerSession,
        state.wordProgress,
        state.customModules
      );
      setActiveSession({
        mode: 'dictation',
        topicId: topic.id,
        title: topic.titlePt,
        subtitle: 'Modo Ditado',
        words,
      });
    },
    [
      state.level,
      state.settings.cardsPerSession,
      state.wordProgress,
      state.settings.soundEffects,
      state.customModules,
    ]
  );

  const handleStartWeakKeys = useCallback(() => {
    stopAllSpeech();
    const keys = weakKeys.map((wk) => wk.key);
    const words = getWordsForWeakKeys(
      keys,
      state.level,
      state.settings.cardsPerSession,
      state.customModules
    );
    if (words.length === 0) return;
    playUiCue('click', state.settings.soundEffects);
    setActiveSession({
      mode: 'weak-keys',
      topicId: 'weak-keys',
      title: 'Treino de teclas fracas',
      subtitle: keys.slice(0, 4).map((k) => k.toUpperCase()).join(', '),
      words,
    });
  }, [
    weakKeys,
    state.level,
    state.settings.cardsPerSession,
    state.settings.soundEffects,
    state.customModules,
  ]);

  const handleStartSentences = useCallback(() => {
    stopAllSpeech();
    const words = getWordsForSentenceDrill(
      state.level,
      state.wordProgress,
      6,
      state.customModules
    );
    if (words.length === 0) return;
    playUiCue('phase', state.settings.soundEffects);
    setActiveSession({
      mode: 'sentences',
      topicId: 'sentences',
      title: 'Frases completas',
      subtitle: 'Digitação em contexto',
      words,
    });
  }, [state.level, state.wordProgress, state.customModules, state.settings.soundEffects]);

  const handleStartQuickReview = useCallback(() => {
    stopAllSpeech();
    const words = getWordsForQuickReview(
      state.level,
      state.wordProgress,
      12,
      state.customModules
    );
    if (words.length === 0) return;
    playUiCue('hint', state.settings.soundEffects);
    setActiveSession({
      mode: 'quick',
      topicId: 'quick',
      title: 'Revisão rápida (2 min)',
      subtitle: 'Sprint móvel',
      words,
    });
  }, [state.level, state.wordProgress, state.customModules, state.settings.soundEffects]);

  const handleAddCustomModule = useCallback((mod: CustomModule) => {
    setState((prev) => ({
      ...prev,
      customModules: [mod, ...prev.customModules],
    }));
  }, []);

  const handleDeleteCustomModule = useCallback((topicId: string) => {
    setState((prev) => ({
      ...prev,
      customModules: prev.customModules.filter((cm) => cm.topic.id !== topicId),
      completedTopics: prev.completedTopics.filter((id) => id !== topicId),
    }));
  }, []);

  const handleImportState = useCallback((nextState: AppState) => {
    setState(nextState);
    saveAppState(nextState);
    if (!nextState.diagnostic) {
      setRoute('diagnostic');
    }
  }, []);

  const handleStartReviewSubset = useCallback(
    (subsetWords: VocabItem[], customSubtitle?: string) => {
      stopAllSpeech();
      if (subsetWords.length === 0) {
        playUiCue('nav', state.settings.soundEffects);
        setRoute('review');
        return;
      }
      playUiCue('phase', state.settings.soundEffects);
      setActiveSession({
        mode: 'review',
        title: 'Revisão inteligente',
        subtitle: customSubtitle ?? `${subsetWords.length} palavras priorizadas`,
        words: subsetWords,
      });
    },
    [state.settings.soundEffects]
  );

  const handleStartReview = useCallback(() => {
    handleStartReviewSubset(dueReviewWords, `${dueReviewWords.length} palavras priorizadas`);
  }, [dueReviewWords, handleStartReviewSubset]);

  const handlePrimaryCta = useCallback(() => {
    stopAllSpeech();
    if (dueReviewWords.length > 0) {
      handleStartReview();
      return;
    }
    const plan = computePersonalizedPlan(
      state,
      getAllTopics(state.customModules),
      getAllVocab(state.customModules)
    );
    handleStartTopic(plan.primaryTopic);
  }, [dueReviewWords.length, handleStartReview, handleStartTopic, state]);

  const handleWordEvaluated = useCallback((wordId: string, quality: 1 | 2 | 3 | 4 | 5) => {
    setState((prev) => {
      const updatedWp = updateWordReview(prev.wordProgress[wordId], wordId, quality);
      const streak = applyStudyActivityStreak(prev);
      const isSuccess = quality >= 3;
      const nextWordProgress = {
        ...prev.wordProgress,
        [wordId]: updatedWp,
      };
      return {
        ...prev,
        ...streak,
        wordProgress: nextWordProgress,
        dailyActivity: isSuccess
          ? recordDailyActivity(prev.dailyActivity, prev.todayDate, { words: 1 })
          : prev.dailyActivity,
        totalCorrect: prev.totalCorrect + (isSuccess ? 1 : 0),
        totalErrors: prev.totalErrors + (isSuccess ? 0 : 1),
        todayWordsPracticed: prev.todayWordsPracticed + (isSuccess ? 1 : 0),
      };
    });
  }, []);

  const handleSessionComplete = useCallback(
    (summary: {
      accuracy: number;
      wpm: number;
      wordsMastered: number;
      durationSeconds: number;
      correct: number;
      errors: number;
      keyStatsDelta: Record<string, KeyStat>;
    }) => {
      setWorldDestination(NEXT_WORLD_STATION[activeStationId] ?? 'projects');
      setState((prev) => {
        const streak = applyStudyActivityStreak(prev);
        const topicId = activeSession?.topicId;
        const mode: SessionMode = activeSession?.mode ?? 'lesson';

        // Strict module completion: ONLY mark a topic complete once ALL words in it are practiced!
        let nextCompleted = prev.completedTopics;
        if (
          topicId &&
          topicId !== 'review' &&
          topicId !== 'weak-keys' &&
          topicId !== 'sentences' &&
          topicId !== 'quick'
        ) {
          const topicWordIds = getVocabForTopic(topicId, prev.customModules).map((w) => w.id);
          const allPracticed = isTopicFullyCompleted(topicWordIds, prev.wordProgress);
          if (allPracticed && !prev.completedTopics.includes(topicId)) {
            nextCompleted = [...prev.completedTopics, topicId];
          }
        }

        return {
          ...prev,
          ...streak,
          completedTopics: nextCompleted,
          keyStats: mergeKeyStats(prev.keyStats, summary.keyStatsDelta),
          dailyActivity: recordDailyActivity(prev.dailyActivity, prev.todayDate, {
            sessions: 1,
            seconds: summary.durationSeconds,
          }),
          lessonHistory: [
            {
              topicId: topicId ?? (mode === 'review' ? 'review' : 'weak-keys'),
              completedAt: Date.now(),
              accuracy: summary.accuracy,
              wpm: summary.wpm,
              mode,
              wordsMastered: summary.wordsMastered,
              durationSeconds: summary.durationSeconds,
            },
            ...prev.lessonHistory,
          ].slice(0, 40),
        };
      });
    },
    [activeSession?.topicId, activeSession?.mode, activeStationId]
  );

  const handleRecordSkillAttempt = useCallback(
    (domain: SkillDomain, exerciseId: string, passed: boolean, scorePercent: number) => {
      setState((prev) => {
        const streak = applyStudyActivityStreak(prev);
        const prevSkill = prev.skills[domain];
        const prevDone = prev.completedExercises[domain];
        const nextDone =
          passed && !prevDone.includes(exerciseId) ? [...prevDone, exerciseId] : prevDone;

        return {
          ...prev,
          ...streak,
          completedExercises: {
            ...prev.completedExercises,
            [domain]: nextDone,
          },
          skills: {
            ...prev.skills,
            [domain]: {
              attempts: prevSkill.attempts + 1,
              correct: prevSkill.correct + (passed ? 1 : 0),
              scoreSum: prevSkill.scoreSum + scorePercent,
              lastPracticedAt: Date.now(),
            },
          },
          dailyActivity: recordDailyActivity(prev.dailyActivity, prev.todayDate, {
            sessions: 0,
            seconds: 0,
            words: passed ? 1 : 0,
          }),
          totalCorrect: prev.totalCorrect + (passed ? 1 : 0),
          totalErrors: prev.totalErrors + (passed ? 0 : 1),
        };
      });
    },
    []
  );

  const handleNavigate = (nextRoute: ActiveRoute) => {
    stopAllSpeech();
    if (nextRoute !== route || activeSession) {
      playUiCue('nav', state.settings.soundEffects);
    }
    setActiveSession(null);
    setRoute(nextRoute);
  };

  const handleReturnToWorld = useCallback(() => {
    stopAllSpeech();
    setActiveSession(null);
    setWorldMode(true);
  }, []);

  const handleWorldStation = useCallback((stationId: string) => {
    setActiveStationId(stationId);
    setWorldDestination(stationId);
    setActiveSession(null);
    setWorldMode(false);

    const routeForStation: Record<string, ActiveRoute> = {
      landing: state.diagnostic ? 'learn' : 'diagnostic',
      projects: 'learn',
      lab: 'skills',
      career: 'skills',
      circuit: 'learn',
      bridge: 'skills',
      cookie: 'learn',
      altar: 'review',
      achievements: 'progress',
      bowling: 'skills',
      timeMachine: 'review',
      social: 'skills',
    };
    setRoute(routeForStation[stationId] ?? 'learn');

    // Stations that represent a single exercise open that exercise directly.
    if (stationId === 'circuit') handleStartSentences();
    if (stationId === 'altar') handleStartReview();
    if (stationId === 'timeMachine') handleStartQuickReview();
  }, [state.diagnostic, handleStartQuickReview, handleStartSentences, handleStartReview]);

  // The iframe is same-origin: messages only flow between this app and its own 3D world.
  useEffect(() => {
    const handleWorldMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (event.source !== worldFrameRef.current?.contentWindow) return;
      const message = event.data;
      if (!message || message.source !== 'folio-world') return;

      if (message.type === 'world-ready') {
        setWorldFrameReady(true);
      } else if (message.type === 'destination-change' && typeof message.stationId === 'string') {
        setWorldDestination(message.stationId);
      } else if (message.type === 'station-open' && typeof message.stationId === 'string') {
        handleWorldStation(message.stationId);
      }
    };

    window.addEventListener('message', handleWorldMessage);
    return () => window.removeEventListener('message', handleWorldMessage);
  }, [handleWorldStation]);

  useEffect(() => {
    if (!worldFrameReady) return;
    const target = worldFrameRef.current?.contentWindow;
    if (!target) return;
    target.postMessage(
      { source: 'arbor-app', type: 'set-destination', stationId: worldDestination },
      window.location.origin
    );
    target.postMessage(
      { source: 'arbor-app', type: 'lesson-state', active: !worldMode },
      window.location.origin
    );
  }, [worldFrameReady, worldDestination, worldMode]);

  const handleToggleAmbientMute = () => {
    ambientAudio.initAndStart();
    updateSettings({ ambientMuted: !state.settings.ambientMuted });
  };

  const handleAmbientVolumeChange = (volume: number) => {
    ambientAudio.initAndStart();
    updateSettings({ ambientVolume: volume, ambientMuted: volume === 0 });
  };

  const handleConfirmReset = () => {
    stopAllSpeech();
    const fresh = resetAppState();
    setState(fresh);
    setActiveSession(null);
    setConfirmResetOpen(false);
    setRoute('diagnostic');
  };

  const showTopNav = !(route === 'diagnostic' && !state.diagnostic);

  return (
    <div className="min-h-screen relative flex flex-col">
      <div
        className={`fixed inset-0 z-30 bg-[#141b19] transition-opacity duration-500 ${worldMode ? 'opacity-100' : 'opacity-0 pointer-events-none invisible'}`}
        aria-hidden={!worldMode}
      >
        <iframe
          ref={worldFrameRef}
          src="/world/index.html"
          title="Mundo 3D de aprendizagem Arbor"
          className="h-full w-full border-0"
          allow="autoplay; microphone"
          onLoad={() => setWorldFrameReady(true)}
        />
      </div>

      {!worldMode && (
        <NatureVideoBackground
          cycleAnchorTimestamp={state.cycleAnchorTimestamp}
          focusMode={Boolean(activeSession)}
          onCycleUpdate={setCycle}
        />
      )}

      {!worldMode && showTopNav && (
        <header className="surface-topbar sticky top-0 z-20 px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-8">
          <button
            type="button"
            onClick={() => handleNavigate('learn')}
            className="font-display text-lg sm:text-xl font-semibold tracking-tight text-[var(--ink-primary)] hover:text-[#9ce0bd] transition-colors whitespace-nowrap shrink-0"
          >
            Arbor
          </button>
          <span className="hidden lg:inline text-xs text-[var(--ink-muted)]">
            {WORLD_STATION_LABELS[activeStationId] ?? 'Área de aprendizagem'}
          </span>

          <nav
            className="flex items-center gap-1 sm:gap-2 text-[11px] sm:text-sm font-medium flex-1 justify-end sm:justify-center sm:flex-initial"
            aria-label="Navegação principal"
          >
            {(
              [
                ['learn', 'Aprender', Compass],
                ['review', 'Revisar', RotateCcw],
                ['skills', 'Praticar', Headphones],
                ['progress', 'Progresso', BarChart3],
              ] as const
            ).map(([key, label, Icon]) => {
              const isActive = !activeSession && route === key;
              const showBadge = key === 'review' && dueReviewWords.length > 0;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleNavigate(key)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative inline-flex flex-col sm:flex-row items-center gap-0.5 sm:gap-1.5 px-2.5 py-1.5 sm:px-3 sm:py-2 rounded-xl whitespace-nowrap shrink-0 transition-all duration-150 ${
                    isActive
                      ? 'bg-[#6ec498]/18 text-white border border-[#88d4ad]/45 shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]'
                      : 'border border-transparent text-[var(--ink-muted)] hover:text-white hover:bg-white/8'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 sm:w-3.5 sm:h-3.5 shrink-0 ${
                      isActive
                        ? 'text-[#88d4ad]'
                        : showBadge
                          ? 'text-[#c4b0f8]'
                          : 'text-[var(--ink-muted)]'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="leading-none">{label}</span>
                  {showBadge && (
                    <span className="absolute -top-0.5 right-0.5 sm:static sm:ml-0.5 inline-flex items-center justify-center min-w-[16px] h-[16px] sm:min-w-[18px] sm:h-[18px] px-1 rounded-full bg-[#8f74d9] text-[#fff] text-[9px] sm:text-[10px] font-bold tabular-nums leading-none">
                      {dueReviewWords.length}
                    </span>
                  )}
                  {isActive && (
                    <span
                      className="absolute left-2 right-2 sm:left-3 sm:right-3 -bottom-[1px] h-[2px] rounded-full bg-[#88d4ad] nav-active-glow"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          <div className="hidden sm:flex items-center shrink-0 gap-2">
            <button
              type="button"
              onClick={handleReturnToWorld}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap border border-white/15 text-[var(--ink-secondary)] hover:text-white hover:bg-white/8 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <MapPinned className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Voltar ao mundo</span>
            </button>
            <button
              type="button"
              onClick={handlePrimaryCta}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 ${
                dueReviewWords.length > 0 ? 'glass-btn-violet' : 'glass-btn-primary'
              }`}
            >
              {dueReviewWords.length > 0 ? (
                <>
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Revisar ({dueReviewWords.length})</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Estudar agora</span>
                </>
              )}
            </button>
          </div>
        </header>
      )}

      {!worldMode && <main className="relative z-10 flex-1 pb-20">
        {route === 'diagnostic' ? (
          <DiagnosticView
            speed={state.settings.speed}
            onSpeedChange={handleSpeedChange}
            onComplete={handleDiagnosticComplete}
            canCancel={Boolean(state.diagnostic)}
            onCancel={() => { setRoute('learn'); setWorldMode(true); }}
          />
        ) : activeSession?.mode === 'sentences' ? (
          <SentenceDrillView
            words={activeSession.words}
            speed={state.settings.speed}
            useNeuralVoice={state.settings.useNeuralVoice}
            soundEffects={state.settings.soundEffects}
            onWordEvaluated={handleWordEvaluated}
            onSessionComplete={handleSessionComplete}
            onExit={() => {
              stopAllSpeech();
              setActiveSession(null);
              setWorldMode(true);
            }}
          />
        ) : activeSession?.mode === 'quick' ? (
          <QuickTwoMinView
            words={activeSession.words}
            customModules={state.customModules}
            speed={state.settings.speed}
            useNeuralVoice={state.settings.useNeuralVoice}
            soundEffects={state.settings.soundEffects}
            onWordEvaluated={handleWordEvaluated}
            onSessionComplete={handleSessionComplete}
            onExit={() => {
              stopAllSpeech();
              setActiveSession(null);
              setWorldMode(true);
            }}
          />
        ) : activeSession ? (
          <LessonSessionView
            key={`${activeSession.mode}-${activeSession.topicId ?? 'rev'}`}
            title={activeSession.title}
            subtitle={activeSession.subtitle}
            words={activeSession.words}
            mode={activeSession.mode}
            speed={state.settings.speed}
            useNeuralVoice={state.settings.useNeuralVoice}
            letterPronunciation={state.settings.letterPronunciation}
            soundEffects={state.settings.soundEffects}
            showKeyboard={state.settings.showKeyboard}
            showFingerHint={state.settings.showFingerHint}
            onSpeedChange={handleSpeedChange}
            onToggleNeuralVoice={() =>
              updateSettings({ useNeuralVoice: !state.settings.useNeuralVoice })
            }
            onToggleLetterPronunciation={() =>
              updateSettings({ letterPronunciation: !state.settings.letterPronunciation })
            }
            onToggleSoundEffects={() =>
              updateSettings({ soundEffects: !state.settings.soundEffects })
            }
            onToggleKeyboard={() =>
              updateSettings({ showKeyboard: !state.settings.showKeyboard })
            }
            onToggleFingerHint={() =>
              updateSettings({ showFingerHint: !state.settings.showFingerHint })
            }
            onWordEvaluated={handleWordEvaluated}
            onSessionComplete={handleSessionComplete}
            onExit={() => {
              stopAllSpeech();
              setActiveSession(null);
              setWorldMode(true);
            }}
          />
        ) : route === 'learn' ? (
          <CurriculumView
            state={state}
            dueReviewCount={dueReviewWords.length}
            weakKeysCount={weakKeys.length}
            onStartTopic={handleStartTopic}
            onStartDictation={handleStartDictation}
            onStartWeakKeys={handleStartWeakKeys}
            onStartReview={handleStartReview}
            onStartSentences={handleStartSentences}
            onStartQuickReview={handleStartQuickReview}
            onAddCustomModule={handleAddCustomModule}
            onDeleteCustomModule={handleDeleteCustomModule}
            onGoToSkills={() => handleNavigate('skills')}
            onCardsPerSessionChange={(cardsPerSession) =>
              updateSettings({ cardsPerSession })
            }
          />
        ) : route === 'review' ? (
          <div className="max-w-4xl mx-auto px-3.5 sm:px-6 py-7 sm:py-12 animate-stage-enter">
            <section className="surface-stage rounded-3xl p-6 sm:p-10 space-y-6">
              <div className="text-center max-w-2xl mx-auto">
                <p className="text-xs font-medium text-[#88d4ad] mb-2">
                  Memorização inteligente por dificuldade (SM-2)
                </p>
                <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[var(--ink-primary)] mb-3 hero-text-shadow">
                  {dueReviewWords.length > 0
                    ? `${dueReviewWords.length} ${dueReviewWords.length === 1 ? 'palavra pronta' : 'palavras prontas'} para revisão`
                    : 'Tudo revisado por enquanto'}
                </h1>
                <p className="text-sm sm:text-base text-[var(--ink-secondary)] leading-relaxed">
                  {dueReviewWords.length > 0
                    ? 'Separamos suas revisões por nível de dificuldade para você reforçar primeiro o que mais erra.'
                    : 'Você está em dia com suas revisões espaçadas. Experimente o modo rápido de 2 minutos para fixar ainda mais ou avance nos módulos.'}
                </p>
              </div>

              {dueReviewWords.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div className="surface-well rounded-2xl p-4 border-l-4 border-l-[#f08074] flex flex-col justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-[#ffb3ab]">
                        Difíceis
                      </p>
                      <p className="text-3xl font-semibold text-white tabular-nums mt-1">
                        {reviewBuckets.hard.length}
                      </p>
                      <p className="text-xs text-[var(--ink-secondary)] mt-1">
                        Com erros ou lapsos recentes
                      </p>
                    </div>
                    {reviewBuckets.hard.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          handleStartReviewSubset(
                            reviewBuckets.hard,
                            `${reviewBuckets.hard.length} palavras difíceis`
                          )
                        }
                        className="glass-btn w-full py-2 rounded-xl text-xs font-semibold border-[#f08074]/45 text-[#ffd2cc] hover:bg-[#f08074]/20"
                      >
                        Revisar difíceis
                      </button>
                    )}
                  </div>

                  <div className="surface-well rounded-2xl p-4 border-l-4 border-l-[#f2c14e] flex flex-col justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-[#fde8a6]">
                        Em reforço
                      </p>
                      <p className="text-3xl font-semibold text-white tabular-nums mt-1">
                        {reviewBuckets.reinforcing.length}
                      </p>
                      <p className="text-xs text-[var(--ink-secondary)] mt-1">
                        Primeiras repetições ativas
                      </p>
                    </div>
                    {reviewBuckets.reinforcing.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          handleStartReviewSubset(
                            reviewBuckets.reinforcing,
                            `${reviewBuckets.reinforcing.length} palavras em reforço`
                          )
                        }
                        className="glass-btn w-full py-2 rounded-xl text-xs font-semibold border-[#f2c14e]/45 text-[#fff2c9] hover:bg-[#f2c14e]/18"
                      >
                        Revisar reforço
                      </button>
                    )}
                  </div>

                  <div className="surface-well rounded-2xl p-4 border-l-4 border-l-[#6ec498] flex flex-col justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-[#9ce0bd]">
                        Consolidação
                      </p>
                      <p className="text-3xl font-semibold text-white tabular-nums mt-1">
                        {reviewBuckets.consolidating.length}
                      </p>
                      <p className="text-xs text-[var(--ink-secondary)] mt-1">
                        Manutenção de longo prazo
                      </p>
                    </div>
                    {reviewBuckets.consolidating.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          handleStartReviewSubset(
                            reviewBuckets.consolidating,
                            `${reviewBuckets.consolidating.length} palavras em consolidação`
                          )
                        }
                        className="glass-btn w-full py-2 rounded-xl text-xs font-semibold border-[#6ec498]/45 text-[#d4f5e4] hover:bg-[#6ec498]/18"
                      >
                        Revisar grupo
                      </button>
                    )}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                {dueReviewWords.length > 0 ? (
                  <>
                    {reviewBuckets.hard.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          handleStartReviewSubset(
                            [...reviewBuckets.hard, ...reviewBuckets.reinforcing, ...reviewBuckets.consolidating],
                            'Prioridade: difíceis primeiro'
                          )
                        }
                        className="glass-btn-violet px-6 py-3 rounded-xl text-sm font-semibold"
                      >
                        Revisar difíceis primeiro
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleStartReview}
                      className={`${
                        reviewBuckets.hard.length > 0 ? 'glass-btn' : 'glass-btn-violet'
                      } px-6 py-3 rounded-xl text-sm font-semibold`}
                    >
                      Iniciar revisão completa
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleNavigate('learn')}
                    className="glass-btn-primary px-7 py-3 rounded-xl text-sm font-semibold"
                  >
                    Explorar módulos
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleStartQuickReview}
                  className="glass-btn-amber px-6 py-3 rounded-xl text-sm font-semibold"
                >
                  Modo rápido (2 min)
                </button>
              </div>
            </section>
          </div>
        ) : route === 'skills' ? (
          <SkillsPracticeView
            key={activeStationId}
            initialTab={
              activeStationId === 'lab' ? 'listening' :
              activeStationId === 'career' ? 'speaking' :
              activeStationId === 'bridge' ? 'writing' :
              activeStationId === 'social' ? 'conversation' :
              activeStationId === 'bowling' ? 'reading' : 'listening'
            }
            level={state.level}
            speed={state.settings.speed}
            useNeuralVoice={state.settings.useNeuralVoice}
            soundEffects={state.settings.soundEffects}
            showTranslations={state.settings.showTranslations}
            completedExercises={state.completedExercises}
            onSpeedChange={handleSpeedChange}
            onRecordSkillAttempt={(domain, exerciseId, passed, scorePercent) => {
              handleRecordSkillAttempt(domain, exerciseId, passed, scorePercent);
              if (passed) setWorldDestination(NEXT_WORLD_STATION[activeStationId] ?? 'projects');
            }}
          />
        ) : (
          <ProgressView
            state={state}
            cycle={cycle}
            onUpdateLevel={(lvl: CEFRLevel) => setState((prev) => ({ ...prev, level: lvl }))}
            onRetakeDiagnostic={() => {
              stopAllSpeech();
              setActiveSession(null);
              setRoute('diagnostic');
            }}
            onUpdateSettings={updateSettings}
            onPracticeStruggling={handleStartReview}
            onStartWeakKeys={handleStartWeakKeys}
            onImportState={handleImportState}
            onResetAllData={() => setConfirmResetOpen(true)}
          />
        )}
      </main>}

      {!worldMode && <AmbientAudioControl
        cycle={cycle}
        volume={state.settings.ambientVolume}
        muted={state.settings.ambientMuted}
        onVolumeChange={handleAmbientVolumeChange}
        onToggleMute={handleToggleAmbientMute}
      />}

      {!worldMode && <DailyGoalCelebrationModal
        open={dailyCelebrationOpen}
        todayWordsPracticed={state.todayWordsPracticed}
        dailyGoalWords={state.settings.dailyGoalWords}
        streakDays={Math.max(1, state.streakDays)}
        level={state.level}
        onContinue={() => setDailyCelebrationOpen(false)}
        onViewProgress={() => {
          setDailyCelebrationOpen(false);
          handleNavigate('progress');
        }}
      />}

      {!worldMode && confirmResetOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-dialog-title"
        >
          <div className="surface-stage rounded-3xl p-6 max-w-sm w-full space-y-4">
            <h2 id="reset-dialog-title" className="text-lg font-semibold text-[var(--ink-primary)]">
              Zerar progresso salvo?
            </h2>
            <p className="text-sm text-[var(--ink-secondary)]">
              Isso apagará seu diagnóstico inicial, palavras aprendidas, revisões e estatísticas
              salvas neste navegador.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmResetOpen(false)}
                className="glass-btn px-4 py-2 rounded-xl text-sm font-medium"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmReset}
                className="px-4 py-2 rounded-xl text-sm font-semibold bg-[#c44c3e] text-white hover:bg-[#ad4033] transition-colors"
              >
                Zerar tudo
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
