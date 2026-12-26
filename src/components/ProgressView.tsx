import { useRef, useState } from 'react';
import {
  RotateCcw,
  CheckCircle2,
  Volume2,
  VolumeX,
  Clock,
  Calendar,
  Keyboard,
  History,
  Sparkles,
  Download,
  Upload,
} from 'lucide-react';
import { playUiCue } from '../engine/audio';
import { getTopicById, getVocabById } from '../engine/curriculum';
import { computeAccuracyPercent } from '../engine/typing';
import { formatIntervalPt } from '../engine/srs';
import {
  exportAppStateJson,
  getLastNDaysCalendar,
  getWeakKeys,
  getWeeklyProgressSummary,
  parseAndValidateBackupJson,
} from '../engine/storage';
import type { NatureCycleState } from '../engine/natureCycle';
import {
  CEFR_ORDER,
  getCefrLabelPt,
  type AppState,
  type CEFRLevel,
  type SessionMode,
  type SkillDomain,
  type TranslationVisibility,
  type UserSettings,
} from '../engine/types';

interface ProgressViewProps {
  state: AppState;
  cycle: NatureCycleState;
  onUpdateLevel: (level: CEFRLevel) => void;
  onRetakeDiagnostic: () => void;
  onUpdateSettings: (patch: Partial<UserSettings>) => void;
  onPracticeStruggling: () => void;
  onStartWeakKeys: () => void;
  onImportState: (nextState: AppState) => void;
  onResetAllData: () => void;
}

const SKILL_META: { key: SkillDomain; label: string; color: string }[] = [
  { key: 'listening', label: 'Listening (Audição)', color: '#6ec498' },
  { key: 'reading', label: 'Reading (Leitura)', color: '#78b8d9' },
  { key: 'writing', label: 'Writing (Escrita)', color: '#e8b07b' },
  { key: 'speaking', label: 'Speaking (Fala)', color: '#b7a0e8' },
];

const MODE_BADGE_STYLE: Record<SessionMode, { label: string; className: string }> = {
  lesson: {
    label: 'Lição',
    className: 'bg-[#6ec498]/18 border-[#6ec498]/45 text-[#9ce0bd]',
  },
  review: {
    label: 'Revisão',
    className: 'bg-[#b7a0e8]/18 border-[#b7a0e8]/45 text-[#d7c8fa]',
  },
  dictation: {
    label: 'Ditado',
    className: 'bg-[#78c8e8]/18 border-[#78c8e8]/45 text-[#b8ecff]',
  },
  'weak-keys': {
    label: 'Teclas fracas',
    className: 'bg-[#f2c14e]/18 border-[#f2c14e]/45 text-[#fde8a6]',
  },
  sentences: {
    label: 'Frases',
    className: 'bg-[#78c8e8]/22 border-[#78c8e8]/55 text-[#d4f4ff]',
  },
  quick: {
    label: 'Rápido 2 min',
    className: 'bg-[#f2c14e]/22 border-[#f2c14e]/55 text-[#fff2c9]',
  },
};

function formatStudyTimePt(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.floor(seconds / 60);
  if (mins < 60) return `${mins} min`;
  const hours = Math.floor(mins / 60);
  const rem = mins % 60;
  return `${hours}h ${rem}min`;
}

