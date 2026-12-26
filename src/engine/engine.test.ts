import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialWordProgress,
  updateWordReview,
  getDueReviewWordIds,
  getReviewPriority,
  groupDueWordsByDifficulty,
} from './srs';
import {
  evaluateTypingInput,
  explainTypingErrorPt,
  getNewlyTypedCorrectLetter,
  createTypingSession,
  advanceAfterPracticeRep,
  advanceAfterRecall,
  advanceAfterApply,
  buildApplicationCloze,
  computeTypingWpm,
  parseIpaStressSegments,
  REQUIRED_PRACTICE_REPS,
} from './typing';
import {
  buildInlineDrillText,
  evaluateInlineDrill,
  getFingerHintForChar,
  getKeyDefForChar,
} from './keyboard';
import {
  DIAGNOSTIC_POOL,
  createAdaptiveDiagnosticState,
  selectNextDiagnosticQuestion,
  recordDiagnosticAnswer,
  computeDiagnosticResult,
  isFillAnswerCorrect,
} from './diagnostic';
import { evaluateWritingResponse } from './writingEval';
import { compareSpokenPhrase, pickBestTranscript } from './speechEval';
import { WRITING_PROMPTS } from './skillsContent';
import {
  CYCLE_DURATION_MS,
  getNatureCycleState,
} from './natureCycle';
import { computePersonalizedPlan } from './personalization';
import {
  createDefaultAppState,
  exportAppStateJson,
  getLastNDaysCalendar,
  getWeakKeys,
  getWeeklyProgressSummary,
  isTopicFullyCompleted,
  mergeKeyStats,
  parseAndValidateBackupJson,
  recordDailyActivity,
  shouldTriggerDailyGoalCelebration,
} from './storage';
import {
  TOPICS,
  VOCAB_ITEMS,
  getAllTopics,
  getTopicById,
  getVocabById,
  getVocabForTopic,
  getWordsForQuickReview,
  getWordsForSentenceDrill,
  getWordsForSession,
  getWordsForWeakKeys,
} from './curriculum';

test('SM-2 spaced repetition increases intervals on correct recall and resets on lapse', () => {
  const t0 = 1_700_000_000_000;
  let wp = createInitialWordProgress('fam-1', t0);
  wp = updateWordReview(wp, 'fam-1', 5, t0);
  assert.equal(wp.reps, 1);
  assert.equal(wp.intervalDays, 2);
  assert.equal(wp.status, 'learning');

  wp = updateWordReview(wp, 'fam-1', 5, t0);
  assert.equal(wp.reps, 2);
  assert.equal(wp.intervalDays, 6);

  wp = updateWordReview(wp, 'fam-1', 5, t0);
  assert.equal(wp.reps, 3);
  assert.ok(wp.intervalDays >= 10);
  assert.equal(wp.status, 'mastered');

  // Now simulate forgetting the word
  wp = updateWordReview(wp, 'fam-1', 1, t0);
  assert.equal(wp.reps, 0);
  assert.equal(wp.intervalDays, 0);
  assert.equal(wp.lapses, 1);
  assert.equal(wp.status, 'struggling');
});

test('getDueReviewWordIds prioritizes struggling words ahead of mastered words', () => {
  const now = 1_700_000_000_000;
  const mastered = updateWordReview(
    updateWordReview(updateWordReview(undefined, 'a', 5, now - 10_000_000), 'a', 5, now - 5_000_000),
    'a',
    5,
    now - 1_000_000
  );
  const struggling = updateWordReview(undefined, 'b', 1, now - 500_000);

  assert.ok(getReviewPriority(struggling, now) > getReviewPriority(mastered, now));
  const due = getDueReviewWordIds({ a: mastered, b: struggling }, 10, now);
  assert.deepEqual(due, ['b']);
});

