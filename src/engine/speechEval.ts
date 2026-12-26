export interface SpeechWordDiff {
  word: string;
  matched: boolean;
  status: 'exact' | 'close' | 'missing';
  heard?: string;
  tipPt?: string;
}

export interface PronunciationComparison {
  similarityPercent: number;
  wordDiffs: SpeechWordDiff[];
  passed: boolean;
  feedbackPt: string;
}

const CONTRACTION_EXPANSIONS: [RegExp, string][] = [
  [/\bi'm\b/g, 'i am'],
  [/\bi've\b/g, 'i have'],
  [/\bi'll\b/g, 'i will'],
  [/\bi'd\b/g, 'i would'],
  [/\byou're\b/g, 'you are'],
  [/\byou've\b/g, 'you have'],
  [/\byou'll\b/g, 'you will'],
  [/\byou'd\b/g, 'you would'],
  [/\bhe's\b/g, 'he is'],
  [/\bshe's\b/g, 'she is'],
  [/\bit's\b/g, 'it is'],
  [/\bwe're\b/g, 'we are'],
  [/\bwe've\b/g, 'we have'],
  [/\bwe'll\b/g, 'we will'],
  [/\bwe'd\b/g, 'we would'],
  [/\bthey're\b/g, 'they are'],
  [/\bthey've\b/g, 'they have'],
  [/\bthey'll\b/g, 'they will'],
  [/\bthat's\b/g, 'that is'],
  [/\bthere's\b/g, 'there is'],
  [/\bwhat's\b/g, 'what is'],
  [/\bwho's\b/g, 'who is'],
  [/\bwhere's\b/g, 'where is'],
  [/\blet's\b/g, 'let us'],
  [/\bdon't\b/g, 'do not'],
  [/\bdoesn't\b/g, 'does not'],
  [/\bdidn't\b/g, 'did not'],
  [/\bcan't\b/g, 'cannot'],
  [/\bwon't\b/g, 'will not'],
  [/\bisn't\b/g, 'is not'],
  [/\baren't\b/g, 'are not'],
  [/\bwasn't\b/g, 'was not'],
  [/\bweren't\b/g, 'were not'],
  [/\bhaven't\b/g, 'have not'],
  [/\bhasn't\b/g, 'has not'],
  [/\bhadn't\b/g, 'had not'],
  [/\bwouldn't\b/g, 'would not'],
  [/\bcouldn't\b/g, 'could not'],
  [/\bshouldn't\b/g, 'should not'],
  [/\bgonna\b/g, 'going to'],
  [/\bwanna\b/g, 'want to'],
  [/\bgotta\b/g, 'got to'],
  [/\bkind\s+of\b/g, 'kind of'],
  [/\bcannot\b/g, 'can not'],
];

const NUMBER_MAP: Record<string, string> = {
  '0': 'zero',
  '1': 'one',
  '2': 'two',
  '3': 'three',
  '4': 'four',
  '5': 'five',
  '6': 'six',
  '7': 'seven',
  '8': 'eight',
  '9': 'nine',
  '10': 'ten',
  '11': 'eleven',
  '12': 'twelve',
  '13': 'thirteen',
  '14': 'fourteen',
  '15': 'fifteen',
  '20': 'twenty',
  '30': 'thirty',
  '40': 'forty',
  '50': 'fifty',
};

const HOMOPHONE_GROUPS: string[][] = [
  ['to', 'too', 'two'],
  ['for', 'four'],
  ['there', 'their'],
  ['here', 'hear'],
  ['right', 'write'],
  ['know', 'no'],
  ['one', 'won'],
  ['sea', 'see'],
  ['wear', 'where'],
  ['bye', 'buy', 'by'],
  ['meat', 'meet'],
  ['week', 'weak'],
  ['hour', 'our'],
  ['peace', 'piece'],
  ['wait', 'weight'],
  ['son', 'sun'],
  ['be', 'bee'],
  ['new', 'knew'],
  ['read', 'red'],
];

const HOMOPHONE_CANONICAL = new Map<string, string>();
for (const group of HOMOPHONE_GROUPS) {
  const canonical = group[0];
  for (const w of group) {
    HOMOPHONE_CANONICAL.set(w, canonical);
  }
}

function normalizeSpokenText(text: string): string {
  let out = text
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[-–—]/g, ' ');
  for (const [pattern, replacement] of CONTRACTION_EXPANSIONS) {
    out = out.replace(pattern, replacement);
  }
  return out.replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

function tokenizeWords(text: string): string[] {
  return normalizeSpokenText(text)
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => NUMBER_MAP[w] ?? w);
}

function tokenizeDisplayWords(text: string): string[] {
  return text
    .replace(/[.,!?;:"“”()]/g, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

function canonicalToken(word: string): string {
  return HOMOPHONE_CANONICAL.get(word) ?? word;
}

function phoneticKey(word: string): string {
  return canonicalToken(word)
    .replace(/ph/g, 'f')
    .replace(/th/g, 't')
    .replace(/ck/g, 'k')
    .replace(/qu/g, 'kw')
    .replace(/([a-z])\1+/g, '$1')
    .replace(/[wy]/g, '')
    .replace(/e$/g, '');
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const dp: number[] = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i += 1) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j += 1) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
    }
  }
  return dp[n];
}

function wordMatchScore(expRaw: string, spkRaw: string): number {
  const exp = canonicalToken(expRaw);
  const spk = canonicalToken(spkRaw);
  if (exp === spk) return 1;

  const dist = levenshtein(exp, spk);
  const maxLen = Math.max(exp.length, spk.length);
  const charRatio = maxLen > 0 ? 1 - dist / maxLen : 0;

  const pExp = phoneticKey(exp);
  const pSpk = phoneticKey(spk);
  if (pExp && pExp === pSpk) return 0.94;

  const pDist = levenshtein(pExp, pSpk);
  const pMax = Math.max(pExp.length, pSpk.length);
  const phoneticRatio = pMax > 0 ? 1 - pDist / pMax : 0;

  return Math.max(charRatio, phoneticRatio * 0.96);
}

function buildPronunciationTipPt(word: string): string {
  const w = word.toLowerCase();
  if (/th/.test(w)) {
    return 'Coloque a ponta da língua levemente entre os dentes ao pronunciar "th".';
  }
  if (/^[h]/.test(w)) {
    return 'O "h" inicial no inglês americano é sempre soprado (como o "r" forte de "rato").';
  }
  if (/(ed)$/.test(w) && w.length > 3) {
    return 'Atenção ao final "-ed": na maioria das vezes soa seco (/t/ ou /d/), não como sílaba extra.';
  }
  if (/(tion|sion)$/.test(w)) {
    return 'O final "-tion/-sion" tem som de "shãn" bem curto e suave.';
  }
  if (/r/.test(w)) {
    return 'Enrole levemente a língua para trás no "r" americano, sem vibrar na garganta.';
  }
  if (/[l]$/.test(w)) {
    return 'Mantenha a língua tocando atrás dos dentes superiores no "l" final (evite som de "u").';
  }
  if (/v/.test(w)) {
    return 'Encoste os dentes de cima no lábio inferior e vibre as cordas vocais para o "v".';
  }
  if (/(ing)$/.test(w)) {
    return 'No final "-ing", evite marcar forte o "g" — termine de forma suave e nasal.';
  }
  return 'Ouça em velocidade lenta e destaque a sílaba mais forte da palavra.';
}

export function compareSpokenPhrase(expected: string, transcript: string): PronunciationComparison {
  const expectedWords = tokenizeWords(expected);
  const displayWords = tokenizeDisplayWords(expected);
  const spokenWords = tokenizeWords(transcript);

  if (expectedWords.length === 0) {
    return {
      similarityPercent: 0,
      wordDiffs: [],
      passed: false,
      feedbackPt: 'Frase de referência vazia.',
    };
  }

  if (spokenWords.length === 0) {
    return {
      similarityPercent: 0,
      wordDiffs: displayWords.map((word) => ({
        word,
        matched: false,
        status: 'missing',
        tipPt: buildPronunciationTipPt(word),
      })),
      passed: false,
      feedbackPt:
        'Não captamos palavras em inglês. Tente falar um pouco mais perto do microfone ou sem pressa.',
    };
  }

  // Fair fuzzy + phonetic + homophone matching across the full expected phrase
  const usedIndices = new Set<number>();
  const wordDiffs: SpeechWordDiff[] = expectedWords.map((exp) => {
    let bestIdx = -1;
    let bestScore = 0;

    for (let i = 0; i < spokenWords.length; i += 1) {
      if (usedIndices.has(i)) continue;
      const score = wordMatchScore(exp, spokenWords[i]);
      if (score === 1) {
        bestIdx = i;
        bestScore = 1;
        break;
      }
      if (score >= 0.62 && score > bestScore) {
        bestIdx = i;
        bestScore = score;
      }
    }

    if (bestIdx !== -1) {
      const heard = spokenWords[bestIdx];
      usedIndices.add(bestIdx);
      if (bestScore >= 0.99) {
        return { word: exp, matched: true, status: 'exact', heard };
      }
      return {
        word: exp,
        matched: true,
        status: 'close',
        heard,
        tipPt: buildPronunciationTipPt(exp),
      };
    }

    return {
      word: exp,
      matched: false,
      status: 'missing',
      tipPt: buildPronunciationTipPt(exp),
    };
  });

  const exactCount = wordDiffs.filter((w) => w.status === 'exact').length;
  const closeCount = wordDiffs.filter((w) => w.status === 'close').length;
  const wordScore = (exactCount + closeCount * 0.85) / expectedWords.length;

  const fullExp = expectedWords.map(canonicalToken).join(' ');
  const fullSpk = spokenWords.map(canonicalToken).join(' ');
  const fullDist = levenshtein(fullExp, fullSpk);
  const charScore = Math.max(0, 1 - fullDist / Math.max(1, fullExp.length));

  const similarityPercent = Math.min(
    100,
    Math.round((wordScore * 0.78 + charScore * 0.22) * 100)
  );
  const passed = similarityPercent >= 68;

  let feedbackPt: string;
  if (similarityPercent >= 90) {
    feedbackPt = 'Excelente pronúncia! Todas as palavras foram compreendidas com muita clareza.';
  } else if (similarityPercent >= 68) {
    const missed = wordDiffs.filter((w) => !w.matched).map((w) => w.word);
    feedbackPt =
      missed.length > 0
        ? `Muito bem! Vale repetir com calma: ${missed.join(', ')}.`
        : 'Muito bem! Sua fala foi compreendida claramente — veja os detalhes por palavra abaixo.';
  } else {
    const missed = wordDiffs.filter((w) => !w.matched).map((w) => w.word).slice(0, 4);
    feedbackPt = `Ouça novamente e dê atenção a: ${missed.join(', ')}.`;
  }

  return {
    similarityPercent,
    wordDiffs,
    passed,
    feedbackPt,
  };
}

export function pickBestTranscript(
  alternatives: string[],
  expectedPhrase?: string
): string {
  const clean = alternatives.map((a) => a.trim()).filter(Boolean);
  if (clean.length === 0) return '';
  if (!expectedPhrase || clean.length === 1) return clean[0];

  let best = clean[0];
  let bestScore = -1;
  for (const cand of clean) {
    const score = compareSpokenPhrase(expectedPhrase, cand).similarityPercent;
    if (score > bestScore) {
      bestScore = score;
      best = cand;
    }
  }
  return best;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence?: number;
}

interface SpeechRecognitionResultLike {
  isFinal?: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex?: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function isSpeechRecognitionSupported(): boolean {
  return getSpeechRecognitionCtor() !== null;
}

export interface RecognitionHandle {
  stop: () => void;
}

export function startEnglishSpeechRecognition(options: {
  lang: 'en-US' | 'en-GB';
  expectedPhrase?: string;
  onInterim?: (transcript: string) => void;
  onResult: (transcript: string) => void;
  onError: (messagePt: string) => void;
  onEnd: () => void;
}): RecognitionHandle | null {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) {
    options.onError(
      'Este navegador não oferece reconhecimento de voz nativo. Você ainda pode ouvir a pronúncia e praticar em voz alta.'
    );
    return null;
  }

  try {
    const recognition = new Ctor();
    recognition.lang = options.lang;
    // Better accuracy & patience: don't cut off mid-sentence and keep top 5 alternatives
    recognition.interimResults = true;
    recognition.maxAlternatives = 5;
    recognition.continuous = true;

    const finalSegments: string[] = [];
    let latestInterim = '';
    let deliveredFinal = false;

    const emitFinalIfReady = () => {
      if (deliveredFinal) return;
      const combined = [...finalSegments, latestInterim].join(' ').replace(/\s+/g, ' ').trim();
      if (combined) {
        deliveredFinal = true;
        options.onResult(combined);
      }
    };

    recognition.onresult = (event) => {
      const startIdx = event.resultIndex ?? 0;
      let interim = '';

      for (let i = startIdx; i < event.results.length; i += 1) {
        const res = event.results[i];
        const alts: string[] = [];
        for (let j = 0; j < (res.length ?? 1); j += 1) {
          const t = res[j]?.transcript;
          if (t) alts.push(t);
        }
        const best = pickBestTranscript(alts, options.expectedPhrase);
        if (res.isFinal) {
          if (best) finalSegments.push(best);
        } else if (best) {
          interim = (interim + ' ' + best).trim();
        }
      }

      latestInterim = interim;
      const liveText = [...finalSegments, interim].join(' ').replace(/\s+/g, ' ').trim();
      if (liveText) {
        options.onInterim?.(liveText);
      }
    };

    recognition.onerror = (event) => {
      const code = event.error;
      if (code === 'aborted') return;
      if (code === 'not-allowed' || code === 'permission-denied') {
        options.onError(
          'Permissão de microfone negada. Libere o acesso nas configurações do navegador.'
        );
      } else if (code === 'no-speech') {
        options.onError('Nenhuma fala foi detectada. Tente falar um pouco mais perto do microfone.');
      } else if (code === 'network') {
        options.onError('O reconhecimento de voz do navegador precisou de conexão e falhou.');
      } else {
        options.onError('Não foi possível concluir a captura de voz. Tente novamente.');
      }
    };

    recognition.onend = () => {
      emitFinalIfReady();
      options.onEnd();
    };

    recognition.start();
    return {
      stop: () => {
        try {
          recognition.stop();
        } catch {
          emitFinalIfReady();
          options.onEnd();
        }
      },
    };
  } catch {
    options.onError('Não foi possível iniciar o microfone neste ambiente.');
    return null;
  }
}
