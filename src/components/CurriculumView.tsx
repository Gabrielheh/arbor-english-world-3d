import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Play,
  RotateCcw,
  CheckCircle2,
  Compass,
  Headphones,
  Keyboard,
  AlertCircle,
  Target,
  Sparkles,
  Loader2,
  Trash2,
  Zap,
  AlignLeft,
} from 'lucide-react';
import { generateCustomModule } from '../engine/aiClient';
import { playUiCue } from '../engine/audio';
import { getAllTopics, getAllVocab, getVocabForTopic } from '../engine/curriculum';
import { computePersonalizedPlan } from '../engine/personalization';
import { getWeeklyProgressSummary } from '../engine/storage';
import {
  CEFR_ORDER,
  getCefrLabelPt,
  type AppState,
  type CEFRLevel,
  type CustomModule,
  type Topic,
} from '../engine/types';

const MODULE_THEME_PRESETS = [
  'Trabalho',
  'Viagem',
  'Entrevista',
  'Tecnologia',
  'Restaurante',
  'Academia',
];

interface CurriculumViewProps {
  state: AppState;
  dueReviewCount: number;
  weakKeysCount: number;
  onStartTopic: (topic: Topic) => void;
  onStartDictation: (topic: Topic) => void;
  onStartWeakKeys: () => void;
  onStartReview: () => void;
  onStartSentences: () => void;
  onStartQuickReview: () => void;
  onAddCustomModule: (mod: CustomModule) => void;
  onDeleteCustomModule: (topicId: string) => void;
  onGoToSkills: () => void;
  onCardsPerSessionChange: (count: 5 | 8 | 10 | 12) => void;
}

