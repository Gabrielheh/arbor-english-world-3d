export type FingerId =
  | 'left-pinky'
  | 'left-ring'
  | 'left-middle'
  | 'left-index'
  | 'thumb'
  | 'right-index'
  | 'right-middle'
  | 'right-ring'
  | 'right-pinky';

export interface FingerInfo {
  id: FingerId;
  labelPt: string;
  shortPt: string;
}

export const FINGER_LABELS: Record<FingerId, FingerInfo> = {
  'left-pinky': { id: 'left-pinky', labelPt: 'Mínimo esquerdo', shortPt: 'Mín. esq.' },
  'left-ring': { id: 'left-ring', labelPt: 'Anelar esquerdo', shortPt: 'Anel. esq.' },
  'left-middle': { id: 'left-middle', labelPt: 'Médio esquerdo', shortPt: 'Méd. esq.' },
  'left-index': { id: 'left-index', labelPt: 'Indicador esquerdo', shortPt: 'Ind. esq.' },
  thumb: { id: 'thumb', labelPt: 'Polegar', shortPt: 'Polegar' },
  'right-index': { id: 'right-index', labelPt: 'Indicador direito', shortPt: 'Ind. dir.' },
  'right-middle': { id: 'right-middle', labelPt: 'Médio direito', shortPt: 'Méd. dir.' },
  'right-ring': { id: 'right-ring', labelPt: 'Anelar direito', shortPt: 'Anel. dir.' },
  'right-pinky': { id: 'right-pinky', labelPt: 'Mínimo direito', shortPt: 'Mín. dir.' },
};

export interface KeyDef {
  id: string;
  label: string;
  char?: string;
  width?: number; // relative flex width
  finger: FingerId;
  homeRowBump?: boolean;
}

export const KEYBOARD_ROWS: KeyDef[][] = [
  [
    { id: '1', label: '1', char: '1', finger: 'left-pinky' },
    { id: '2', label: '2', char: '2', finger: 'left-ring' },
    { id: '3', label: '3', char: '3', finger: 'left-middle' },
    { id: '4', label: '4', char: '4', finger: 'left-index' },
    { id: '5', label: '5', char: '5', finger: 'left-index' },
    { id: '6', label: '6', char: '6', finger: 'right-index' },
    { id: '7', label: '7', char: '7', finger: 'right-index' },
    { id: '8', label: '8', char: '8', finger: 'right-middle' },
    { id: '9', label: '9', char: '9', finger: 'right-ring' },
    { id: '0', label: '0', char: '0', finger: 'right-pinky' },
    { id: '-', label: '-', char: '-', finger: 'right-pinky' },
    { id: 'Backspace', label: '←', width: 1.7, finger: 'right-pinky' },
  ],
  [
    { id: 'q', label: 'Q', char: 'q', finger: 'left-pinky' },
    { id: 'w', label: 'W', char: 'w', finger: 'left-ring' },
    { id: 'e', label: 'E', char: 'e', finger: 'left-middle' },
    { id: 'r', label: 'R', char: 'r', finger: 'left-index' },
    { id: 't', label: 'T', char: 't', finger: 'left-index' },
    { id: 'y', label: 'Y', char: 'y', finger: 'right-index' },
    { id: 'u', label: 'U', char: 'u', finger: 'right-index' },
    { id: 'i', label: 'I', char: 'i', finger: 'right-middle' },
    { id: 'o', label: 'O', char: 'o', finger: 'right-ring' },
    { id: 'p', label: 'P', char: 'p', finger: 'right-pinky' },
    { id: "'", label: "'", char: "'", finger: 'right-pinky' },
  ],
  [
    { id: 'a', label: 'A', char: 'a', finger: 'left-pinky' },
    { id: 's', label: 'S', char: 's', finger: 'left-ring' },
    { id: 'd', label: 'D', char: 'd', finger: 'left-middle' },
    { id: 'f', label: 'F', char: 'f', finger: 'left-index', homeRowBump: true },
    { id: 'g', label: 'G', char: 'g', finger: 'left-index' },
    { id: 'h', label: 'H', char: 'h', finger: 'right-index' },
    { id: 'j', label: 'J', char: 'j', finger: 'right-index', homeRowBump: true },
    { id: 'k', label: 'K', char: 'k', finger: 'right-middle' },
    { id: 'l', label: 'L', char: 'l', finger: 'right-ring' },
    { id: ';', label: ';', char: ';', finger: 'right-pinky' },
    { id: 'Enter', label: 'Enter', width: 1.8, finger: 'right-pinky' },
  ],
  [
    { id: 'ShiftL', label: 'Shift', width: 1.6, finger: 'left-pinky' },
    { id: 'z', label: 'Z', char: 'z', finger: 'left-pinky' },
    { id: 'x', label: 'X', char: 'x', finger: 'left-ring' },
    { id: 'c', label: 'C', char: 'c', finger: 'left-middle' },
    { id: 'v', label: 'V', char: 'v', finger: 'left-index' },
    { id: 'b', label: 'B', char: 'b', finger: 'left-index' },
    { id: 'n', label: 'N', char: 'n', finger: 'right-index' },
    { id: 'm', label: 'M', char: 'm', finger: 'right-index' },
    { id: ',', label: ',', char: ',', finger: 'right-middle' },
    { id: '.', label: '.', char: '.', finger: 'right-ring' },
    { id: 'ShiftR', label: 'Shift', width: 1.6, finger: 'right-pinky' },
  ],
  [{ id: ' ', label: 'Espaço', char: ' ', width: 6.4, finger: 'thumb' }],
];