function formatDateTimePt(timestamp: number): string {
  const d = new Date(timestamp);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${dd}/${mm} às ${hh}:${min}`;
}

function getCalendarCellClass(intensity: 0 | 1 | 2 | 3 | 4): string {
  switch (intensity) {
    case 4:
      return 'bg-[#6ec498] border-[#9ce0bd]/70 text-[#0c1a13]';
    case 3:
      return 'bg-[#6ec498]/68 border-[#88d4ad]/45 text-white';
    case 2:
      return 'bg-[#6ec498]/38 border-[#6ec498]/35 text-[var(--ink-primary)]';
    case 1:
      return 'bg-[#6ec498]/20 border-[#6ec498]/25 text-[var(--ink-secondary)]';
    default:
      return 'bg-white/6 border-white/10 text-[var(--ink-muted)]';
  }
}

export function ProgressView({
  state,
  cycle,
  onUpdateLevel,
  onRetakeDiagnostic,
  onUpdateSettings,
  onPracticeStruggling,
  onStartWeakKeys,
  onImportState,
  onResetAllData,
}: ProgressViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [backupMsg, setBackupMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const handleExportBackup = () => {
    try {
      const json = exportAppStateJson(state);
      const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const dateStamp = state.todayDate || 'backup';
      a.href = url;
      a.download = `arbor-backup-${dateStamp}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      playUiCue('success', state.settings.soundEffects);
      setBackupMsg({
        ok: true,
        text: `Backup exportado: ${Object.keys(state.wordProgress).length} palavra(s) e ${state.customModules.length} módulo(s) sob medida.`,
      });
    } catch {
      playUiCue('error', state.settings.soundEffects);
      setBackupMsg({ ok: false, text: 'Não foi possível gerar o arquivo de backup.' });
    }
  };

  const handleImportFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      const result = parseAndValidateBackupJson(text);
      if (!result.ok) {
        playUiCue('error', state.settings.soundEffects);
        setBackupMsg({ ok: false, text: result.error });
        return;
      }
      onImportState(result.state);
      playUiCue('success', state.settings.soundEffects);
      setBackupMsg({
        ok: true,
        text: `Backup restaurado! ${result.summary.words} palavra(s), ${result.summary.customModules} módulo(s) sob medida e ${result.summary.history} sessão(ões).`,
      });
    } catch {
      playUiCue('error', state.settings.soundEffects);
      setBackupMsg({ ok: false, text: 'Erro ao ler o arquivo selecionado.' });
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const allProgress = Object.values(state.wordProgress);
  const masteredWords = allProgress.filter((w) => w.status === 'mastered');
  const learningWords = allProgress.filter((w) => w.status === 'learning');
  const strugglingWords = allProgress.filter((w) => w.status === 'struggling');
  const overallAccuracy = computeAccuracyPercent(state.totalCorrect, state.totalErrors);
  const totalAttempts = state.totalCorrect + state.totalErrors;
  const cyclePct = Math.round(cycle.progress * 100);

  const calendarCells = getLastNDaysCalendar(
    state.dailyActivity,
    state.settings.dailyGoalWords,
    28
  );
  const activeDaysCount = calendarCells.filter((c) => c.words > 0 || c.sessions > 0).length;
  const weakKeys = getWeakKeys(state.keyStats, 2, 8);
  const weeklySummary = getWeeklyProgressSummary(
    state.dailyActivity,
    state.settings.weeklyGoalWords
  );

  return (
    <div className="max-w-6xl mx-auto px-3.5 sm:px-6 py-5 sm:py-10 space-y-5 sm:space-y-6 animate-stage-enter">
      {/* Main Stats Overview */}
      <section className="surface-stage rounded-3xl p-5 sm:p-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
          <div>
            <p className="text-xs font-medium text-[#88d4ad] mb-1">
              Progresso pessoal · Salvamento automático neste navegador
            </p>
            <h1 className="font-display text-3xl font-semibold text-[var(--ink-primary)] hero-text-shadow">
              Sua evolução no inglês
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label htmlFor="level-select" className="text-xs font-medium text-[var(--ink-muted)]">
              Ajustar nível:
            </label>
            <select
              id="level-select"
              value={state.level}
              onChange={(e) => onUpdateLevel(e.target.value as CEFRLevel)}
              className="glass-input px-3 py-2 rounded-xl text-sm font-semibold"
            >
              {CEFR_ORDER.map((lv) => (
                <option key={lv} value={lv} className="bg-[#121c17]">
                  {lv} — {getCefrLabelPt(lv)}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={onRetakeDiagnostic}
              className="glass-btn inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Refazer diagnóstico</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-7">
          <div className="surface-well rounded-2xl p-4">
            <p className="text-xs text-[var(--ink-muted)] mb-1">Nível atual</p>
            <p className="font-display text-3xl font-semibold text-[var(--ink-primary)] tabular-nums">
              {state.level}
            </p>
            <p className="text-xs text-[#88d4ad] mt-0.5">{getCefrLabelPt(state.level)}</p>
          </div>

          <div className="surface-well rounded-2xl p-4">
            <p className="text-xs text-[var(--ink-muted)] mb-1">Palavras dominadas</p>
            <p className="text-3xl font-semibold text-[var(--ink-primary)] tabular-nums">
              {masteredWords.length}
            </p>
            <p className="text-xs text-[var(--ink-muted)] mt-0.5 tabular-nums">
              +{learningWords.length} revisando · {strugglingWords.length} difíceis
            </p>
          </div>

          <div className="surface-well rounded-2xl p-4">
            <p className="text-xs text-[var(--ink-muted)] mb-1">Precisão geral</p>
            <p className="text-3xl font-semibold text-[var(--ink-primary)] tabular-nums">
              {totalAttempts > 0 ? `${overallAccuracy}%` : '—'}
            </p>
            <p className="text-xs text-[var(--ink-muted)] mt-0.5 tabular-nums">
              {state.totalCorrect} acertos · {state.totalErrors} erros
            </p>
          </div>

          <div className="surface-well rounded-2xl p-4">
            <p className="text-xs text-[var(--ink-muted)] mb-1">Tempo dedicado</p>
            <p className="text-3xl font-semibold text-[var(--ink-primary)] tabular-nums">
              {formatStudyTimePt(state.totalStudySeconds)}
            </p>
            <p className="text-xs text-[var(--ink-muted)] mt-0.5 tabular-nums">
              {state.completedTopics.length} passos · {state.streakDays}{' '}
              {state.streakDays === 1 ? 'dia seguido' : 'dias seguidos'}
            </p>
          </div>
        </div>

        {/* Rolling 7-Day Weekly Goal */}
        <div className="surface-well rounded-2xl p-4 sm:p-5 mb-6 border border-[#f2c14e]/28">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2.5">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#f7d87c]" aria-hidden="true" />
              <h2 className="text-sm sm:text-base font-semibold text-[var(--ink-primary)]">
                Meta semanal (últimos 7 dias)
              </h2>
            </div>
            <p className="text-xs sm:text-sm font-semibold text-[#fde8a6] tabular-nums">
              {weeklySummary.wordsThisWeek} de {weeklySummary.goalWords} palavras ({weeklySummary.percent}%)
            </p>
          </div>
          <div className="w-full h-3 rounded-full bg-white/10 overflow-hidden border border-white/10 mb-2">
            <div
              className="h-full bg-gradient-to-r from-[#c9952a] via-[#f2c14e] to-[#ffe28a] transition-all duration-500"
              style={{ width: `${weeklySummary.percent}%` }}
            />
          </div>
          <p className="text-xs text-[var(--ink-secondary)] tabular-nums">
            {weeklySummary.remaining === 0
              ? `Meta semanal concluída! Você estudou em ${weeklySummary.activeDays} dia(s) nos últimos 7 dias.`
              : `Faltam ${weeklySummary.remaining} ${
                  weeklySummary.remaining === 1 ? 'palavra' : 'palavras'
                } para fechar a semana · ${weeklySummary.activeDays} dia(s) ativo(s).`}
          </p>
        </div>

        {/* 28-Day Consistency Heatmap Calendar */}
        <div className="pt-5 pb-6 border-t border-white/12">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
            <h2 className="inline-flex items-center gap-2 text-base font-semibold text-[var(--ink-primary)]">
              <Calendar className="w-4 h-4 text-[#88d4ad]" aria-hidden="true" />
              <span>Calendário de constância (últimos 28 dias)</span>
            </h2>
            <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--ink-muted)] tabular-nums">
              <span className="font-medium text-[var(--ink-secondary)]">
                {activeDaysCount} dia(s) ativo(s)
              </span>
              <span className="inline-flex items-center gap-1" aria-hidden="true">
                <span>Menos</span>
                <span className="w-2.5 h-2.5 rounded-sm bg-white/8 border border-white/15" />
                <span className="w-2.5 h-2.5 rounded-sm bg-[#6ec498]/25" />
                <span className="w-2.5 h-2.5 rounded-sm bg-[#6ec498]/60" />
                <span className="w-2.5 h-2.5 rounded-sm bg-[#6ec498]" />
                <span>Mais</span>
              </span>
              <span className="inline-flex items-center gap-1 text-[#fde8a6]">
                <span className="w-2.5 h-2.5 rounded-sm border-2 border-[#f2c14e]" />
                <span>Hoje</span>
              </span>
            </div>
          </div>

          <div className="grid grid-cols-7 sm:grid-cols-14 gap-1.5 sm:gap-2">
            {calendarCells.map((cell) => (
              <div
                key={cell.date}
                title={`${cell.shortLabel}: ${cell.words} palavra(s) · ${cell.sessions} sessão(ões)`}
                className={`h-11 rounded-xl border flex flex-col items-center justify-center tabular-nums transition-colors ${getCalendarCellClass(
                  cell.intensity
                )} ${cell.isToday ? 'ring-2 ring-[#f2c14e]/85 ring-offset-1 ring-offset-[#0c1410]' : ''}`}
              >
                <span className="text-[11px] font-semibold leading-none">{cell.dayNum}</span>
                {cell.words > 0 && (
                  <span className="text-[9px] leading-none opacity-85 mt-1">{cell.words}p</span>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Visual 4-Skill Charts + Accuracy Split */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pt-5 border-t border-white/12">
          <div className="lg:col-span-2 space-y-4">
            <h2 className="text-base font-semibold text-[var(--ink-primary)]">
              Evolução por habilidade
            </h2>
            <div className="space-y-3.5">
              {SKILL_META.map(({ key, label, color }) => {
                const stat = state.skills[key];
                const avgScore =
                  stat.attempts > 0 ? Math.round(stat.scoreSum / stat.attempts) : 0;
                return (
                  <div key={key} className="space-y-1.5">
                    <div className="flex items-center justify-between text-sm tabular-nums">
                      <span className="font-medium text-[var(--ink-secondary)]">{label}</span>
                      <span className="text-[var(--ink-muted)] text-xs">
                        {stat.attempts > 0
                          ? `${avgScore}% · ${stat.attempts} prática(s)`
                          : 'Ainda não praticado'}
                      </span>
                    </div>
                    <div className="w-full h-2.5 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${avgScore}%`,
                          backgroundColor: color,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="surface-well rounded-2xl p-4 flex flex-col justify-between">
            <h3 className="text-sm font-semibold text-[var(--ink-primary)] mb-3">
              Acertos vs. erros registrados
            </h3>
            {totalAttempts === 0 ? (
              <p className="text-xs text-[var(--ink-muted)] my-auto leading-relaxed">
                Conforme você concluir palavras e exercícios, este gráfico mostrará a proporção
                real entre acertos e erros.
              </p>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-center">
                  <svg viewBox="0 0 120 120" className="w-28 h-28" aria-hidden="true">
                    <circle
                      cx="60"
                      cy="60"
                      r="46"
                      fill="none"
                      stroke="rgba(240,128,116,0.5)"
                      strokeWidth="12"
                    />
                    <circle
                      cx="60"
                      cy="60"
                      r="46"
                      fill="none"
                      stroke="#6ec498"
                      strokeWidth="12"
                      strokeLinecap="round"
                      strokeDasharray={`${(overallAccuracy / 100) * 289} 289`}
                      transform="rotate(-90 60 60)"
                    />
                    <text
                      x="60"
                      y="65"
                      textAnchor="middle"
                      fill="#f4f7f5"
                      fontSize="20"
                      fontWeight="600"
                    >
                      {overallAccuracy}%
                    </text>
                  </svg>
                </div>
                <div className="flex items-center justify-around text-xs tabular-nums">
                  <span className="flex items-center gap-1.5 text-[#88d4ad]">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#6ec498]" />
                    {state.totalCorrect} acertos
                  </span>
                  <span className="flex items-center gap-1.5 text-[#ffb3ab]">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#f08074]" />
                    {state.totalErrors} erros
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Weak Keys + Session History */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        <section className="surface-stage rounded-3xl p-6 flex flex-col">
          <div className="flex items-center justify-between gap-3 mb-4">
            <h2 className="font-display text-xl font-semibold text-[var(--ink-primary)] inline-flex items-center gap-2">
              <Keyboard className="w-5 h-5 text-[#f7d87c]" aria-hidden="true" />
              <span>Teclas que você mais erra</span>
            </h2>
            {weakKeys.length > 0 && (
              <button
                type="button"
                onClick={onStartWeakKeys}
                className="glass-btn-amber text-xs font-semibold px-3.5 py-1.5 rounded-lg whitespace-nowrap"
              >
                Treinar teclas
              </button>
            )}
          </div>

          {weakKeys.length === 0 ? (
            <div className="surface-well rounded-2xl p-6 text-center my-auto">
              <Keyboard className="w-6 h-6 text-[#88d4ad] mx-auto mb-2" />
              <p className="text-sm text-[var(--ink-secondary)]">
                Conforme você digitar nas lições e no ditado, vamos destacar aqui as letras que
                mais exigem atenção para um treino focado.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {weakKeys.map((wk) => (
                <div
                  key={wk.key}
                  className="surface-well rounded-2xl p-3 border border-[#f08074]/30 text-center tabular-nums"
                >
                  <kbd className="inline-flex w-9 h-9 items-center justify-center rounded-xl bg-[#f08074]/20 border border-[#f08074]/45 font-mono text-base font-bold text-white uppercase mb-1.5">
                    {wk.key}
                  </kbd>
                  <p className="text-sm font-semibold text-[#ffb3ab]">{wk.errorRate}% erro</p>
                  <p className="text-[11px] text-[var(--ink-muted)]">
                    {wk.errors} err. / {wk.total}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="surface-stage rounded-3xl p-6 flex flex-col">
          <h2 className="font-display text-xl font-semibold text-[var(--ink-primary)] inline-flex items-center gap-2 mb-4">
            <History className="w-5 h-5 text-[#88d4ad]" aria-hidden="true" />
            <span>Histórico de sessões</span>
          </h2>

          {state.lessonHistory.length === 0 ? (
            <div className="surface-well rounded-2xl p-6 text-center my-auto">
              <History className="w-6 h-6 text-[#88d4ad] mx-auto mb-2" />
              <p className="text-sm text-[var(--ink-secondary)]">
                Suas sessões concluídas aparecerão aqui com precisão, velocidade (PPM) e duração.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-white/10">
              {state.lessonHistory.slice(0, 6).map((item, idx) => {
                const topic = getTopicById(item.topicId, state.customModules);
                const resolvedMode: SessionMode =
                  item.mode ?? (item.topicId === 'review' ? 'review' : 'lesson');
                const badge = MODE_BADGE_STYLE[resolvedMode];
                const titleLabel =
                  item.topicId === 'review'
                    ? 'Revisão inteligente'
                    : item.topicId === 'weak-keys'
                      ? 'Treino de teclas fracas'
                      : item.topicId === 'sentences'
                        ? 'Desafio de frases completas'
                        : item.topicId === 'quick'
                          ? 'Revisão rápida (2 min)'
                          : topic?.titlePt ?? item.topicId;

                return (
                  <li
                    key={`${item.completedAt}-${idx}`}
                    className="py-2.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[10px] font-semibold whitespace-nowrap ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                        <p className="text-sm font-semibold text-[var(--ink-primary)] truncate">
                          {titleLabel}
                        </p>
                      </div>
                      <p className="text-xs text-[var(--ink-muted)] tabular-nums mt-0.5">
                        {formatDateTimePt(item.completedAt)} · {formatStudyTimePt(item.durationSeconds)}
                      </p>
                    </div>
                    <div className="text-right shrink-0 tabular-nums">
                      <p className="text-sm font-semibold text-[#88d4ad]">{item.accuracy}%</p>
                      <p className="text-[11px] text-[#fde8a6]">
                        {item.wpm && item.wpm > 0 ? `${item.wpm} PPM` : `${item.wordsMastered} pal.`}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* Struggling Words + Settings */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        <section className="surface-stage rounded-3xl p-6 flex flex-col">
          <div className="flex items-center justify-between gap-3 mb-4">
            <h2 className="font-display text-xl font-semibold text-[var(--ink-primary)]">
              Palavras para reforçar
            </h2>
            {strugglingWords.length > 0 && (
              <button
                type="button"
                onClick={onPracticeStruggling}
                className="glass-btn-violet text-xs font-semibold px-3.5 py-1.5 rounded-lg whitespace-nowrap"
              >
                Revisar agora
              </button>
            )}
          </div>

          {strugglingWords.length === 0 ? (
            <div className="surface-well rounded-2xl p-6 text-center my-auto">
              <CheckCircle2 className="w-6 h-6 text-[#88d4ad] mx-auto mb-2" />
              <p className="text-sm text-[var(--ink-secondary)]">
                Nenhuma palavra com dificuldade registrada ainda. Conforme você praticar, os termos
                que exigirem reforço aparecerão aqui automaticamente.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-white/10">
              {strugglingWords.slice(0, 8).map((wp) => {
                const vocab = getVocabById(wp.wordId, state.customModules);
                if (!vocab) return null;
                return (
                  <li key={wp.wordId} className="py-2.5 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-[var(--ink-primary)]">
                        {vocab.english}{' '}
                        <span className="font-normal text-[var(--ink-muted)]">
                          — {vocab.portuguese}
                        </span>
                      </p>
                      <p className="text-xs text-[var(--ink-muted)] tabular-nums">
                        {wp.errorCount} erro(s) · próxima revisão {formatIntervalPt(wp.intervalDays)}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="surface-stage rounded-3xl p-6 space-y-5">
          <h2 className="font-display text-xl font-semibold text-[var(--ink-primary)]">
            Preferências de estudo e ambiente
          </h2>

          <div className="surface-well rounded-2xl p-4 space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-medium text-[var(--ink-primary)]">
                <Clock className="w-3.5 h-3.5 text-[#88d4ad]" aria-hidden="true" />
                Ciclo natural automático (30 min)
              </span>
              <span className="font-mono tabular-nums text-[#88d4ad]">
                {cycle.periodLabelPt} · {cycle.formattedTime}
              </span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full bg-[#6ec498] transition-all duration-1000"
                style={{ width: `${cyclePct}%` }}
              />
            </div>
            <p className="text-[11px] text-[var(--ink-muted)] leading-relaxed">
              Manhã (00–10m) · Tarde (10–20m) · Entardecer (20–25m) · Noite (25–30m). O ciclo
              continua automaticamente mesmo após recarregar a página.
            </p>
          </div>

          <div className="space-y-3 pt-2 border-t border-white/12">
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm text-[var(--ink-secondary)]">
                Som ambiente da natureza
              </span>
              <button
                type="button"
                onClick={() => onUpdateSettings({ ambientMuted: !state.settings.ambientMuted })}
                className="glass-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium"
              >
                {state.settings.ambientMuted ? (
                  <>
                    <VolumeX className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
                    <span>Silenciado</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="w-3.5 h-3.5 text-[#88d4ad]" />
                    <span>Ativo</span>
                  </>
                )}
              </button>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-xs text-[var(--ink-muted)] w-16">Volume</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={state.settings.ambientMuted ? 0 : state.settings.ambientVolume}
                onChange={(e) =>
                  onUpdateSettings({
                    ambientVolume: parseFloat(e.target.value),
                    ambientMuted: false,
                  })
                }
                aria-label="Volume do áudio ambiente da natureza"
                className="glass-slider flex-1"
              />
              <span className="text-xs font-mono tabular-nums text-[var(--ink-muted)] w-10 text-right">
                {Math.round((state.settings.ambientMuted ? 0 : state.settings.ambientVolume) * 100)}%
              </span>
            </div>
          </div>

          <div className="space-y-3 pt-3 border-t border-white/12">
            <label className="flex items-center justify-between gap-3 text-sm text-[var(--ink-secondary)] cursor-pointer">
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-[#f7d87c]" aria-hidden="true" />
                <span>Voz neural (IA) em inglês americano</span>
              </span>
              <input
                type="checkbox"
                checked={state.settings.useNeuralVoice}
                onChange={(e) => {
                  playUiCue(e.target.checked ? 'toggle_on' : 'toggle_off', state.settings.soundEffects);
                  onUpdateSettings({ useNeuralVoice: e.target.checked });
                }}
                className="w-4 h-4 accent-[#6ec498]"
              />
            </label>
            <label className="flex items-center justify-between gap-3 text-sm text-[var(--ink-secondary)] cursor-pointer">
              <span>Soletrar cada letra ao digitar (opcional)</span>
              <input
                type="checkbox"
                checked={state.settings.letterPronunciation}
                onChange={(e) => {
                  playUiCue(e.target.checked ? 'toggle_on' : 'toggle_off', state.settings.soundEffects);
                  onUpdateSettings({ letterPronunciation: e.target.checked });
                }}
                className="w-4 h-4 accent-[#6ec498]"
              />
            </label>
            <label className="flex items-center justify-between gap-3 text-sm text-[var(--ink-secondary)] cursor-pointer">
              <span>Sons sutis de acerto e erro</span>
              <input
                type="checkbox"
                checked={state.settings.soundEffects}
                onChange={(e) => {
                  if (e.target.checked) playUiCue('toggle_on', true);
                  onUpdateSettings({ soundEffects: e.target.checked });
                }}
                className="w-4 h-4 accent-[#6ec498]"
              />
            </label>
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <span className="text-xs text-[var(--ink-muted)]">Traduções de apoio</span>
              <select
                aria-label="Exibição de traduções de apoio"
                value={state.settings.showTranslations}
                onChange={(e) =>
                  onUpdateSettings({ showTranslations: e.target.value as TranslationVisibility })
                }
                className="glass-input px-3 py-1.5 rounded-lg text-xs font-medium"
              >
                <option value="auto" className="bg-[#121c17]">Automático por nível</option>
                <option value="always" className="bg-[#121c17]">Sempre visíveis</option>
                <option value="hint" className="bg-[#121c17]">Mostrar sob demanda</option>
              </select>
            </div>
          </div>

          <div className="pt-3 border-t border-white/12 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-[var(--ink-muted)]">Meta diária de palavras</span>
              <select
                aria-label="Meta diária de palavras"
                value={state.settings.dailyGoalWords}
                onChange={(e) => onUpdateSettings({ dailyGoalWords: Number(e.target.value) })}
                className="glass-input px-3 py-1.5 rounded-lg text-xs font-medium"
              >
                <option value={8} className="bg-[#121c17]">8 palavras/dia</option>
                <option value={12} className="bg-[#121c17]">12 palavras/dia</option>
                <option value={20} className="bg-[#121c17]">20 palavras/dia</option>
                <option value={30} className="bg-[#121c17]">30 palavras/dia</option>
              </select>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-[var(--ink-muted)]">Meta semanal de palavras</span>
              <select
                aria-label="Meta semanal de palavras"
                value={state.settings.weeklyGoalWords}
                onChange={(e) => onUpdateSettings({ weeklyGoalWords: Number(e.target.value) })}
                className="glass-input px-3 py-1.5 rounded-lg text-xs font-medium"
              >
                <option value={30} className="bg-[#121c17]">30 palavras/semana</option>
                <option value={60} className="bg-[#121c17]">60 palavras/semana</option>
                <option value={90} className="bg-[#121c17]">90 palavras/semana</option>
                <option value={120} className="bg-[#121c17]">120 palavras/semana</option>
              </select>
            </div>
          </div>

          <div className="pt-3 border-t border-white/12 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-[var(--ink-secondary)]">
                Backup local do seu progresso (JSON)
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportBackup}
                  className="glass-btn-sky inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Exportar backup</span>
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="glass-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold"
                >
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Importar backup</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json,.json"
                  className="sr-only"
                  aria-label="Selecionar arquivo JSON de backup"
                  onChange={(e) => void handleImportFile(e.target.files?.[0])}
                />
              </div>
            </div>
            {backupMsg && (
              <p
                className={`text-xs ${
                  backupMsg.ok ? 'text-[#9ce0bd]' : 'text-[#ffb3ab]'
                }`}
              >
                {backupMsg.text}
              </p>
            )}
          </div>

          <div className="pt-3 border-t border-white/12 flex flex-wrap items-center justify-between gap-3">
            <span className="text-[11px] text-[var(--ink-muted)]">
              Vídeos naturais: Mixkit Free Stock Video License
            </span>
            <button
              type="button"
              onClick={onResetAllData}
              className="text-xs font-medium text-[#ffb3ab] underline underline-offset-4"
            >
              Zerar todos os dados locais
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
