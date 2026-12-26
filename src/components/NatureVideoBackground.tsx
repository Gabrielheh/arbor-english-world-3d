import { useEffect, useRef, useState } from 'react';
import { ambientAudio } from '../engine/ambientAudio';
import {
  getNatureCycleState,
  PERIOD_POSTERS,
  type NatureCycleState,
  type NatureVideoClip,
} from '../engine/natureCycle';

interface NatureVideoBackgroundProps {
  cycleAnchorTimestamp: number;
  focusMode?: boolean;
  onCycleUpdate?: (cycle: NatureCycleState) => void;
}

/**
 * Full-bleed looping real nature video background driven by the automatic 30-minute cycle.
 * - Crossfades smoothly between Morning, Afternoon, Dusk, and Night clips.
 * - Falls back gracefully to high-resolution photorealistic posters if a video stalls or fails.
 * - Pauses decoding when the browser tab is hidden to save battery and CPU.
 */
export function NatureVideoBackground({
  cycleAnchorTimestamp,
  focusMode = false,
  onCycleUpdate,
}: NatureVideoBackgroundProps) {
  const [cycle, setCycle] = useState<NatureCycleState>(() =>
    getNatureCycleState(cycleAnchorTimestamp)
  );
  const [displayedClip, setDisplayedClip] = useState<NatureVideoClip>(() => cycle.activeClip);
  const [previousClip, setPreviousClip] = useState<NatureVideoClip | null>(null);
  const [videoReady, setVideoReady] = useState<Record<string, boolean>>({});
  const [videoFailed, setVideoFailed] = useState<Record<string, boolean>>({});

  const activeVideoRef = useRef<HTMLVideoElement | null>(null);
  const prevVideoRef = useRef<HTMLVideoElement | null>(null);
  const onCycleUpdateRef = useRef(onCycleUpdate);
  onCycleUpdateRef.current = onCycleUpdate;

  // Tick automatic 30-minute cycle every second
  useEffect(() => {
    const sync = () => {
      const next = getNatureCycleState(cycleAnchorTimestamp, Date.now());
      setCycle(next);
      onCycleUpdateRef.current?.(next);
    };
    sync();
    const timer = window.setInterval(sync, 1000);
    return () => window.clearInterval(timer);
  }, [cycleAnchorTimestamp]);

  // Trigger smooth crossfade & ambient soundscape profile shift whenever clip changes
  useEffect(() => {
    ambientAudio.setProfile(cycle.activeClip.soundProfile);

    if (cycle.activeClip.id === displayedClip.id) return;
    setPreviousClip(displayedClip);
    setDisplayedClip(cycle.activeClip);

    const clearTimer = window.setTimeout(() => {
      setPreviousClip(null);
    }, 2200);
    return () => window.clearTimeout(clearTimer);
  }, [cycle.activeClip, displayedClip]);

  // Pause background video decoding when tab is hidden
  useEffect(() => {
    const handleVisibility = () => {
      const vids = [activeVideoRef.current, prevVideoRef.current];
      for (const vid of vids) {
        if (!vid) continue;
        if (document.hidden) {
          vid.pause();
        } else {
          vid.play().catch(() => {});
        }
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

  const periodTint =
    cycle.period === 'morning'
      ? 'from-[#0d1712]/62 via-[#09120e]/58 to-[#070f0b]/74'
      : cycle.period === 'afternoon'
        ? 'from-[#0c1813]/62 via-[#08120e]/58 to-[#070e0b]/74'
        : cycle.period === 'dusk'
          ? 'from-[#1f130f]/66 via-[#120d10]/62 to-[#080b0f]/78'
          : 'from-[#060c14]/70 via-[#060c14]/66 to-[#04080d]/82';

  const activePoster = PERIOD_POSTERS[cycle.period];
  const activeReady = Boolean(videoReady[displayedClip.id]) && !videoFailed[displayedClip.id];

  return (
    <div
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#0a120e]"
      aria-hidden="true"
    >
      {/* Always-mounted high-resolution photorealistic fallback poster with gentle drift */}
      <img
        key={activePoster}
        src={activePoster}
        alt=""
        className={`poster-drift absolute inset-0 h-full w-full object-cover transition-all duration-[900ms] ${
          focusMode ? 'brightness-[0.50] saturate-[0.75]' : 'brightness-[0.72]'
        }`}
        style={{ opacity: 1 }}
      />

      {/* Previous clip fading out */}
      {previousClip && !videoFailed[previousClip.id] && (
        <video
          key={`prev-${previousClip.id}`}
          ref={prevVideoRef}
          src={previousClip.url}
          poster={previousClip.poster}
          muted
          loop
          playsInline
          autoPlay
          preload="auto"
          className={`absolute inset-0 h-full w-full object-cover transition-all duration-[900ms] ${
            focusMode ? 'brightness-[0.50] saturate-[0.75]' : 'brightness-[0.72]'
          }`}
          style={{ opacity: 0 }}
        />
      )}

      {/* Active looping HD nature clip */}
      {!videoFailed[displayedClip.id] && (
        <video
          key={displayedClip.id}
          ref={activeVideoRef}
          src={displayedClip.url}
          poster={displayedClip.poster}
          muted
          loop
          playsInline
          autoPlay
          preload="auto"
          onCanPlay={() => {
            setVideoReady((prev) => ({ ...prev, [displayedClip.id]: true }));
            activeVideoRef.current?.play().catch(() => {});
          }}
          onError={() => {
            setVideoFailed((prev) => ({ ...prev, [displayedClip.id]: true }));
          }}
          className={`absolute inset-0 h-full w-full object-cover transition-all duration-[900ms] ${
            focusMode ? 'brightness-[0.50] saturate-[0.75]' : 'brightness-[0.72]'
          }`}
          style={{ opacity: activeReady ? 1 : 0 }}
        />
      )}

      {/* Calming dark veil so foreground lessons remain crisp and comfortable to read */}
      <div
        className={`absolute inset-0 bg-gradient-to-b transition-colors duration-[2500ms] ${periodTint}`}
      />
      <div
        className={`absolute inset-0 transition-all duration-700 ${
          focusMode
            ? 'bg-[#060c09]/38 backdrop-blur-[2px]'
            : 'bg-transparent'
        }`}
      />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(5,10,8,0.18)_20%,rgba(3,7,5,0.68)_100%)]" />
    </div>
  );
}
