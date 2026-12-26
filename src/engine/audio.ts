import { ambientAudio } from './ambientAudio';
import type { EnglishAccent, SpeechSpeed } from './types';

// Friendly spoken letter names so single letters are pronounced cleanly in English
const LETTER_SPEECH_MAP: Record<string, string> = {
  a: 'A',
  b: 'bee',
  c: 'see',
  d: 'dee',
  e: 'E',
  f: 'eff',
  g: 'gee',
  h: 'aitch',
  i: 'eye',
  j: 'jay',
  k: 'kay',
  l: 'ell',
  m: 'em',
  n: 'en',
  o: 'oh',
  p: 'pee',
  q: 'cue',
  r: 'are',
  s: 'ess',
  t: 'tee',
  u: 'you',
  v: 'vee',
  w: 'double you',
  x: 'ex',
  y: 'why',
  z: 'zee',
};

let activeToken = 0;
let cachedVoices: SpeechSynthesisVoice[] = [];
let audioCtx: AudioContext | null = null;
let letterDuckTimer: number | null = null;
let neuralVoiceEnabled = true;
let activeAudioEl: HTMLAudioElement | null = null;
let activeFetchCtrl: AbortController | null = null;
let neuralUnavailableUntil = 0;

// Bounded client-side cache mapping "mode:text" -> object URL for instant replays
const MAX_CLIENT_AUDIO_CACHE = 120;
const clientAudioCache = new Map<string, string>();
const inflightAudioPromises = new Map<string, Promise<string | null>>();

export function setNeuralVoiceEnabled(enabled: boolean): void {
  neuralVoiceEnabled = enabled;
}

export function isNeuralVoiceEnabled(): boolean {
  return neuralVoiceEnabled;
}

function getCachedAudioUrl(key: string): string | null {
  const url = clientAudioCache.get(key);
  if (!url) return null;
  clientAudioCache.delete(key);
  clientAudioCache.set(key, url);
  return url;
}

function setCachedAudioUrl(key: string, url: string): void {
  if (clientAudioCache.has(key)) {
    const old = clientAudioCache.get(key);
    if (old && old !== url) URL.revokeObjectURL(old);
    clientAudioCache.delete(key);
  } else if (clientAudioCache.size >= MAX_CLIENT_AUDIO_CACHE) {
    const oldestKey = clientAudioCache.keys().next().value;
    if (oldestKey !== undefined) {
      const oldestUrl = clientAudioCache.get(oldestKey);
      if (oldestUrl) URL.revokeObjectURL(oldestUrl);
      clientAudioCache.delete(oldestKey);
    }
  }
  clientAudioCache.set(key, url);
}

async function fetchNeuralAudioUrl(
  text: string,
  mode: 'word' | 'sentence',
  signal?: AbortSignal
): Promise<string | null> {
  if (typeof window === 'undefined' || typeof fetch === 'undefined') return null;
  if (Date.now() < neuralUnavailableUntil) return null;

  const clean = text.trim();
  if (!clean || clean.length > 260) return null;

  const cacheKey = `${mode}:${clean.toLowerCase()}`;
  const cached = getCachedAudioUrl(cacheKey);
  if (cached) return cached;

  const existing = inflightAudioPromises.get(cacheKey);
  if (existing && !signal) return existing;

  const promise = (async () => {
    try {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: clean, mode }),
        signal,
      });

      if (!res.ok) {
        if (res.status === 503 || res.status === 429 || res.status === 504) {
          // Pause retries cleanly so audio plays instantaneously via local voice
          neuralUnavailableUntil = Date.now() + 60_000;
        }
        return null;
      }

      const contentType = res.headers.get('Content-Type') ?? '';
      if (!contentType.includes('audio')) return null;

      const blob = await res.blob();
      if (blob.size === 0) return null;

      const url = URL.createObjectURL(blob);
      setCachedAudioUrl(cacheKey, url);
      return url;
    } catch {
      return null;
    } finally {
      inflightAudioPromises.delete(cacheKey);
    }
  })();

  if (!signal) {
    inflightAudioPromises.set(cacheKey, promise);
  }
  return promise;
}

/**
 * Quietly pre-warms neural voice audio for an upcoming word or sentence.
 */