const CHAR_TO_KEY_MAP = new Map<string, KeyDef>();
for (const row of KEYBOARD_ROWS) {
  for (const key of row) {
    if (key.char) {
      CHAR_TO_KEY_MAP.set(key.char.toLowerCase(), key);
    }
  }
}

export function getKeyDefForChar(char: string | null | undefined): KeyDef | null {
  if (!char) return null;
  if (char === '\n') return KEYBOARD_ROWS[2][KEYBOARD_ROWS[2].length - 1];
  return CHAR_TO_KEY_MAP.get(char.toLowerCase()) ?? null;
}

export function getFingerHintForChar(char: string | null | undefined): {
  keyLabel: string;
  fingerLabelPt: string;
} | null {
  const def = getKeyDefForChar(char);
  if (!def) return null;
  return {
    keyLabel: def.id === ' ' ? 'Espaço' : def.label,
    fingerLabelPt: FINGER_LABELS[def.finger].labelPt,
  };
}

/**
 * Builds the AgileFingers-style inline repetition line, e.g.:
 * buildInlineDrillText("body", 3) => "body body body"
 */
export function buildInlineDrillText(word: string, reps = 3): string {
  const clean = word.trim().toLowerCase().replace(/\s+/g, ' ');
  return Array.from({ length: Math.max(1, reps) }, () => clean).join(' ');
}

export interface InlineDrillEvaluation {
  targetLine: string;
  typedLine: string;
  matchedLength: number;
  expectedChar: string | null;
  hasMismatch: boolean;
  isComplete: boolean;
  completedReps: number;
  totalReps: number;
  repEndIndices: number[]; // inclusive end index of each repetition word
}

/**
 * Evaluates character-by-character typing along an inline multi-rep line ("word word word").
 * Tracks exact completed repetitions so audio & mastery badges trigger immediately at each word end.
 */
export function evaluateInlineDrill(
  word: string,
  typedRaw: string,
  reps = 3
): InlineDrillEvaluation {
  const cleanWord = word.trim().toLowerCase().replace(/\s+/g, ' ');
  const safeReps = Math.max(1, reps);
  const targetLine = buildInlineDrillText(cleanWord, safeReps);
  const typedLine = typedRaw.toLowerCase();

  // Compute where each repetition ends in targetLine (index right after the last char of that rep)
  const repEndIndices: number[] = [];
  let cursor = 0;
  for (let i = 0; i < safeReps; i += 1) {
    cursor += cleanWord.length;
    repEndIndices.push(cursor);
    if (i < safeReps - 1) cursor += 1; // space separator
  }

  let matchedLength = 0;
  while (
    matchedLength < typedLine.length &&
    matchedLength < targetLine.length &&
    typedLine[matchedLength] === targetLine[matchedLength]
  ) {
    matchedLength += 1;
  }

  const hasMismatch =
    typedLine.length > matchedLength || typedLine.length > targetLine.length;
  const isComplete = !hasMismatch && matchedLength === targetLine.length;
  const expectedChar = isComplete ? null : targetLine[matchedLength] ?? null;

  let completedReps = 0;
  for (const endIdx of repEndIndices) {
    if (matchedLength >= endIdx) completedReps += 1;
  }

  return {
    targetLine,
    typedLine,
    matchedLength,
    expectedChar,
    hasMismatch,
    isComplete,
    completedReps,
    totalReps: safeReps,
    repEndIndices,
  };
}