test('typing evaluator detects exact match, wrong letter, and extra characters', () => {
  const ok = evaluateTypingInput('family', 'fam');
  assert.equal(ok.hasMismatch, false);
  assert.equal(ok.isComplete, false);
  assert.equal(ok.chars[0].status, 'correct');
  assert.equal(ok.chars[3].status, 'current');

  const wrong = evaluateTypingInput('family', 'fxm');
  assert.equal(wrong.hasMismatch, true);
  assert.equal(wrong.firstErrorIndex, 1);
  assert.equal(wrong.chars[1].status, 'wrong');

  const done = evaluateTypingInput('family', 'Family');
  assert.equal(done.isExactMatch, true);
  assert.equal(done.hasMismatch, false);
});

test('getNewlyTypedCorrectLetter returns only valid next letter', () => {
  assert.equal(getNewlyTypedCorrectLetter('family', '', 'f'), 'f');
  assert.equal(getNewlyTypedCorrectLetter('family', 'f', 'fa'), 'a');
  assert.equal(getNewlyTypedCorrectLetter('family', 'f', 'fx'), null);
  assert.equal(getNewlyTypedCorrectLetter('family', 'fa', 'f'), null);
});

test('explainTypingErrorPt gives targeted hints for common mistakes', () => {
  const swap = explainTypingErrorPt('family', 'faimly');
  assert.match(swap, /inverteu/i);

  const missing = explainTypingErrorPt('family', 'fmily');
  assert.match(missing, /Faltou/i);

  const doubleLetter = explainTypingErrorPt('coffee', 'cofee');
  assert.match(doubleLetter, /Faltou|dobrada/i);
});

test('typing session requires 3 practice reps, recall, and Stage 4 apply before summary', () => {
  let session = createTypingSession(['w1', 'w2']);
  session = { ...session, stage: 'practice' };

  for (let i = 0; i < REQUIRED_PRACTICE_REPS - 1; i += 1) {
    session = advanceAfterPracticeRep(session);
    assert.equal(session.stage, 'practice');
  }
  session = advanceAfterPracticeRep(session);
  assert.equal(session.stage, 'recall');

  // Failing recall returns to learn stage and marks word as requeued without losing index
  session = advanceAfterRecall(session, false);
  assert.equal(session.stage, 'learn');
  assert.equal(session.currentIndex, 0);
  assert.ok(session.requeueIds.includes('w1'));

  // Passing recall moves to Stage 4 apply
  session = advanceAfterRecall(session, true);
  assert.equal(session.stage, 'apply');
  assert.equal(session.currentIndex, 0);

  // Wrong apply stays in apply stage so learner corrects inline
  session = advanceAfterApply(session, false);
  assert.equal(session.stage, 'apply');
  assert.equal(session.currentIndex, 0);

  // Passing apply advances to second word
  session = advanceAfterApply(session, true);
  assert.equal(session.currentIndex, 1);
  assert.equal(session.stage, 'learn');

  session = advanceAfterRecall(session, true);
  assert.equal(session.stage, 'apply');
  session = advanceAfterApply(session, true);
  assert.equal(session.stage, 'summary');
  assert.deepEqual(session.masteredInSession, ['w1', 'w2']);

  const cloze = buildApplicationCloze('My family lives near the park.', 'family');
  assert.equal(cloze.maskedSentence, 'My _____ lives near the park.');
  assert.equal(cloze.blankTarget, 'family');
});

test('adaptive diagnostic moves up on right answers and stays A1 on missed answers', () => {
  let highState = createAdaptiveDiagnosticState();
  for (let i = 0; i < 6; i += 1) {
    const q = selectNextDiagnosticQuestion(highState);
    assert.ok(q);
    highState = recordDiagnosticAnswer(highState, q, true);
  }
  const highRes = computeDiagnosticResult(highState, { tested: true, correct: true });
  assert.ok(['B2', 'C1', 'C2'].includes(highRes.level));

  let lowState = createAdaptiveDiagnosticState();
  for (let i = 0; i < 6; i += 1) {
    const q = selectNextDiagnosticQuestion(lowState);
    assert.ok(q);
    lowState = recordDiagnosticAnswer(lowState, q, false);
  }
  const lowRes = computeDiagnosticResult(lowState, { tested: false, correct: false });
  assert.equal(lowRes.level, 'A1');
  assert.equal(lowRes.speakingSkipped, true);
});

