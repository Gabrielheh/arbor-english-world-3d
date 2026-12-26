export type TypingStage = 'learn' | 'practice' | 'recall' | 'apply' | 'summary';

export const REQUIRED_PRACTICE_REPS = 3;

export interface CharEvaluation {
  expectedChar: string;
  typedChar: string | null;
  status: 'correct' | 'wrong' | 'pending' | 'current';
}

export interface TypingCheckResult {
  normalizedTarget: string;
  normalizedInput: string;
  isComplete: boolean;
  isExactMatch: boolean;
  hasMismatch: boolean;
  firstErrorIndex: number;
  chars: CharEvaluation[];
}

export function normalizeWordForCompare(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function evaluateTypingInput(target: string, input: string): TypingCheckResult {
  const normalizedTarget = normalizeWordForCompare(target);
  const normalizedInput = input.toLowerCase().replace(/\s+/g, ' ');

  const chars: CharEvaluation[] = [];
  let firstErrorIndex = -1;

  for (let i = 0; i < normalizedTarget.length; i += 1) {
    const expectedChar = normalizedTarget[i];
    const typedChar = i < normalizedInput.length ? normalizedInput[i] : null;

    if (typedChar === null) {
      chars.push({
        expectedChar,
        typedChar: null,
        status: i === normalizedInput.length && firstErrorIndex === -1 ? 'current' : 'pending',
      });
    } else if (typedChar === expectedChar && firstErrorIndex === -1) {
      chars.push({
        expectedChar,
        typedChar,
        status: 'correct',
      });
    } else {
      if (firstErrorIndex === -1) firstErrorIndex = i;
      chars.push({
        expectedChar,
        typedChar,
        status: 'wrong',
      });
    }
  }

  const isExactMatch = normalizedInput === normalizedTarget;
  const hasMismatch =
    firstErrorIndex !== -1 || normalizedInput.length > normalizedTarget.length;

  return {
    normalizedTarget,
    normalizedInput,
    isComplete: normalizedInput.length >= normalizedTarget.length,
    isExactMatch,
    hasMismatch,
    firstErrorIndex:
      firstErrorIndex !== -1
        ? firstErrorIndex
        : normalizedInput.length > normalizedTarget.length
          ? normalizedTarget.length
          : -1,
    chars,
  };
}

/**
 * Generates a short, helpful Portuguese explanation of a typing/recall error.
 */
export function explainTypingErrorPt(target: string, attempt: string): string {
  const expected = normalizeWordForCompare(target);
  const actual = normalizeWordForCompare(attempt);

  if (!actual) {
    return `Digite a palavra em inglês. A forma correta é "${target}".`;
  }
  if (actual === expected) {
    return 'Excelente! Resposta correta.';
  }

  // Missing apostrophe check (e.g. "dont" vs "don't")
  if (expected.includes("'") && actual === expected.replace(/'/g, '')) {
    return `Quase lá! Faltou o apóstrofo em "${target}".`;
  }

  // Extra space or missing space
  if (expected.replace(/\s/g, '') === actual.replace(/\s/g, '')) {
    return `Atenção ao espaçamento: escreve-se "${target}".`;
  }

  // Swapped adjacent letters (transposition)
  if (expected.length === actual.length) {
    let diffs: number[] = [];
    for (let i = 0; i < expected.length; i += 1) {
      if (expected[i] !== actual[i]) diffs.push(i);
    }
    if (
      diffs.length === 2 &&
      diffs[1] === diffs[0] + 1 &&
      expected[diffs[0]] === actual[diffs[1]] &&
      expected[diffs[1]] === actual[diffs[0]]
    ) {
      return `Você inverteu as letras "${actual[diffs[0]]}${actual[diffs[1]]}". O correto é "${expected[diffs[0]]}${expected[diffs[1]]}" em "${target}".`;
    }
    if (diffs.length === 1) {
      const idx = diffs[0];
      return `Atenção à ${idx + 1}ª letra: você digitou "${actual[idx]}", mas o correto é "${expected[idx]}" em "${target}".`;
    }
  }

  // Missing one letter
  if (actual.length === expected.length - 1) {
    for (let i = 0; i < expected.length; i += 1) {
      const candidate = expected.slice(0, i) + expected.slice(i + 1);
      if (candidate === actual) {
        return `Faltou a letra "${expected[i]}" na posição ${i + 1}. A grafia correta é "${target}".`;
      }
    }
  }

  // Extra one letter
  if (actual.length === expected.length + 1) {
    for (let i = 0; i < actual.length; i += 1) {
      const candidate = actual.slice(0, i) + actual.slice(i + 1);
      if (candidate === expected) {
        return `Sobrou a letra "${actual[i]}". A grafia correta é "${target}".`;
      }
    }
  }

  // Double letter hint
  if (/(.)\1/.test(expected) && !/(.)\1/.test(actual)) {
    const match = expected.match(/(.)\1/);
    if (match) {
      return `Atenção à letra dobrada "${match[0]}" em "${target}".`;
    }
  }

  return `Você digitou "${attempt.trim()}", mas a forma correta é "${target}". Observe a grafia e tente novamente.`;
}

export function computeAccuracyPercent(correct: number, errors: number): number {
  const total = correct + errors;
  if (total <= 0) return 100;
  return Math.round((correct / total) * 100);
}

/**
 * Calculates typing speed in words per minute (PPM/WPM) using the standard
 * 5-characters-per-word convention, guarded against early-session spikes.
 */
export function computeTypingWpm(correctChars: number, elapsedMs: number): number {
  if (correctChars < 2 || elapsedMs < 1500) return 0;
  const minutes = elapsedMs / 60_000;
  const raw = Math.round(correctChars / 5 / minutes);
  return Math.max(0, Math.min(180, raw));
}

/**
 * Checks whether a newly typed character at the end of a practice string is correct
 * so audio only pronounces valid letters.
 */
export function getNewlyTypedCorrectLetter(
  target: string,
  prevInput: string,
  nextInput: string
): string | null {
  if (nextInput.length !== prevInput.length + 1) return null;
  const normalizedTarget = normalizeWordForCompare(target);
  const idx = nextInput.length - 1;
  if (idx >= normalizedTarget.length) return null;

  const expectedPrefix = normalizedTarget.slice(0, nextInput.length);
  if (nextInput.toLowerCase() !== expectedPrefix) return null;

  const ch = normalizedTarget[idx];
  if (/[a-z]/.test(ch)) return ch;
  return null;
}

export interface TypingSessionState {
  stage: TypingStage;
  wordIds: string[];
  currentIndex: number;
  practiceReps: number;
  requeueIds: string[];
  masteredInSession: string[];
  mistakesInCurrentWord: number;
  sessionCorrect: number;
  sessionErrors: number;
}

export function createTypingSession(wordIds: string[]): TypingSessionState {
  return {
    stage: 'learn',
    wordIds: [...wordIds],
    currentIndex: 0,
    practiceReps: 0,
    requeueIds: [],
    masteredInSession: [],
    mistakesInCurrentWord: 0,
    sessionCorrect: 0,
    sessionErrors: 0,
  };
}

export function advanceAfterPracticeRep(state: TypingSessionState): TypingSessionState {
  const nextReps = state.practiceReps + 1;
  if (nextReps >= REQUIRED_PRACTICE_REPS) {
    return {
      ...state,
      stage: 'recall',
      practiceReps: REQUIRED_PRACTICE_REPS,
      sessionCorrect: state.sessionCorrect + 1,
    };
  }
  return {
    ...state,
    practiceReps: nextReps,
    sessionCorrect: state.sessionCorrect + 1,
  };
}

export interface ApplicationCloze {
  maskedSentence: string;
  blankTarget: string;
}

/**
 * Replaces the target word or phrase inside its real example sentence with a blank
 * (handles simple verb/plural inflections gracefully while keeping exact target when needed).
 */
export function buildApplicationCloze(exampleEn: string, targetWord: string): ApplicationCloze {
  const cleanTarget = targetWord.trim();
  const escaped = cleanTarget.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const exactRegex = new RegExp(`\\b${escaped}\\b`, 'i');
  if (exactRegex.test(exampleEn)) {
    return {
      maskedSentence: exampleEn.replace(exactRegex, '_____'),
      blankTarget: cleanTarget,
    };
  }

  // Fallback: match simple inflection (e.g., family -> families, make sense -> makes sense)
  const firstWord = cleanTarget.split(/\s+/)[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const inflectedRegex = new RegExp(`\\b${firstWord}[a-z]*\\b`, 'i');
  if (!cleanTarget.includes(' ') && inflectedRegex.test(exampleEn)) {
    const matched = exampleEn.match(inflectedRegex)?.[0] ?? cleanTarget;
    return {
      maskedSentence: exampleEn.replace(inflectedRegex, '_____'),
      blankTarget: matched,
    };
  }

  return {
    maskedSentence: `${exampleEn.replace(/[.?!]\s*$/, '')} — (use: _____)`,
    blankTarget: cleanTarget,
  };
}

export function advanceAfterRecall(
  state: TypingSessionState,
  wasCorrect: boolean
): TypingSessionState {
  const currentWordId = state.wordIds[state.currentIndex];
  const nextRequeue = wasCorrect
    ? state.requeueIds
    : state.requeueIds.includes(currentWordId)
      ? state.requeueIds
      : [...state.requeueIds, currentWordId];

  if (!wasCorrect) {
    // Send user back to re-work only the missed word (learn -> practice -> recall -> apply)
    return {
      ...state,
      stage: 'learn',
      practiceReps: 0,
      mistakesInCurrentWord: state.mistakesInCurrentWord + 1,
      requeueIds: nextRequeue,
      sessionErrors: state.sessionErrors + 1,
    };
  }

  return {
    ...state,
    stage: 'apply',
    practiceReps: 0,
    requeueIds: nextRequeue,
    sessionCorrect: state.sessionCorrect + 1,
  };
}

export function advanceAfterApply(
  state: TypingSessionState,
  wasCorrect: boolean
): TypingSessionState {
  const currentWordId = state.wordIds[state.currentIndex];
  const nextRequeue = wasCorrect
    ? state.requeueIds
    : state.requeueIds.includes(currentWordId)
      ? state.requeueIds
      : [...state.requeueIds, currentWordId];

  if (!wasCorrect) {
    // Stay in apply stage with feedback so learner fixes the word in context without losing lesson progress
    return {
      ...state,
      mistakesInCurrentWord: state.mistakesInCurrentWord + 1,
      requeueIds: nextRequeue,
      sessionErrors: state.sessionErrors + 1,
    };
  }

  const nextMastered = state.masteredInSession.includes(currentWordId)
    ? state.masteredInSession
    : [...state.masteredInSession, currentWordId];

  const isLastWord = state.currentIndex >= state.wordIds.length - 1;
  if (isLastWord) {
    return {
      ...state,
      stage: 'summary',
      practiceReps: 0,
      masteredInSession: nextMastered,
      requeueIds: nextRequeue,
      sessionCorrect: state.sessionCorrect + 1,
    };
  }

  return {
    ...state,
    stage: 'learn',
    currentIndex: state.currentIndex + 1,
    practiceReps: 0,
    mistakesInCurrentWord: 0,
    masteredInSession: nextMastered,
    requeueIds: nextRequeue,
    sessionCorrect: state.sessionCorrect + 1,
  };
}

export interface IpaStressSegment {
  text: string;
  stress: 'none' | 'primary' | 'secondary';
}

/**
 * Splits an American English IPA string into syllable chunks, marking
 * primary (ˈ) and secondary (ˌ) stressed syllables for visual emphasis.
 */
export function parseIpaStressSegments(rawIpa: string): IpaStressSegment[] {
  const inner = rawIpa.trim().replace(/^\/|\/$/g, '');
  if (!inner) return [];

  const segments: IpaStressSegment[] = [];
  let buf = '';
  let currentStress: 'none' | 'primary' | 'secondary' = 'none';

  const flush = () => {
    if (buf) {
      segments.push({ text: buf, stress: currentStress });
      buf = '';
    }
  };

  for (let i = 0; i < inner.length; i += 1) {
    const ch = inner[i];
    if (ch === 'ˈ') {
      flush();
      currentStress = 'primary';
      buf += ch;
    } else if (ch === 'ˌ') {
      flush();
      currentStress = 'secondary';
      buf += ch;
    } else if (ch === '.' || ch === ' ') {
      flush();
      segments.push({ text: ch, stress: 'none' });
      currentStress = 'none';
    } else {
      buf += ch;
    }
  }
  flush();
  return segments;
}
