import { CEFR_ORDER, type AppState, type SkillDomain, type Topic, type VocabItem } from './types';

export interface PersonalizedRecommendation {
  primaryTopic: Topic;
  reasonPt: string;
  weakestSkill: SkillDomain;
  weakestSkillReasonPt: string;
  orderedTopics: Topic[];
}

const SKILL_NAME_PT: Record<SkillDomain, string> = {
  listening: 'Listening (audição)',
  reading: 'Reading (leitura)',
  writing: 'Writing (escrita)',
  speaking: 'Speaking (fala)',
};

// Clear pedagogical step-by-step sequence (never random/shuffled and never starting with Family)
const PEDAGOGICAL_STEP_ORDER: string[] = [
  'verbs',
  'sentences',
  'food',
  'home',
  'shopping',
  'travel',
  'body',
  'people',
  'work',
  'nature',
  'school',
  'family',
  'tech',
  'feelings',
  'conversation',
  'grammar',
];

function getStepRank(topicId: string): number {
  const idx = PEDAGOGICAL_STEP_ORDER.indexOf(topicId);
  return idx >= 0 ? idx : PEDAGOGICAL_STEP_ORDER.length;
}

/**
 * Computes a clear, deterministic step-by-step study path adapted to the learner's CEFR level
 * and actual mistakes — never scrambled and never focused on Family.
 */
export function computePersonalizedPlan(
  state: AppState,
  topics: Topic[],
  allWords: VocabItem[]
): PersonalizedRecommendation {
  const userIdx = CEFR_ORDER.indexOf(state.level);
  const diag = state.diagnostic;

  // Detect weakest skill from live practice + diagnostic
  const skillScores: { domain: SkillDomain; score: number }[] = (
    ['listening', 'reading', 'writing', 'speaking'] as SkillDomain[]
  ).map((domain) => {
    const stat = state.skills[domain];
    if (stat.attempts >= 1) {
      return { domain, score: stat.scoreSum / stat.attempts };
    }
    const diagStat =
      diag && domain !== 'writing' ? diag.breakdown[domain] : undefined;
    if (diagStat && diagStat.asked > 0) {
      return { domain, score: (diagStat.correct / diagStat.asked) * 100 };
    }
    return { domain, score: 65 };
  });
  skillScores.sort((a, b) => a.score - b.score);
  const weakestSkill = skillScores[0].domain;

  const grammarWeak = Boolean(
    diag && diag.breakdown.grammar.asked > 0 && diag.breakdown.grammar.correct / diag.breakdown.grammar.asked < 0.65
  );

  const scoredTopics = topics.map((topic) => {
    const words = allWords.filter((w) => w.topicId === topic.id);
    const completed = state.completedTopics.includes(topic.id);

    // Clear level proximity band: topics suited to the user's current level come first
    const minLevelDist = Math.min(
      ...topic.levels.map((lv) => Math.abs(CEFR_ORDER.indexOf(lv) - userIdx))
    );
    const startLevelIdx = CEFR_ORDER.indexOf(topic.levels[0]);

    let strugglingCount = 0;
    let errorCount = 0;
    let practicedCount = 0;
    for (const w of words) {
      const wp = state.wordProgress[w.id];
      if (!wp) continue;
      practicedCount += wp.correctCount > 0 ? 1 : 0;
      errorCount += wp.errorCount;
      if (wp.status === 'struggling') strugglingCount += 1;
    }

    // Priority tier (lower = earlier in the step-by-step path)
    let tier = 2; // upcoming
    if (strugglingCount > 0 && !completed) {
      tier = 0; // needs reinforcement first
    } else if (!completed && practicedCount > 0) {
      tier = 0; // continue in-progress step
    } else if (!completed && minLevelDist === 0) {
      tier = 1; // current level sequence
    } else if (completed) {
      tier = 4; // completed steps sit cleanly at the end or retain their progress
    } else if (minLevelDist === 1) {
      tier = 2;
    } else {
      tier = 3;
    }

    // Grammar nudge keeps core verbs/sentences at the very start if grammar is weak
    const grammarBoost =
      grammarWeak && !completed && (topic.category === 'grammar' || topic.id === 'verbs' || topic.id === 'sentences')
        ? -0.5
        : 0;

    return {
      topic,
      tier: tier + grammarBoost,
      minLevelDist,
      startLevelIdx,
      stepRank: getStepRank(topic.id),
      strugglingCount,
      errorCount,
      practicedCount,
      completed,
    };
  });

  scoredTopics.sort((a, b) => {
    if (a.tier !== b.tier) return a.tier - b.tier;
    if (a.strugglingCount !== b.strugglingCount) return b.strugglingCount - a.strugglingCount;
    if (a.practicedCount > 0 !== b.practicedCount > 0) return a.practicedCount > 0 ? -1 : 1;
    if (a.minLevelDist !== b.minLevelDist) return a.minLevelDist - b.minLevelDist;
    if (a.stepRank !== b.stepRank) return a.stepRank - b.stepRank;
    return a.startLevelIdx - b.startLevelIdx;
  });

  const top = scoredTopics[0];

  let reasonPt: string;
  if (top.strugglingCount > 0) {
    reasonPt = `Priorizado porque você teve ${top.strugglingCount} ${top.strugglingCount === 1 ? 'palavra com dificuldade' : 'palavras com dificuldade'} neste passo.`;
  } else if (top.practicedCount > 0 && !top.completed) {
    reasonPt = 'Continue de onde parou para concluir este passo antes de avançar ao próximo.';
  } else if (grammarWeak && top.topic.category === 'grammar') {
    reasonPt = 'Definido como seu primeiro passo porque seu diagnóstico indicou oportunidade de reforçar verbos e frases.';
  } else if (!top.completed) {
    reasonPt = `Trilha sequencial organizada para o seu nível ${state.level}, um passo de cada vez.`;
  } else {
    reasonPt = 'Você já concluiu os passos principais deste nível — revise ou avance ao próximo.';
  }

  const weakestSkillReasonPt =
    skillScores[0].score < 60
      ? `Dica adicional: reforce ${SKILL_NAME_PT[weakestSkill]} na aba Praticar.`
      : `Quando quiser variar, pratique ${SKILL_NAME_PT[weakestSkill]} na aba Praticar.`;

  return {
    primaryTopic: top.topic,
    reasonPt,
    weakestSkill,
    weakestSkillReasonPt,
    orderedTopics: scoredTopics.map((s) => s.topic),
  };
}