test('writing evaluator rewards complete English sentences and flags empty input', () => {
  const prompt = WRITING_PROMPTS[0];
  const empty = evaluateWritingResponse(prompt, '   ');
  assert.equal(empty.passed, false);
  assert.equal(empty.score, 0);

  const strong = evaluateWritingResponse(prompt, 'My name is Lucas and I like music and coffee every day.');
  assert.equal(strong.passed, true);
  assert.ok(strong.score >= 70);
});

test('compareSpokenPhrase handles exact and slightly noisy speech recognition output', () => {
  const exact = compareSpokenPhrase(
    'My family lives near the quiet park.',
    'my family lives near the quiet park'
  );
  assert.equal(exact.similarityPercent, 100);
  assert.equal(exact.passed, true);

  const partial = compareSpokenPhrase(
    'Good morning how are you today',
    'good morning today'
  );
  assert.equal(partial.passed, false);
  assert.ok(partial.wordDiffs.some((w) => !w.matched));
});

test('getNatureCycleState follows 30-min morning/afternoon/dusk/night schedule and wraps cleanly', () => {
  const anchor = 1_700_000_000_000;
  const min = 60_000;

  assert.equal(getNatureCycleState(anchor, anchor + 0 * min).period, 'morning');
  assert.equal(getNatureCycleState(anchor, anchor + 9 * min).period, 'morning');
  assert.equal(getNatureCycleState(anchor, anchor + 10 * min).period, 'afternoon');
  assert.equal(getNatureCycleState(anchor, anchor + 19 * min).period, 'afternoon');
  assert.equal(getNatureCycleState(anchor, anchor + 20 * min).period, 'dusk');
  assert.equal(getNatureCycleState(anchor, anchor + 24 * min).period, 'dusk');
  assert.equal(getNatureCycleState(anchor, anchor + 25 * min).period, 'night');
  assert.equal(getNatureCycleState(anchor, anchor + 29 * min).period, 'night');

  // Wraps back to morning at exactly 30 minutes
  const wrapped = getNatureCycleState(anchor, anchor + CYCLE_DURATION_MS + 30_000);
  assert.equal(wrapped.period, 'morning');
  assert.equal(wrapped.formattedTime, '00:30');
});

test('computePersonalizedPlan adapts dynamically to grammar weaknesses and struggling words', () => {
  assert.equal(TOPICS.length, 16);
  assert.ok(VOCAB_ITEMS.length >= 140);

  // Learner weak in grammar gets grammar/verbs/sentences prioritized
  const grammarWeakState = createDefaultAppState('A2');
  grammarWeakState.diagnostic = {
    completedAt: 1001,
    level: 'A2',
    scorePercent: 50,
    speakingSkipped: true,
    breakdown: {
      vocabulary: { asked: 2, correct: 2 },
      grammar: { asked: 2, correct: 0 },
      reading: { asked: 2, correct: 1 },
      listening: { asked: 2, correct: 1 },
      speaking: { asked: 0, correct: 0 },
    },
  };
  const grammarPlan = computePersonalizedPlan(grammarWeakState, TOPICS, VOCAB_ITEMS);
  assert.equal(grammarPlan.primaryTopic.category, 'grammar');

  // Learner with struggling words inside travel gets travel pulled upward
  const travelState = createDefaultAppState('B1');
  travelState.wordProgress = {
    'trv-1': { ...updateWordReview(undefined, 'trv-1', 1, 1000), errorCount: 4 },
    'trv-2': { ...updateWordReview(undefined, 'trv-2', 1, 1000), errorCount: 3 },
  };
  const travelPlan = computePersonalizedPlan(travelState, TOPICS, VOCAB_ITEMS);
  assert.equal(travelPlan.primaryTopic.id, 'travel');

  // Fresh A1 learner gets a clear deterministic step-by-step start that is not Family
  const freshA1Plan = computePersonalizedPlan(createDefaultAppState('A1'), TOPICS, VOCAB_ITEMS);
  assert.notEqual(freshA1Plan.primaryTopic.id, 'family');
  assert.equal(freshA1Plan.primaryTopic.id, 'verbs');
});