export function preloadEnglishAudio(text: string, mode: 'word' | 'sentence' = 'word'): void {
  if (!neuralVoiceEnabled || !text.trim()) return;
  void fetchNeuralAudioUrl(text, mode);
}

function releaseLetterDuckSoon(delayMs = 520): void {
  if (typeof window === 'undefined') return;
  if (letterDuckTimer !== null) window.clearTimeout(letterDuckTimer);
  letterDuckTimer = window.setTimeout(() => {
    letterDuckTimer = null;
    ambientAudio.setSpeechDucking(false);
  }, delayMs);
}

function isSpeechAvailable(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

function loadVoices(): SpeechSynthesisVoice[] {
  if (!isSpeechAvailable()) return [];
  const voices = window.speechSynthesis.getVoices();
  if (voices.length > 0) cachedVoices = voices;
  return cachedVoices;
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  loadVoices();
  window.speechSynthesis.onvoiceschanged = () => {
    loadVoices();
  };
}

const NOVELTY_VOICE_PATTERN =
  /albert|bad news|bahh|bells|boing|bubbles|cellos|deranged|good news|hysterical|organ|pipe|trinoids|whisper|zarvox|fred|junior|ralph|kathy|superstar|jester|wobble/i;

function scoreEnglishVoice(voice: SpeechSynthesisVoice, accent: EnglishAccent): number {
  const lang = voice.lang.toLowerCase();
  const name = voice.name;
  if (!lang.startsWith(accent.slice(0, 2).toLowerCase())) return -1;
  if (NOVELTY_VOICE_PATTERN.test(name)) return -1;

  let score = 0;
  if (lang === accent.toLowerCase()) score += 40;
  if (/en-us|en_us/i.test(lang)) score += 20;
  if (/natural|neural|online|premium|enhanced/i.test(name)) score += 35;
  if (/google us english/i.test(name)) score += 32;
  if (/\b(samantha|ava|allison|aaron|nicky|evan|zoe|aria|jenny|guy|davis|andrew|emma)\b/i.test(name)) {
    score += 24;
  }
  if (/google/i.test(name)) score += 10;
  if (voice.localService) score += 4;
  if (voice.default) score += 2;
  return score;
}

function pickEnglishVoice(accent: EnglishAccent): SpeechSynthesisVoice | null {
  const voices = loadVoices();
  if (voices.length === 0) return null;

  let best: SpeechSynthesisVoice | null = null;
  let bestScore = -1;
  for (const v of voices) {
    const sc = scoreEnglishVoice(v, accent);
    if (sc > bestScore) {
      bestScore = sc;
      best = v;
    }
  }
  return best ?? voices.find((v) => v.lang.toLowerCase().startsWith('en')) ?? null;
}

export function isTtsSupported(): boolean {
  return isSpeechAvailable() || typeof Audio !== 'undefined';
}

let activeWatchdogTimer: number | null = null;
let lastCancelAt = 0;

function clearWatchdog(): void {
  if (typeof window !== 'undefined' && activeWatchdogTimer !== null) {
    window.clearTimeout(activeWatchdogTimer);
    activeWatchdogTimer = null;
  }
}

export function stopAllSpeech(): void {
  activeToken += 1;
  clearWatchdog();
  if (activeFetchCtrl) {
    try {
      activeFetchCtrl.abort();
    } catch {
      // Ignore abort edge cases
    }
    activeFetchCtrl = null;
  }
  if (activeAudioEl) {
    try {
      activeAudioEl.pause();
      activeAudioEl.currentTime = 0;
    } catch {
      // Ignore audio element edge cases
    }
    activeAudioEl = null;
  }
  if (typeof window !== 'undefined' && letterDuckTimer !== null) {
    window.clearTimeout(letterDuckTimer);
    letterDuckTimer = null;
  }
  ambientAudio.setSpeechDucking(false);
  if (isSpeechAvailable()) {
    try {
      if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
        window.speechSynthesis.cancel();
        lastCancelAt = Date.now();
      }
    } catch {
      // Ignore browser synthesis cancel edge cases
    }
  }
}

export function getRateForSpeed(speed: SpeechSpeed): number {
  return speed === 'slow' ? 0.68 : 0.98;
}

