export type NaturePeriod = 'morning' | 'afternoon' | 'dusk' | 'night';

export const CYCLE_DURATION_MS = 30 * 60 * 1000; // 30 minutes total
export const MORNING_END_MS = 10 * 60 * 1000; // 00:00 - 10:00
export const AFTERNOON_END_MS = 20 * 60 * 1000; // 10:00 - 20:00
export const DUSK_END_MS = 25 * 60 * 1000; // 20:00 - 25:00 (25:00 - 30:00 = night)

export interface NatureVideoClip {
  id: string;
  period: NaturePeriod;
  title: string;
  sourceName: string;
  license: string;
  sourcePage: string;
  url: string;
  poster: string;
  soundProfile: 'forest_birds' | 'valley_stream' | 'dusk_breeze' | 'night_calm';
}

export const PERIOD_LABELS_PT: Record<NaturePeriod, string> = {
  morning: 'Manhã',
  afternoon: 'Tarde',
  dusk: 'Entardecer',
  night: 'Noite',
};

export const PERIOD_POSTERS: Record<NaturePeriod, string> = {
  morning: '/src/assets/images/nature_morning_forest_1797954325892.jpg',
  afternoon: '/src/assets/images/nature_afternoon_valley_1797954327647.jpg',
  dusk: '/src/assets/images/nature_night_forest_lake_1797954325720.jpg',
  night: '/src/assets/images/nature_night_forest_lake_1797954325720.jpg',
};

/**
 * Verified free stock nature videos (Mixkit Free Video License — commercial & non-commercial use, no watermark).
 * Sizes kept moderate (3–14 MB, 720p HD) for smooth progressive playback and low bandwidth.
 */
export const NATURE_VIDEO_CLIPS: NatureVideoClip[] = [
  // Morning (00:00 – 10:00)
  {
    id: 'morn-1',
    period: 'morning',
    title: 'Sunlight crossing the branches of trees',
    sourceName: 'Mixkit',
    license: 'Mixkit Stock Video Free License',
    sourcePage: 'https://mixkit.co/free-stock-video/sunlight-crossing-the-branches-of-trees-1709/',
    url: 'https://assets.mixkit.co/videos/1709/1709-720.mp4',
    poster: PERIOD_POSTERS.morning,
    soundProfile: 'forest_birds',
  },
  {
    id: 'morn-2',
    period: 'morning',
    title: 'Tree branches in the breeze',
    sourceName: 'Mixkit',
    license: 'Mixkit Stock Video Free License',
    sourcePage: 'https://mixkit.co/free-stock-video/tree-branches-in-the-breeze-1188/',
    url: 'https://assets.mixkit.co/videos/1188/1188-720.mp4',
    poster: PERIOD_POSTERS.morning,
    soundProfile: 'forest_birds',
  },

  // Afternoon (10:00 – 20:00)
  {
    id: 'aft-1',
    period: 'afternoon',
    title: 'Mountainous area in the Alps',
    sourceName: 'Mixkit',
    license: 'Mixkit Stock Video Free License',
    sourcePage: 'https://mixkit.co/free-stock-video/mountainous-area-in-the-alps-4132/',
    url: 'https://assets.mixkit.co/videos/4132/4132-720.mp4',
    poster: PERIOD_POSTERS.afternoon,
    soundProfile: 'valley_stream',
  },
  {
    id: 'aft-2',
    period: 'afternoon',
    title: 'Sunny day in a forest seen in detail',
    sourceName: 'Mixkit',
    license: 'Mixkit Stock Video Free License',
    sourcePage: 'https://mixkit.co/free-stock-video/sunny-day-in-a-forest-seen-in-detail-5022/',
    url: 'https://assets.mixkit.co/videos/5022/5022-720.mp4',
    poster: PERIOD_POSTERS.afternoon,
    soundProfile: 'forest_birds',
  },
  {
    id: 'aft-3',
    period: 'afternoon',
    title: 'Aerial view of a large river',
    sourceName: 'Mixkit',
    license: 'Mixkit Stock Video Free License',
    sourcePage: 'https://mixkit.co/free-stock-video/aerial-view-of-a-large-river-43605/',
    url: 'https://assets.mixkit.co/videos/43605/43605-720.mp4',
    poster: PERIOD_POSTERS.afternoon,
    soundProfile: 'valley_stream',
  },

  // Dusk (20:00 – 25:00)
  {
    id: 'dusk-1',
    period: 'dusk',
    title: 'Sunset from a forest full of pines',
    sourceName: 'Mixkit',
    license: 'Mixkit Stock Video Free License',
    sourcePage: 'https://mixkit.co/free-stock-video/sunset-from-a-forest-full-of-pines-3395/',
    url: 'https://assets.mixkit.co/videos/3395/3395-720.mp4',
    poster: PERIOD_POSTERS.dusk,
    soundProfile: 'dusk_breeze',
  },
  {
    id: 'dusk-2',
    period: 'dusk',
    title: 'Tilt aerial shot of a forest at sunset',
    sourceName: 'Mixkit',
    license: 'Mixkit Stock Video Free License',
    sourcePage: 'https://mixkit.co/free-stock-video/tilt-aerial-shot-of-a-forest-at-sunset-34849/',
    url: 'https://assets.mixkit.co/videos/34849/34849-720.mp4',
    poster: PERIOD_POSTERS.dusk,
    soundProfile: 'dusk_breeze',
  },

  // Night (25:00 – 30:00)
  {
    id: 'night-1',
    period: 'night',
    title: 'Starry night in the desert',
    sourceName: 'Mixkit',
    license: 'Mixkit Stock Video Free License',
    sourcePage: 'https://mixkit.co/free-stock-video/starry-night-in-the-desert-46119/',
    url: 'https://assets.mixkit.co/videos/46119/46119-720.mp4',
    poster: PERIOD_POSTERS.night,
    soundProfile: 'night_calm',
  },
  {
    id: 'night-2',
    period: 'night',
    title: 'Full moon with a soft haze',
    sourceName: 'Mixkit',
    license: 'Mixkit Stock Video Free License',
    sourcePage: 'https://mixkit.co/free-stock-video/full-moon-with-a-soft-haze-4433/',
    url: 'https://assets.mixkit.co/videos/4433/4433-720.mp4',
    poster: PERIOD_POSTERS.night,
    soundProfile: 'night_calm',
  },
];