test('all diagnostic questions include bilingual PT-BR support without leaking listening transcripts', () => {
  assert.ok(DIAGNOSTIC_POOL.length >= 18);
  const fillQuestions = DIAGNOSTIC_POOL.filter((q) => q.type === 'fill');
  assert.ok(fillQuestions.length >= 3);

  for (const q of DIAGNOSTIC_POOL) {
    assert.ok(q.instructionPt && q.instructionPt.length > 5, `Missing instructionPt on ${q.id}`);
    assert.ok(q.translationPt && q.translationPt.length > 5, `Missing translationPt on ${q.id}`);

    if (q.skill === 'listening' && q.audioText) {
      assert.ok(
        !q.translationPt.toLowerCase().includes(q.audioText.toLowerCase()),
        `Transcript leaked in ${q.id}`
      );
      assert.ok(
        !q.instructionPt.toLowerCase().includes(q.audioText.toLowerCase()),
        `Transcript leaked in instructionPt of ${q.id}`
      );
    }
  }

  const sampleFill = fillQuestions[0];
  assert.equal(isFillAnswerCorrect(sampleFill, `  ${sampleFill.acceptedAnswers![0].toUpperCase()}. `), true);
  assert.equal(isFillAnswerCorrect(sampleFill, 'wronganswer'), false);
});

test('inline 3x drill and finger hint map work like AgileFingers touch-typing cards', () => {
  assert.equal(buildInlineDrillText('Body', 3), 'body body body');

  const start = evaluateInlineDrill('body', '', 3);
  assert.equal(start.expectedChar, 'b');
  assert.equal(start.completedReps, 0);
  assert.equal(start.hasMismatch, false);

  const afterFirst = evaluateInlineDrill('body', 'body', 3);
  assert.equal(afterFirst.completedReps, 1);
  assert.equal(afterFirst.expectedChar, ' ');
  assert.equal(afterFirst.isComplete, false);

  const mismatch = evaluateInlineDrill('body', 'bx', 3);
  assert.equal(mismatch.hasMismatch, true);
  assert.equal(mismatch.matchedLength, 1);
  assert.equal(mismatch.expectedChar, 'o');

  const complete = evaluateInlineDrill('body', 'body body body', 3);
  assert.equal(complete.isComplete, true);
  assert.equal(complete.completedReps, 3);
  assert.equal(complete.expectedChar, null);

  assert.equal(getKeyDefForChar('f')?.homeRowBump, true);
  assert.equal(getKeyDefForChar('j')?.homeRowBump, true);
  assert.equal(getFingerHintForChar(' ')?.keyLabel, 'Espaço');
  assert.equal(getFingerHintForChar('b')?.fingerLabelPt, 'Indicador esquerdo');
});

test('daily goal celebration triggers only once per day when reaching the goal', () => {
  assert.equal(shouldTriggerDailyGoalCelebration(10, 11, 12, null, '2026-12-25'), false);
  assert.equal(shouldTriggerDailyGoalCelebration(11, 12, 12, null, '2026-12-25'), true);
  assert.equal(shouldTriggerDailyGoalCelebration(12, 13, 12, '2026-12-25', '2026-12-25'), false);
  assert.equal(shouldTriggerDailyGoalCelebration(0, 12, 12, '2026-12-24', '2026-12-25'), true);
  assert.equal(shouldTriggerDailyGoalCelebration(0, 5, 0, null, '2026-12-25'), false);
});

test('computeTypingWpm calculates realistic PPM without early spikes', () => {
  assert.equal(computeTypingWpm(1, 5000), 0);
  assert.equal(computeTypingWpm(10, 500), 0);
  // 50 chars = 10 standard words in 12s (0.2 min) => 50 WPM
  assert.equal(computeTypingWpm(50, 12_000), 50);
  // Clamped safely
  assert.equal(computeTypingWpm(5000, 10_000), 180);
});