function splitIntoSpeechChunks(text: string, maxLen = 220): string[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return [clean];
  const sentences = clean.match(/[^.!?]+[.!?]*/g) ?? [clean];
  const chunks: string[] = [];
  let buf = '';
  for (const s of sentences) {
    const part = s.trim();
    if (!part) continue;
    if ((buf + ' ' + part).trim().length <= maxLen) {
      buf = (buf + ' ' + part).trim();
    } else {
      if (buf) chunks.push(buf);
      if (part.length <= maxLen) {
        buf = part;
      } else {
        // Hard wrap ultra-long sentences by word boundary
        const words = part.split(' ');
        let wBuf = '';
        for (const w of words) {
          if ((wBuf + ' ' + w).trim().length <= maxLen) {
            wBuf = (wBuf + ' ' + w).trim();
          } else {
            if (wBuf) chunks.push(wBuf);
            wBuf = w;
          }
        }
        buf = wBuf;
      }
    }
  }
  if (buf) chunks.push(buf);
  return chunks.length > 0 ? chunks : [clean.slice(0, maxLen)];
}

async function speakSingleWebSpeech(
  text: string,
  token: number,
  options: {
    accent: EnglishAccent;
    speed?: SpeechSpeed;
    onStart?: () => void;
  }
): Promise<void> {
  if (!isSpeechAvailable() || token !== activeToken) return;

  // Give Chrome a tiny breather after cancel() so it does not silently drop speak()
  const sinceCancel = Date.now() - lastCancelAt;
  if (sinceCancel < 28) {
    await new Promise((r) => window.setTimeout(r, 28 - sinceCancel));
    if (token !== activeToken) return;
  }

  return new Promise<void>((resolve) => {
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      clearWatchdog();
      resolve();
    };

    try {
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = options.accent;
      utterance.rate = getRateForSpeed(options.speed ?? 'normal');
      utterance.pitch = 1.0;

      const voice = pickEnglishVoice(options.accent);
      if (voice) utterance.voice = voice;

      utterance.onstart = () => {
        if (token === activeToken) {
          ambientAudio.setSpeechDucking(true);
          options.onStart?.();
        }
      };
      utterance.onend = done;
      utterance.onerror = done;

      // Safety watchdog so UI never gets stuck on "Reproduzindo..." if Chrome drops onend
      const rate = options.speed === 'slow' ? 0.68 : 0.96;
      const estimatedMs = Math.max(4500, Math.round((text.length * 110) / rate) + 2500);
      clearWatchdog();
      activeWatchdogTimer = window.setTimeout(done, estimatedMs);

      options.onStart?.();
      window.speechSynthesis.speak(utterance);
    } catch {
      done();
    }
  });
}

async function speakViaWebSpeech(
  text: string,
  token: number,
  options: {
    accent: EnglishAccent;
    speed?: SpeechSpeed;
    onStart?: () => void;
    onEnd?: () => void;
  }
): Promise<void> {
  if (!isSpeechAvailable()) {
    if (token === activeToken) {
      ambientAudio.setSpeechDucking(false);
      options.onEnd?.();
    }
    return;
  }

  const chunks = splitIntoSpeechChunks(text, 220);
  for (const chunk of chunks) {
    if (token !== activeToken) break;
    await speakSingleWebSpeech(chunk, token, options);
  }

  if (token === activeToken) {
    clearWatchdog();
    ambientAudio.setSpeechDucking(false);
    options.onEnd?.();
  }
}

