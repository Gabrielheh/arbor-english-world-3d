import type { NatureVideoClip } from './natureCycle';

export type SoundProfile = NatureVideoClip['soundProfile'];

/**
 * Procedural Web Audio natural soundscape engine.
 * - Zero external MP3 dependencies (never 404s, zero licensing conflicts).
 * - Independent volume & mute control.
 * - Smooth crossfades when switching between Morning / Afternoon / Dusk / Night.
 * - Automatic speech ducking: ramps ambient sound down smoothly during TTS or Listening playback.
 */
class AmbientSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private duckGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private streamGain: GainNode | null = null;
  private nightGain: GainNode | null = null;
  private started = false;

  private userVolume = 0.22;
  private muted = false;
  private ducked = false;
  private profile: SoundProfile = 'forest_birds';
  private chirpTimer: number | null = null;
  private cricketTimer: number | null = null;

  private createPinkNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = sampleRate * 4;
    const buffer = ctx.createBuffer(2, length, sampleRate);

    for (let ch = 0; ch < 2; ch += 1) {
      const data = buffer.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < length; i += 1) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.05;
        b6 = white * 0.115926;
      }
    }
    return buffer;
  }

  public initAndStart(): boolean {
    if (typeof window === 'undefined') return false;
    if (this.started && this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return true;
    }

    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return false;

    try {
      const ctx = new Ctor();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.setValueAtTime(this.muted ? 0 : this.userVolume, ctx.currentTime);
      master.connect(ctx.destination);
      this.masterGain = master;

      const duck = ctx.createGain();
      duck.gain.setValueAtTime(this.ducked ? 0.12 : 1.0, ctx.currentTime);
      duck.connect(master);
      this.duckGain = duck;

      const noiseBuffer = this.createPinkNoiseBuffer(ctx);

      // 1. Soft wind & rustling leaves bed
      const windSource = ctx.createBufferSource();
      windSource.buffer = noiseBuffer;
      windSource.loop = true;

      const windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 340;
      windFilter.Q.value = 0.85;

      const windLfo = ctx.createOscillator();
      windLfo.type = 'sine';
      windLfo.frequency.value = 0.09;
      const windLfoGain = ctx.createGain();
      windLfoGain.gain.value = 135;
      windLfo.connect(windLfoGain);
      windLfoGain.connect(windFilter.frequency);
      windLfo.start();

      const windGain = ctx.createGain();
      windGain.gain.value = 0.55;
      windSource.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(duck);
      windSource.start();
      this.windGain = windGain;

      // 2. Gentle valley stream / water bed
      const streamSource = ctx.createBufferSource();
      streamSource.buffer = noiseBuffer;
      streamSource.loop = true;

      const streamHigh = ctx.createBiquadFilter();
      streamHigh.type = 'highpass';
      streamHigh.frequency.value = 620;

      const streamLow = ctx.createBiquadFilter();
      streamLow.type = 'lowpass';
      streamLow.frequency.value = 2100;

      const streamGain = ctx.createGain();
      streamGain.gain.value = 0.0;
      streamSource.connect(streamHigh);
      streamHigh.connect(streamLow);
      streamLow.connect(streamGain);
      streamGain.connect(duck);
      streamSource.start();
      this.streamGain = streamGain;

      // 3. Soft night air bed
      const nightSource = ctx.createBufferSource();
      nightSource.buffer = noiseBuffer;
      nightSource.loop = true;
      const nightFilter = ctx.createBiquadFilter();
      nightFilter.type = 'lowpass';
      nightFilter.frequency.value = 260;
      const nightGain = ctx.createGain();
      nightGain.gain.value = 0.0;
      nightSource.connect(nightFilter);
      nightFilter.connect(nightGain);
      nightGain.connect(duck);
      nightSource.start();
      this.nightGain = nightGain;

      this.started = true;
      this.applyProfile(this.profile);
      this.startOrganicEvents();
      return true;
    } catch {
      return false;
    }
  }

  private startOrganicEvents() {
    if (this.chirpTimer !== null) window.clearInterval(this.chirpTimer);
    if (this.cricketTimer !== null) window.clearInterval(this.cricketTimer);

    // Subtle distant bird calls during morning / afternoon
    this.chirpTimer = window.setInterval(() => {
      if (!this.ctx || !this.duckGain || this.muted || this.ctx.state !== 'running') return;
      if (this.profile !== 'forest_birds' && this.profile !== 'valley_stream') return;
      if (Math.random() > (this.profile === 'forest_birds' ? 0.58 : 0.34)) return;
      this.playSoftBirdChirp();
    }, 4200);

    // Delicate distant evening cricket tone at dusk / night
    this.cricketTimer = window.setInterval(() => {
      if (!this.ctx || !this.duckGain || this.muted || this.ctx.state !== 'running') return;
      if (this.profile !== 'night_calm' && this.profile !== 'dusk_breeze') return;
      if (Math.random() > 0.55) return;
      this.playSoftEveningCricket();
    }, 3600);
  }

  private playSoftBirdChirp() {
    const ctx = this.ctx;
    const target = this.duckGain;
    if (!ctx || !target) return;

    const now = ctx.currentTime;
    const notes = 2 + Math.floor(Math.random() * 2);
    const baseFreq = 2400 + Math.random() * 1400;

    for (let i = 0; i < notes; i += 1) {
      const start = now + i * (0.14 + Math.random() * 0.08);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq, start);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * (1.16 + Math.random() * 0.14), start + 0.06);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.94, start + 0.14);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.032, start + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.15);

      osc.connect(gain);
      gain.connect(target);
      osc.start(start);
      osc.stop(start + 0.17);
    }
  }

  private playSoftEveningCricket() {
    const ctx = this.ctx;
    const target = this.duckGain;
    if (!ctx || !target) return;

    const now = ctx.currentTime;
    const freq = 3650 + Math.random() * 350;
    const pulses = 3 + Math.floor(Math.random() * 2);

    for (let i = 0; i < pulses; i += 1) {
      const t = now + i * 0.075;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.012, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);

      osc.connect(gain);
      gain.connect(target);
      osc.start(t);
      osc.stop(t + 0.065);
    }
  }

  public setProfile(profile: SoundProfile) {
    this.profile = profile;
    this.applyProfile(profile);
  }

  private applyProfile(profile: SoundProfile) {
    if (!this.ctx || !this.windGain || !this.streamGain || !this.nightGain) return;
    const t = this.ctx.currentTime;
    const tau = 1.6; // smooth multi-second crossfade

    const windTarget =
      profile === 'forest_birds' ? 0.58 : profile === 'valley_stream' ? 0.36 : profile === 'dusk_breeze' ? 0.65 : 0.4;
    const streamTarget =
      profile === 'valley_stream' ? 0.46 : profile === 'forest_birds' ? 0.12 : 0.05;
    const nightTarget =
      profile === 'night_calm' ? 0.52 : profile === 'dusk_breeze' ? 0.25 : 0.0;

    this.windGain.gain.setTargetAtTime(windTarget, t, tau);
    this.streamGain.gain.setTargetAtTime(streamTarget, t, tau);
    this.nightGain.gain.setTargetAtTime(nightTarget, t, tau);
  }

  public setVolume(volume: number) {
    this.userVolume = Math.max(0, Math.min(1, volume));
    if (this.ctx && this.masterGain) {
      const target = this.muted ? 0 : this.userVolume;
      this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.12);
    }
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (this.ctx && this.masterGain) {
      const target = this.muted ? 0 : this.userVolume;
      this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.18);
    }
  }

  /**
   * Automatically lowers ambient volume during English pronunciation / listening playback
   * and gradually restores it once speech finishes.
   */
  public setSpeechDucking(active: boolean) {
    this.ducked = active;
    if (!this.ctx || !this.duckGain) return;
    const target = active ? 0.12 : 1.0;
    const timeConstant = active ? 0.15 : 0.55;
    this.duckGain.gain.setTargetAtTime(target, this.ctx.currentTime, timeConstant);
  }
}

export const ambientAudio = new AmbientSoundEngine();