test('isTopicFullyCompleted requires every word practiced and getWordsForSession prioritizes unpracticed', () => {
  const topicWords = getVocabForTopic('verbs');
  const ids = topicWords.map((w) => w.id);
  const progress: Record<string, ReturnType<typeof updateWordReview>> = {};
  const firstId = ids[0];
  progress[firstId] = updateWordReview(undefined, firstId, 5, 1_700_000_000_000);

  // Only 1 word practiced => topic is NOT completed yet
  assert.equal(isTopicFullyCompleted(ids, progress), false);

  // Next session puts unpracticed words ahead of the practiced one
  const sessionWords = getWordsForSession('verbs', 'A1', 5, progress);
  assert.ok(!sessionWords.some((w) => w.id === firstId));

  // Mark every remaining word practiced => topic IS completed
  for (const id of ids) {
    progress[id] = updateWordReview(progress[id], id, 5, 1_700_000_000_000);
  }
  assert.equal(isTopicFullyCompleted(ids, progress), true);
});

test('mergeKeyStats, getWeakKeys, and getWordsForWeakKeys identify and target error-prone letters', () => {
  let stats = mergeKeyStats({}, { e: { hits: 2, errors: 3 }, a: { hits: 9, errors: 1 }, z: { hits: 0, errors: 2 } });
  stats = mergeKeyStats(stats, { e: { hits: 1, errors: 1 } });

  const weak = getWeakKeys(stats, 2, 5);
  assert.equal(weak[0].key, 'z');
  assert.equal(weak[0].errorRate, 100);
  assert.equal(weak[1].key, 'e');
  assert.equal(weak[1].errors, 4);

  const targeted = getWordsForWeakKeys(weak.map((w) => w.key), 'A1', 5);
  assert.equal(targeted.length, 5);
  assert.ok(targeted.every((w) => /[ze]/i.test(w.english)));
});

test('recordDailyActivity and getLastNDaysCalendar build a 28-day heatmap', () => {
  const ref = new Date('2026-12-25T12:00:00');
  let activity = recordDailyActivity({}, '2026-12-25', { words: 12, sessions: 1, seconds: 180 });
  activity = recordDailyActivity(activity, '2026-12-24', { words: 4, sessions: 1, seconds: 60 });

  const cal = getLastNDaysCalendar(activity, 12, 28, ref);
  assert.equal(cal.length, 28);
  assert.equal(cal[27].date, '2026-12-25');
  assert.equal(cal[27].isToday, true);
  assert.equal(cal[27].intensity, 4);
  assert.equal(cal[26].date, '2026-12-24');
  assert.equal(cal[26].intensity, 2);
  assert.equal(cal[0].intensity, 0);
});

test('exportAppStateJson and parseAndValidateBackupJson round-trip cleanly and reject invalid input', () => {
  const base = createDefaultAppState('B1');
  base.customModules = [
    {
      topic: {
        id: 'custom-work-1',
        titlePt: 'Inglês para reuniões',
        titleEn: 'Meetings English',
        description: 'Expressões úteis para calls em inglês americano.',
        levels: ['B1'],
        category: 'conversation',
        estimatedMinutes: 8,
      },
      words: [
        {
          id: 'custom-work-1-w1',
          topicId: 'custom-work-1',
          level: 'B1',
          english: 'agenda',
          portuguese: 'Pauta',
          ipa: '/əˈdʒen.də/',
          partOfSpeech: 'substantivo',
          exampleEn: 'Let us review the agenda before we start.',
          examplePt: 'Vamos revisar a pauta antes de começar.',
          tip: 'Muito usado em reuniões de equipe.',
        },
      ],
      createdAt: 1_700_000_000_000,
    },
  ];
  base.wordProgress['custom-work-1-w1'] = updateWordReview(undefined, 'custom-work-1-w1', 5, 1_700_000_000_000);

  const json = exportAppStateJson(base);
  const imported = parseAndValidateBackupJson(json);
  assert.equal(imported.ok, true);
  if (imported.ok) {
    assert.equal(imported.state.level, 'B1');
    assert.equal(imported.summary.customModules, 1);
    assert.equal(imported.summary.words, 1);
    assert.equal(imported.state.customModules[0].words[0].english, 'agenda');
  }

  assert.equal(parseAndValidateBackupJson('').ok, false);
  assert.equal(parseAndValidateBackupJson('{bad json').ok, false);
  assert.equal(parseAndValidateBackupJson('{"foo":"bar"}').ok, false);
});