export async function speakEnglish(
  text: string,
  options: {
    accent: EnglishAccent;
    speed?: SpeechSpeed;
    interrupt?: boolean;
    useNeural?: boolean;
    onStart?: () => void;
    onEnd?: () => void;
  }
): Promise<void> {
  const clean = text.trim();
  if (!clean) {
    options.onEnd?.();
    return;
  }

  if (options.interrupt !== false) {
    stopAllSpeech();
  }

  const token = activeToken;
  const shouldUseNeural =
    (options.useNeural ?? neuralVoiceEnabled) && clean.length <= 260;
  const mode: 'word' | 'sentence' =
    clean.includes(' ') && clean.split(/\s+/).length >= 4 ? 'sentence' : 'word';

  ambientAudio.setSpeechDucking(true);

  if (shouldUseNeural && typeof Audio !== 'undefined') {
    const cacheKey = `${mode}:${clean.toLowerCase()}`;
    const alreadyCached = getCachedAudioUrl(cacheKey);

    let audioUrl: string | null = alreadyCached;
    if (!audioUrl) {
      const ctrl = new AbortController();
      activeFetchCtrl = ctrl;
      options.onStart?.();

      // Never leave the user waiting silently: abort uncached neural fetch after 2.6s
      // and fall back immediately to local Web Speech.
      let timedOut = false;
      const timeoutId = window.setTimeout(() => {
        timedOut = true;
        try {
          ctrl.abort();
        } catch {
          // ignore
        }
      }, 2600);

      try {
        audioUrl = await fetchNeuralAudioUrl(clean, mode, ctrl.signal);
      } finally {
        window.clearTimeout(timeoutId);
      }

      if (token !== activeToken) return;
      if (activeFetchCtrl === ctrl) activeFetchCtrl = null;

      if (!audioUrl && timedOut) {
        neuralUnavailableUntil = Date.now() + 25_000;
      }
    }

    if (audioUrl) {
      await new Promise<void>((resolve) => {
        let settled = false;
        const audio = new Audio(audioUrl as string);
        audio.playbackRate = options.speed === 'slow' ? 0.72 : 1.0;
        activeAudioEl = audio;

        const finish = (fallback = false) => {
          if (settled) return;
          settled = true;
          clearWatchdog();
          if (activeAudioEl === audio) activeAudioEl = null;
          if (token === activeToken) {
            if (fallback) {
              void speakViaWebSpeech(clean, token, options).then(resolve);
              return;
            }
            ambientAudio.setSpeechDucking(false);
            options.onEnd?.();
          }
          resolve();
        };

        // Safety watchdog for audio element playback
        const rate = options.speed === 'slow' ? 0.72 : 1.0;
        const maxMs = Math.max(5000, Math.round((clean.length * 130) / rate) + 3000);
        clearWatchdog();
        activeWatchdogTimer = window.setTimeout(() => finish(false), maxMs);

        audio.onplay = () => {
          if (token === activeToken) options.onStart?.();
        };
        audio.onended = () => finish(false);
        audio.onerror = () => finish(true);

        options.onStart?.();
        audio.play().catch(() => {
          finish(true);
        });
      });
      return;
    }
  }

  if (token !== activeToken) return;
  await speakViaWebSpeech(clean, token, options);
}

/**
 * Pronounces an individual English letter immediately using local speech synthesis
 * so rapid typing never waits on a network request.
 */
export function speakLetter(
  letter: string,
  accent: EnglishAccent,
  enabled = true
): void {
  if (!enabled || !isSpeechAvailable()) return;
  const ch = letter.toLowerCase();
  const spoken = LETTER_SPEECH_MAP[ch];
  if (!spoken) return;

  stopAllSpeech();
  ambientAudio.setSpeechDucking(true);
  releaseLetterDuckSoon(650);
  try {
    const utterance = new SpeechSynthesisUtterance(spoken);
    utterance.lang = accent;
    utterance.rate = 1.18;
    utterance.pitch = 1.02;
    const voice = pickEnglishVoice(accent);
    if (voice) utterance.voice = voice;
    utterance.onend = () => releaseLetterDuckSoon(420);
    utterance.onerror = () => releaseLetterDuckSoon(200);
    window.speechSynthesis.speak(utterance);
  } catch {
    releaseLetterDuckSoon(200);
  }
}