export function CurriculumView({
  state,
  dueReviewCount,
  weakKeysCount,
  onStartTopic,
  onStartDictation,
  onStartWeakKeys,
  onStartReview,
  onStartSentences,
  onStartQuickReview,
  onAddCustomModule,
  onDeleteCustomModule,
  onGoToSkills,
  onCardsPerSessionChange,
}: CurriculumViewProps) {
  const [filterMode, setFilterMode] = useState<
    'all' | 'vocabulary' | 'conversation' | 'grammar'
  >('all');
  const [levelFilter, setLevelFilter] = useState<'all' | CEFRLevel>('all');
  const [customTheme, setCustomTheme] = useState('');
  const [creatingModule, setCreatingModule] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const allTopics = useMemo(
    () => getAllTopics(state.customModules),
    [state.customModules]
  );
  const allVocab = useMemo(
    () => getAllVocab(state.customModules),
    [state.customModules]
  );
  const customIdSet = useMemo(
    () => new Set(state.customModules.map((cm) => cm.topic.id)),
    [state.customModules]
  );

  const plan = useMemo(
    () => computePersonalizedPlan(state, allTopics, allVocab),
    [state, allTopics, allVocab]
  );

  const handleCreateModule = async (themeOverride?: string) => {
    const theme = (themeOverride ?? customTheme).trim();
    if (theme.length < 2 || creatingModule) {
      setCreateError('Digite um tema com pelo menos 2 letras (ex.: trabalho, viagem).');
      playUiCue('error', state.settings.soundEffects);
      return;
    }
    setCreatingModule(true);
    setCreateError(null);
    playUiCue('click', state.settings.soundEffects);
    try {
      const created = await generateCustomModule({
        level: state.level,
        theme,
        wordCount: 8,
      });
      onAddCustomModule(created);
      setCustomTheme('');
      playUiCue('success', state.settings.soundEffects);
    } catch (err) {
      playUiCue('error', state.settings.soundEffects);
      setCreateError(
        err instanceof Error ? err.message : 'Não foi possível criar o módulo agora.'
      );
    } finally {
      setCreatingModule(false);
    }
  };

  const stepIndexMap = useMemo(() => {
    const map = new Map<string, number>();
    plan.orderedTopics.forEach((topic, idx) => map.set(topic.id, idx + 1));
    return map;
  }, [plan.orderedTopics]);

  const visibleTopics = useMemo(() => {
    return plan.orderedTopics.filter((topic) => {
      if (filterMode !== 'all' && topic.category !== filterMode) return false;
      if (levelFilter !== 'all' && !topic.levels.includes(levelFilter)) {
        return false;
      }
      return true;
    });
  }, [plan.orderedTopics, filterMode, levelFilter]);

  const learnedTotal = Object.values(state.wordProgress).filter(
    (wp) => wp.status === 'mastered' || wp.status === 'learning' || wp.correctCount > 0
  ).length;

  const nextTopic = plan.primaryTopic;
  const upcomingSteps = plan.orderedTopics.slice(0, 4);
  const nextTopicWords = getVocabForTopic(nextTopic.id, state.customModules);
  const nextTopicPracticed = nextTopicWords.filter(
    (w) => (state.wordProgress[w.id]?.correctCount ?? 0) > 0
  ).length;
  const dailyPct = Math.min(
    100,
    Math.round((state.todayWordsPracticed / Math.max(1, state.settings.dailyGoalWords)) * 100)
  );
  const weeklySummary = useMemo(
    () => getWeeklyProgressSummary(state.dailyActivity, state.settings.weeklyGoalWords),
    [state.dailyActivity, state.settings.weeklyGoalWords]
  );

  return (
    <div className="max-w-6xl mx-auto px-3.5 sm:px-6 py-5 sm:py-10 space-y-5 sm:space-y-6 animate-stage-enter">
      {/* Guided Step-by-Step Hero */}
      <section className="surface-stage rounded-3xl p-5 sm:p-9">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-[#88d4ad] mb-2">
              <Compass className="w-4 h-4" aria-hidden="true" />
              <span>
                Passo 1 de {plan.orderedTopics.length} na sua trilha · Nível {state.level} (
                {getCefrLabelPt(state.level)}) · Inglês americano
              </span>
            </p>
            <h1
              className="font-display text-3xl sm:text-4xl font-semibold text-[var(--ink-primary)] leading-tight mb-3 hero-text-shadow"
              style={{ textWrap: 'balance' }}
            >
              {nextTopic.titlePt}
            </h1>
            <p className="text-sm sm:text-base text-[var(--ink-secondary)] leading-relaxed mb-2">
              {plan.reasonPt} Este passo reúne{' '}
              <strong className="text-[var(--ink-primary)]">
                {nextTopicWords.length} palavras e frases
              </strong>{' '}
              ({nextTopicPracticed} já praticadas) — priorizamos automaticamente as que ainda
              faltam até concluir o módulo inteiro.
            </p>
            <p className="text-xs sm:text-sm text-[var(--ink-muted)]">
              {plan.weakestSkillReasonPt}
            </p>
          </div>

          <div className="flex flex-col gap-2.5 shrink-0 w-full lg:w-[272px]">
            <button
              type="button"
              onClick={() => onStartTopic(nextTopic)}
              className="glass-btn-primary inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl text-sm font-semibold whitespace-nowrap"
            >
              <Play className="w-4 h-4" aria-hidden="true" />
              <span>{nextTopicPracticed > 0 ? 'Continuar Passo 1' : 'Iniciar Passo 1'}</span>
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onStartDictation(nextTopic)}
                className="glass-btn-sky inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap"
                title="Ouvir em inglês e digitar sem ver o texto"
              >
                <Headphones className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Ditado</span>
              </button>

              <button
                type="button"
                onClick={onStartSentences}
                className="glass-btn inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap border-[#78c8e8]/35 text-[#d7f3ff] hover:border-[#78c8e8]/60 hover:bg-[#78c8e8]/15"
                title="Desafio de digitação com frases completas"
              >
                <AlignLeft className="w-3.5 h-3.5 text-[#78c8e8]" aria-hidden="true" />
                <span>Frases</span>
              </button>

              <button
                type="button"
                onClick={onStartQuickReview}
                className="glass-btn inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap border-[#f2c14e]/35 text-[#fff2c9] hover:border-[#f2c14e]/60 hover:bg-[#f2c14e]/15"
                title="Revisão rápida de 2 minutos para celular"
              >
                <Zap className="w-3.5 h-3.5 text-[#fde8a6]" aria-hidden="true" />
                <span>2 min</span>
              </button>

              <button
                type="button"
                onClick={onGoToSkills}
                className="glass-btn inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap"
                title="Ouvir, ler, escrever, falar e conversar"
              >
                <span>Praticar</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            {dueReviewCount > 0 ? (
              <button
                type="button"
                onClick={onStartReview}
                className="glass-btn-violet inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="tabular-nums">
                  Revisar {dueReviewCount} {dueReviewCount === 1 ? 'pendente' : 'pendentes'}
                </span>
              </button>
            ) : weakKeysCount > 0 ? (
              <button
                type="button"
                onClick={onStartWeakKeys}
                className="glass-btn-amber inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap"
                title="Praticar palavras com as teclas que você mais erra"
              >
                <Keyboard className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="tabular-nums">Reforçar teclas ({weakKeysCount})</span>
              </button>
            ) : null}
          </div>
        </div>

        {/* Next steps sequence strip inside hero */}
        <div className="mt-6 pt-5 border-t border-white/12">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)] mb-3">
            Sequência recomendada agora
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {upcomingSteps.map((stepTopic, idx) => {
              const isCurrent = idx === 0;
              return (
                <button
                  key={stepTopic.id}
                  type="button"
                  onClick={() => onStartTopic(stepTopic)}
                  className={`text-left px-3.5 py-2.5 rounded-xl border transition-colors flex items-center gap-3 ${
                    isCurrent
                      ? 'bg-[#6ec498]/18 border-[#6ec498]/55 text-[var(--ink-primary)]'
                      : 'bg-white/6 border-white/10 text-[var(--ink-secondary)] hover:bg-white/10 hover:border-white/25'
                  }`}
                >
                  <span
                    className={`text-xs font-bold tabular-nums w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                      isCurrent
                        ? 'bg-[#6ec498] text-[#0c1a13]'
                        : 'bg-white/12 text-[var(--ink-primary)]'
                    }`}
                  >
                    {idx + 1}
                  </span>
                  <span className="text-xs font-medium truncate">{stepTopic.titlePt}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-5 pt-4 border-t border-white/10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-sm text-[var(--ink-secondary)] tabular-nums">
            <span>
              <strong className="text-[var(--ink-primary)]">{learnedTotal}</strong>{' '}
              {learnedTotal === 1 ? 'palavra praticada' : 'palavras praticadas'}
            </span>
            <span aria-hidden="true" className="hidden sm:inline">·</span>
            <span>
              <strong className="text-[var(--ink-primary)]">{state.completedTopics.length}</strong>{' '}
              de {allTopics.length} passos concluídos
            </span>
            <span aria-hidden="true" className="hidden sm:inline">·</span>
            <span>
              <strong className="text-[var(--ink-primary)]">{state.streakDays}</strong>{' '}
              {state.streakDays === 1 ? 'dia seguido' : 'dias seguidos'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full lg:w-auto lg:min-w-[440px]">
            <div>
              <div className="flex items-center justify-between text-xs text-[var(--ink-secondary)] mb-1.5 tabular-nums">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <Target className="w-3.5 h-3.5 text-[#88d4ad]" aria-hidden="true" />
                  <span>Meta de hoje</span>
                </span>
                <span className="font-semibold text-[#9ce0bd]">
                  {state.todayWordsPracticed}/{state.settings.dailyGoalWords} ({dailyPct}%)
                </span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-white/12 overflow-hidden border border-white/10">
                <div
                  className="h-full bg-gradient-to-r from-[#459c73] to-[#88d4ad] transition-all duration-500 ease-out"
                  style={{ width: `${dailyPct}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs text-[var(--ink-secondary)] mb-1.5 tabular-nums">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <Sparkles className="w-3.5 h-3.5 text-[#f7d87c]" aria-hidden="true" />
                  <span>Meta semanal</span>
                </span>
                <span className="font-semibold text-[#fde8a6]">
                  {weeklySummary.wordsThisWeek}/{weeklySummary.goalWords} ({weeklySummary.percent}%)
                </span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-white/12 overflow-hidden border border-white/10">
                <div
                  className="h-full bg-gradient-to-r from-[#c9952a] to-[#f7d87c] transition-all duration-500 ease-out"
                  style={{ width: `${weeklySummary.percent}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Custom Themed Module Generator */}
      <section className="surface-stage rounded-3xl p-5 sm:p-6 border border-[#f2c14e]/25">
        <div className="flex flex-col lg:flex-row lg:items-center gap-4">
          <div className="flex-1 min-w-0">
            <h2 className="inline-flex items-center gap-2 font-display text-lg sm:text-xl font-semibold text-white">
              <Sparkles className="w-4 h-4 text-[#f7d87c]" aria-hidden="true" />
              <span>Criar módulo sob medida</span>
            </h2>
            <p className="text-xs sm:text-sm text-[var(--ink-secondary)] mt-0.5">
              Escolha um tema e geramos 8 palavras e frases em inglês americano no seu nível ({state.level}).
            </p>
            <div className="flex flex-wrap items-center gap-1.5 mt-3">
              {MODULE_THEME_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  disabled={creatingModule}
                  onClick={() => void handleCreateModule(preset)}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-medium bg-white/7 border border-white/15 text-[var(--ink-secondary)] hover:bg-[#f2c14e]/16 hover:border-[#f2c14e]/45 hover:text-[#fff2c9] transition-colors disabled:opacity-50"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleCreateModule();
            }}
            className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0 lg:w-[410px]"
          >
            <input
              type="text"
              value={customTheme}
              disabled={creatingModule}
              onChange={(e) => setCustomTheme(e.target.value)}
              placeholder="Ex.: reuniões, viagens, saúde..."
              className="glass-input flex-1 min-w-[200px] px-3.5 py-2.5 rounded-xl text-xs sm:text-sm"
            />
            <button
              type="submit"
              disabled={creatingModule || customTheme.trim().length < 2}
              className="glass-btn-amber inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap disabled:opacity-50"
            >
              {creatingModule ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Gerando...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Gerar módulo</span>
                </>
              )}
            </button>
          </form>
        </div>
        {createError && (
          <p className="text-xs text-[#ffb3ab] mt-2.5">{createError}</p>
        )}
      </section>

      {/* Ordered Step-by-Step Roadmap */}
      <section className="surface-stage rounded-3xl p-6 sm:p-8">
        <div className="flex flex-col gap-4 mb-6">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[var(--ink-primary)] mb-1">
              Trilha passo a passo ({allTopics.length} módulos)
            </h2>
            <p className="text-sm text-[var(--ink-muted)]">
              Um passo só é concluído quando todas as palavras dele são praticadas — assim você avança com domínio real.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 w-full max-w-full min-w-0">
            <div
              className="surface-well flex max-w-full items-center p-1 rounded-xl overflow-x-auto"
              role="group"
              aria-label="Filtrar por categoria"
            >
              {(
                [
                  ['all', 'Trilha completa'],
                  ['vocabulary', 'Vocabulário'],
                  ['conversation', 'Conversação'],
                  ['grammar', 'Gramática'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    playUiCue('click', state.settings.soundEffects);
                    setFilterMode(key);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-150 whitespace-nowrap shrink-0 ${
                    filterMode === key
                      ? 'bg-[#6ec498]/22 border border-[#88d4ad]/45 text-white shadow-sm'
                      : 'border border-transparent text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-white/8'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <label htmlFor="cards-per-session" className="sr-only">
              Cartões por sessão
            </label>
            <select
              id="cards-per-session"
              value={state.settings.cardsPerSession}
              onChange={(e) =>
                onCardsPerSessionChange(Number(e.target.value) as 5 | 8 | 10 | 12)
              }
              className="glass-input px-3 py-2 rounded-xl text-xs font-medium whitespace-nowrap shrink-0"
              title="Número de cartões por sessão"
            >
              {([5, 8, 10, 12] as const).map((n) => (
                <option key={n} value={n} className="bg-[#121c17]">
                  {n} cartões/sessão
                </option>
              ))}
            </select>

            <label htmlFor="cefr-filter" className="sr-only">
              Filtrar por nível CEFR
            </label>
            <select
              id="cefr-filter"
              value={levelFilter}
              onChange={(e) => setLevelFilter(e.target.value as 'all' | CEFRLevel)}
              className="glass-input px-3 py-2 rounded-xl text-xs font-medium whitespace-nowrap shrink-0"
            >
              <option value="all" className="bg-[#121c17]">Todos os níveis</option>
              {CEFR_ORDER.map((lv) => (
                <option key={lv} value={lv} className="bg-[#121c17]">
                  Nível {lv}
                </option>
              ))}
            </select>
          </div>
        </div>

        {visibleTopics.length === 0 ? (
          <div className="surface-well rounded-2xl p-8 text-center">
            <p className="text-sm text-[var(--ink-muted)] mb-3">
              Nenhum passo corresponde a esse filtro agora.
            </p>
            <button
              type="button"
              onClick={() => {
                setFilterMode('all');
                setLevelFilter('all');
              }}
              className="text-sm font-medium text-[#88d4ad] underline underline-offset-4"
            >
              Mostrar trilha completa
            </button>
          </div>
        ) : (
          <ol className="space-y-3">
            {visibleTopics.map((topic) => {
              const stepNum = stepIndexMap.get(topic.id) ?? 1;
              const isCustom = customIdSet.has(topic.id);
              const topicWords = getVocabForTopic(topic.id, state.customModules);
              const practicedCount = topicWords.filter(
                (w) => (state.wordProgress[w.id]?.correctCount ?? 0) > 0
              ).length;
              const strugglingCount = topicWords.filter(
                (w) => state.wordProgress[w.id]?.status === 'struggling'
              ).length;
              const isDone =
                state.completedTopics.includes(topic.id) ||
                (topicWords.length > 0 && practicedCount >= topicWords.length);
              const isCurrent = topic.id === nextTopic.id && !isDone;
              const pct =
                topicWords.length > 0
                  ? Math.round((practicedCount / topicWords.length) * 100)
                  : 0;
              const levelLabel =
                topic.levels.length > 1
                  ? `${topic.levels[0]}–${topic.levels[topic.levels.length - 1]}`
                  : topic.levels[0];

              const statusText = isDone
                ? 'Concluído'
                : strugglingCount > 0
                  ? `${strugglingCount} p/ reforçar`
                  : isCurrent
                    ? 'Passo atual'
                    : practicedCount > 0
                      ? 'Em andamento'
                      : 'Próximo';

              return (
                <li
                  key={topic.id}
                  className={`interactive-card rounded-2xl p-4 sm:p-5 border flex flex-col md:flex-row md:items-center gap-4 group ${
                    isCurrent
                      ? 'bg-[#6ec498]/14 border-[#88d4ad]/60 shadow-[0_0_24px_-12px_rgba(110,196,152,0.45)]'
                      : isDone
                        ? 'surface-elevated border-[#6ec498]/30 hover:border-[#88d4ad]/55'
                        : strugglingCount > 0
                          ? 'surface-elevated border-[#f2c14e]/35 hover:border-[#f2c14e]/60'
                          : 'surface-elevated hover:border-white/35'
                  }`}
                >
                  <div className="flex items-start md:items-center gap-4 flex-1 min-w-0">
                    <div
                      className={`w-11 h-11 rounded-2xl flex flex-col items-center justify-center shrink-0 tabular-nums font-bold transition-transform duration-150 group-hover:scale-105 ${
                        isDone
                          ? 'bg-[#6ec498]/24 text-[#9ce0bd] border border-[#88d4ad]/50'
                          : strugglingCount > 0
                            ? 'bg-[#f2c14e]/20 text-[#fde8a6] border border-[#f2c14e]/55'
                            : isCurrent
                              ? 'bg-[#6ec498] text-[#0a1811] shadow-[0_0_16px_-2px_rgba(110,196,152,0.65)]'
                              : 'bg-white/10 text-[var(--ink-primary)] border border-white/20'
                      }`}
                    >
                      {isDone ? (
                        <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                      ) : strugglingCount > 0 ? (
                        <AlertCircle className="w-5 h-5" aria-hidden="true" />
                      ) : (
                        <span className="text-sm leading-none">
                          {String(stepNum).padStart(2, '0')}
                        </span>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs mb-1">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-md font-semibold border ${
                            strugglingCount > 0
                              ? 'bg-[#f2c14e]/18 border-[#f2c14e]/45 text-[#fde8a6]'
                              : isCurrent
                                ? 'bg-[#6ec498]/22 border-[#88d4ad]/50 text-[#b4ecd0]'
                                : isDone
                                  ? 'bg-[#6ec498]/15 border-[#6ec498]/35 text-[#88d4ad]'
                                  : practicedCount > 0
                                    ? 'bg-[#78c8e8]/15 border-[#78c8e8]/40 text-[#a8e2fa]'
                                    : 'bg-white/8 border-white/15 text-[var(--ink-secondary)]'
                          }`}
                        >
                          Passo {stepNum} · {statusText}
                        </span>
                        {isCustom && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#f2c14e]/16 border border-[#f2c14e]/40 text-[#fde8a6] font-semibold">
                            <Sparkles className="w-3 h-3" aria-hidden="true" />
                            <span>Sob medida</span>
                          </span>
                        )}
                        <span className="text-[var(--ink-muted)] tabular-nums">
                          Nível {levelLabel} · {topicWords.length} palavras · ~{topic.estimatedMinutes} min
                        </span>
                        {isCustom && (
                          confirmDeleteId === topic.id ? (
                            <span className="inline-flex items-center gap-1.5 ml-auto">
                              <button
                                type="button"
                                onClick={() => {
                                  playUiCue('click', state.settings.soundEffects);
                                  onDeleteCustomModule(topic.id);
                                  setConfirmDeleteId(null);
                                }}
                                className="text-[11px] font-semibold text-[#ffd2cc] underline underline-offset-2"
                              >
                                Confirmar remoção
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="text-[11px] text-[var(--ink-muted)] hover:text-white"
                              >
                                Cancelar
                              </button>
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(topic.id)}
                              className="p-1 rounded-md text-[var(--ink-muted)] hover:text-[#ffb3ab] hover:bg-white/8 transition-colors"
                              aria-label={`Remover módulo ${topic.titlePt}`}
                              title="Remover módulo personalizado"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )
                        )}
                      </div>

                      <h3 className="text-base sm:text-lg font-semibold text-[var(--ink-primary)] leading-snug">
                        {topic.titlePt}
                      </h3>
                      <p className="text-xs sm:text-sm text-[var(--ink-secondary)] mt-0.5 leading-relaxed">
                        {topic.description}
                      </p>
                    </div>
                  </div>

                  {/* Progress + Color-Coded Actions */}
                  <div className="flex items-center justify-between md:justify-end gap-2.5 shrink-0 pl-15 md:pl-0">
                    <div className="w-32 sm:w-36">
                      <div className="flex items-center justify-between text-xs text-[var(--ink-secondary)] mb-1 tabular-nums">
                        <span>{practicedCount}/{topicWords.length} pratic.</span>
                        <span
                          className={`font-semibold ${
                            strugglingCount > 0 ? 'text-[#fde8a6]' : 'text-[#9ce0bd]'
                          }`}
                        >
                          {pct}%
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-white/12 overflow-hidden border border-white/10">
                        <div
                          className={`h-full transition-all duration-500 ${
                            isDone ? 'bg-[#88d4ad]' : strugglingCount > 0 ? 'bg-[#f2c14e]' : 'bg-[#6ec498]'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onStartDictation(topic)}
                      className="glass-btn-sky inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0"
                      title={`Modo ditado: ${topic.titlePt}`}
                      aria-label={`Modo ditado em ${topic.titlePt}`}
                    >
                      <Headphones className="w-3.5 h-3.5" aria-hidden="true" />
                      <span className="hidden lg:inline">Ditado</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onStartTopic(topic)}
                      className={`inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl text-sm font-semibold whitespace-nowrap shrink-0 ${
                        isCurrent
                          ? 'glass-btn-primary'
                          : isDone
                            ? 'glass-btn-violet'
                            : 'glass-btn hover:bg-[#3c8f68]/85 hover:border-[#88d4ad]/65'
                      }`}
                    >
                      <span>
                        {isDone ? 'Revisar' : practicedCount > 0 ? 'Continuar' : 'Estudar'}
                      </span>
                      <ArrowRight
                        className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </button>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </section>
    </div>
  );
}