test('custom modules integrate cleanly with curriculum lookups', () => {
  const custom = {
    topic: {
      id: 'custom-travel',
      titlePt: 'Aeroporto',
      titleEn: 'Airport',
      description: 'Vocabulário de viagem.',
      levels: ['A2' as const],
      category: 'vocabulary' as const,
      estimatedMinutes: 6,
    },
    words: [
      {
        id: 'custom-travel-w1',
        topicId: 'custom-travel',
        level: 'A2' as const,
        english: 'boarding pass',
        portuguese: 'Cartão de embarque',
        ipa: '/ˈbɔːr.dɪŋ pæs/',
        partOfSpeech: 'substantivo',
        exampleEn: 'Please keep your boarding pass ready at the gate.',
        examplePt: 'Mantenha seu cartão de embarque pronto no portão.',
        tip: 'No aeroporto americano, você sempre ouve "boarding pass".',
      },
    ],
    createdAt: 1_700_000_000_000,
  };

  assert.equal(getAllTopics([custom]).length, TOPICS.length + 1);
  assert.equal(getTopicById('custom-travel', [custom])?.titlePt, 'Aeroporto');
  assert.equal(getVocabById('custom-travel-w1', [custom])?.english, 'boarding pass');
  assert.equal(getVocabForTopic('custom-travel', [custom]).length, 1);
});

test('getWordsForSentenceDrill and getWordsForQuickReview prioritize struggling and due words', () => {
  const t0 = 1_700_000_000_000;
  const wp: Record<string, ReturnType<typeof updateWordReview>> = {};
  wp['vrb-3'] = {
    ...updateWordReview(undefined, 'vrb-3', 1, t0 - 86400_000),
    status: 'struggling',
    dueAt: t0 - 1000,
    errorCount: 3,
  };

  const sentences = getWordsForSentenceDrill('A2', wp, 5);
  assert.equal(sentences.length, 5);
  assert.equal(sentences[0].id, 'vrb-3');
  assert.ok(sentences.every((s) => s.exampleEn.trim().split(/\s+/).length >= 4));

  const quick = getWordsForQuickReview('A2', wp, 8, undefined, t0);
  assert.equal(quick.length, 8);
  assert.equal(quick[0].id, 'vrb-3');
});

test('compareSpokenPhrase handles contractions, homophones, numbers, and pickBestTranscript chooses best match', () => {
  const contraction = compareSpokenPhrase("I'm going to meet two friends at four.", "I am gonna meet 2 friends at for");
  assert.equal(contraction.passed, true);
  assert.equal(contraction.similarityPercent, 100);

  const dontMatch = compareSpokenPhrase("Don't worry, it's easy!", "Do not worry it is easy");
  assert.equal(dontMatch.passed, true);
  assert.equal(dontMatch.similarityPercent, 100);

  const best = pickBestTranscript(
    ['I wood like a cup off coffee', 'I would like a cup of coffee'],
    'I would like a cup of coffee, please.'
  );
  assert.equal(best, 'I would like a cup of coffee');
});

test('letterPronunciation defaults to false and migrates off from schemaVersion 4 backups', () => {
  const fresh = createDefaultAppState('A1');
  assert.equal(fresh.settings.letterPronunciation, false);

  const legacy = createDefaultAppState('A2');
  legacy.schemaVersion = 4;
  legacy.settings.letterPronunciation = true;
  const restored = parseAndValidateBackupJson(JSON.stringify(legacy));
  assert.equal(restored.ok, true);
  if (restored.ok) {
    assert.equal(restored.state.settings.letterPronunciation, false);
    assert.equal(restored.state.level, 'A2');
  }
});