export interface NatureCycleState {
  elapsedMs: number;
  progress: number; // 0..1 within 30 minutes
  period: NaturePeriod;
  periodLabelPt: string;
  activeClip: NatureVideoClip;
  formattedTime: string;
}

export function getNatureCycleState(anchorMs: number, nowMs: number = Date.now()): NatureCycleState {
  const rawDelta = Math.max(0, nowMs - anchorMs);
  const elapsedMs = rawDelta % CYCLE_DURATION_MS;
  const progress = elapsedMs / CYCLE_DURATION_MS;

  let period: NaturePeriod;
  let periodStartMs: number;
  let periodLenMs: number;

  if (elapsedMs < MORNING_END_MS) {
    period = 'morning';
    periodStartMs = 0;
    periodLenMs = MORNING_END_MS;
  } else if (elapsedMs < AFTERNOON_END_MS) {
    period = 'afternoon';
    periodStartMs = MORNING_END_MS;
    periodLenMs = AFTERNOON_END_MS - MORNING_END_MS;
  } else if (elapsedMs < DUSK_END_MS) {
    period = 'dusk';
    periodStartMs = AFTERNOON_END_MS;
    periodLenMs = DUSK_END_MS - AFTERNOON_END_MS;
  } else {
    period = 'night';
    periodStartMs = DUSK_END_MS;
    periodLenMs = CYCLE_DURATION_MS - DUSK_END_MS;
  }

  const periodClips = NATURE_VIDEO_CLIPS.filter((c) => c.period === period);
  const periodElapsed = elapsedMs - periodStartMs;
  const clipIdx = Math.min(
    periodClips.length - 1,
    Math.floor((periodElapsed / periodLenMs) * periodClips.length)
  );

  const totalSec = Math.floor(elapsedMs / 1000);
  const mm = String(Math.floor(totalSec / 60)).padStart(2, '0');
  const ss = String(totalSec % 60).padStart(2, '0');

  return {
    elapsedMs,
    progress,
    period,
    periodLabelPt: PERIOD_LABELS_PT[period],
    activeClip: periodClips[clipIdx] ?? NATURE_VIDEO_CLIPS[0],
    formattedTime: `${mm}:${ss}`,
  };
}