export function getAvailableEnglishVoices(): { name: string; lang: string }[] {
  return loadVoices()
    .filter((v) => v.lang.toLowerCase().startsWith('en'))
    .map((v) => ({ name: v.name, lang: v.lang }));
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    try {
      audioCtx = new Ctor();
    } catch {
      return null;
    }
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export type UiSoundCue =
  | 'nav'
  | 'click'
  | 'key'
  | 'rep1'
  | 'rep2'
  | 'rep3'
  | 'phase'
  | 'hint'
  | 'toggle_on'
  | 'toggle_off'
  | 'success'
  | 'error'
  | 'complete'
  | 'module_complete';

export function playUiCue(cue: UiSoundCue, enabled = true): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;

  const tone = (
    freqStart: number,
    offset: number,
    dur: number,
    gainPeak: number,
    type: OscillatorType = 'sine',
    freqEnd?: number
  ) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now + offset);
    if (freqEnd !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + offset + dur);
    }
    gain.gain.setValueAtTime(0.0001, now + offset);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + offset + Math.min(0.014, dur * 0.28));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + offset);
    osc.stop(now + offset + dur + 0.02);
  };

  switch (cue) {
    case 'nav':
      // Crisp crystalline tick + subtle upward airiness when switching views/tabs
      tone(620, 0, 0.055, 0.032, 'sine', 780);
      break;
    case 'click':
      // Minimalist tactile button press confirmation
      tone(520, 0, 0.04, 0.034, 'triangle', 390);
      break;
    case 'key':
      // Ultra-soft, non-fatiguing mechanical glass tap for each correct letter
      tone(880, 0, 0.024, 0.014, 'triangle', 640);
      break;
    case 'rep1':
      // Ascending repetition confirmation 1/3
      tone(440, 0, 0.11, 0.045, 'sine');
      tone(554.37, 0.05, 0.14, 0.045, 'sine');
      break;
    case 'rep2':
      // Ascending repetition confirmation 2/3 (brighter)
      tone(523.25, 0, 0.11, 0.048, 'sine');
      tone(659.25, 0.05, 0.15, 0.05, 'sine');
      break;
    case 'rep3':
      // Satisfying 3/3 triad before advancing to Memorize
      tone(587.33, 0, 0.12, 0.05, 'sine');
      tone(739.99, 0.055, 0.13, 0.05, 'sine');
      tone(880, 0.11, 0.2, 0.055, 'sine');
      break;
    case 'phase':
      // Gentle rising harmonic glide signaling stage progression
      tone(392, 0, 0.14, 0.038, 'sine', 587.33);
      tone(587.33, 0.06, 0.16, 0.03, 'sine', 783.99);
      break;
    case 'hint':
      // Delicate shimmer chime when opening a hint or starting dictation audio prompt
      tone(987.77, 0, 0.09, 0.032, 'sine');
      tone(1318.5, 0.055, 0.13, 0.026, 'sine');
      break;
    case 'toggle_on':
      tone(540, 0, 0.05, 0.032, 'sine', 780);
      break;
    case 'toggle_off':
      tone(640, 0, 0.05, 0.028, 'sine', 420);
      break;
    case 'success':
      tone(523.25, 0, 0.13, 0.055, 'sine');
      tone(659.25, 0.065, 0.18, 0.058, 'sine');
      break;
    case 'error':
      // Soft, distinct low muted recoil (never harsh)
      tone(210, 0, 0.1, 0.048, 'triangle', 160);
      tone(168, 0.065, 0.13, 0.038, 'triangle', 130);
      break;
    case 'complete':
      tone(523.25, 0, 0.16, 0.06, 'sine');
      tone(659.25, 0.085, 0.18, 0.06, 'sine');
      tone(783.99, 0.17, 0.28, 0.065, 'sine');
      break;
    case 'module_complete':
      // Warm resolving 4-note chord for finishing every word in a module
      tone(523.25, 0, 0.24, 0.055, 'sine');
      tone(659.25, 0.075, 0.26, 0.055, 'sine');
      tone(783.99, 0.15, 0.3, 0.06, 'sine');
      tone(1046.5, 0.225, 0.52, 0.062, 'sine');
      break;
  }
}

export function playSoftFeedbackTone(kind: 'success' | 'error' | 'complete', enabled = true): void {
  playUiCue(kind, enabled);
}

export function playCelebrationFanfare(enabled = true): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const notes = [
    { freq: 523.25, offset: 0, dur: 0.28, gain: 0.06 },
    { freq: 659.25, offset: 0.09, dur: 0.28, gain: 0.06 },
    { freq: 783.99, offset: 0.18, dur: 0.34, gain: 0.065 },
    { freq: 987.77, offset: 0.27, dur: 0.38, gain: 0.06 },
    { freq: 1046.5, offset: 0.36, dur: 0.65, gain: 0.07 },
  ];

  for (const n of notes) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(n.freq, now + n.offset);
    gain.gain.setValueAtTime(0.0001, now + n.offset);
    gain.gain.exponentialRampToValueAtTime(n.gain, now + n.offset + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + n.offset + n.dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + n.offset);
    osc.stop(now + n.offset + n.dur + 0.03);
  }
}