test('parseIpaStressSegments highlights primary and secondary stressed syllables', () => {
  const segs = parseIpaStressSegments('/ˌɪn.fərˈmeɪ.ʃən/');
  const primary = segs.find((s) => s.stress === 'primary');
  const secondary = segs.find((s) => s.stress === 'secondary');
  assert.ok(primary && primary.text.includes('ˈmeɪ'));
  assert.ok(secondary && secondary.text.includes('ˌɪn'));

  const plain = parseIpaStressSegments('/kæt/');
  assert.equal(plain.length, 1);
  assert.equal(plain[0].stress, 'none');
});

test('compareSpokenPhrase returns detailed word-by-word status, heard word, and PT-BR pronunciation tips', () => {
  const res = compareSpokenPhrase(
    'I think the water is here',
    'I tink the wter is'
  );
  const thinkDiff = res.wordDiffs.find((d) => d.word.toLowerCase() === 'think');
  assert.ok(thinkDiff);
  assert.equal(thinkDiff.status, 'close');
  assert.equal(thinkDiff.heard, 'tink');
  assert.ok(thinkDiff.tipPt && thinkDiff.tipPt.length > 5);

  const hereDiff = res.wordDiffs.find((d) => d.word.toLowerCase() === 'here');
  assert.ok(hereDiff);
  assert.equal(hereDiff.status, 'missing');
  assert.ok(hereDiff.tipPt && hereDiff.tipPt.length > 5);

  const exactDiff = res.wordDiffs.find((d) => d.word.toLowerCase() === 'the');
  assert.equal(exactDiff?.status, 'exact');
});

test('getWeeklyProgressSummary rolls up the last 7 days and clamps percent at 100', () => {
  const ref = new Date('2026-12-26T12:00:00');
  let activity = recordDailyActivity({}, '2026-12-26', { words: 15, sessions: 1, seconds: 120 });
  activity = recordDailyActivity(activity, '2026-12-24', { words: 20, sessions: 1, seconds: 200 });
  activity = recordDailyActivity(activity, '2026-12-20', { words: 10, sessions: 1, seconds: 90 });
  // Outside 7-day rolling window (Dec 19 is 7 days earlier)
  activity = recordDailyActivity(activity, '2026-12-19', { words: 50, sessions: 2, seconds: 500 });

  const summary = getWeeklyProgressSummary(activity, 60, ref);
  assert.equal(summary.wordsThisWeek, 45);
  assert.equal(summary.activeDays, 3);
  assert.equal(summary.remaining, 15);
  assert.equal(summary.percent, 75);

  const met = getWeeklyProgressSummary(activity, 30, ref);
  assert.equal(met.percent, 100);
  assert.equal(met.remaining, 0);
});

test('groupDueWordsByDifficulty splits items into hard, reinforcing, and consolidating buckets', () => {
  const now = 1_700_000_000_000;
  const hardWp = updateWordReview(undefined, 'w-hard', 1, now);
  const reinfWp = updateWordReview(undefined, 'w-reinf', 4, now);
  let consWp = updateWordReview(undefined, 'w-cons', 5, now);
  consWp = updateWordReview(consWp, 'w-cons', 5, now);

  const buckets = groupDueWordsByDifficulty(
    [{ id: 'w-hard' }, { id: 'w-reinf' }, { id: 'w-cons' }, { id: 'w-unseen' }],
    { 'w-hard': hardWp, 'w-reinf': reinfWp, 'w-cons': consWp }
  );

  assert.deepEqual(buckets.hard.map((w) => w.id), ['w-hard']);
  assert.deepEqual(buckets.reinforcing.map((w) => w.id), ['w-reinf', 'w-unseen']);
  assert.deepEqual(buckets.consolidating.map((w) => w.id), ['w-cons']);
});





