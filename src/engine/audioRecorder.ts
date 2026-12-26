// Audio recorder helper with auto-gain, noise suppression, and live volume metering

export interface AudioRecordingResult {
  base64: string;
  mimeType: string;
  durationMs: number;
  peakLevel: number;
}

export interface AudioRecorderHandle {
  stop: () => Promise<AudioRecordingResult | null>;
  cancel: () => void;
}

function pickSupportedMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
    'audio/ogg',
  ];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) return mime;
  }
  return '';
}

export function isMediaRecorderSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    typeof MediaRecorder !== 'undefined'
  );
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const comma = result.indexOf(',');
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(new Error('Falha ao ler áudio gravado.'));
    reader.readAsDataURL(blob);
  });
}

export async function startSmartAudioRecording(options: {
  onLevel?: (level: number) => void;
  onError?: (messagePt: string) => void;
  maxDurationMs?: number;
}): Promise<AudioRecorderHandle | null> {
  if (!isMediaRecorderSupported()) {
    options.onError?.('Seu navegador não suporta gravação de áudio neste ambiente.');
    return null;
  }

  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        channelCount: 1,
      },
    });
  } catch (err) {
    const name = err instanceof Error ? err.name : '';
    if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
      options.onError?.(
        'Permissão de microfone negada. Clique no cadeado da barra do navegador e permita o uso do microfone.'
      );
    } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
      options.onError?.('Nenhum microfone foi encontrado neste aparelho.');
    } else {
      options.onError?.('Não foi possível abrir o microfone agora. Tente novamente.');
    }
    return null;
  }

  const preferredMime = pickSupportedMimeType();
  let recorder: MediaRecorder;
  try {
    recorder = preferredMime
      ? new MediaRecorder(stream, { mimeType: preferredMime, audioBitsPerSecond: 48_000 })
      : new MediaRecorder(stream);
  } catch {
    try {
      recorder = new MediaRecorder(stream);
    } catch {
      stream.getTracks().forEach((t) => t.stop());
      options.onError?.('Formato de gravação não suportado neste navegador.');
      return null;
    }
  }

  const chunks: Blob[] = [];
  const startedAt = Date.now();
  let peakLevel = 0;
  let stopped = false;
  let cancelled = false;
  let rafId = 0;
  let meterCtx: AudioContext | null = null;
  let maxTimer: number | null = null;

  const cleanupResources = () => {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    if (maxTimer !== null) {
      window.clearTimeout(maxTimer);
      maxTimer = null;
    }
    stream.getTracks().forEach((t) => t.stop());
    if (meterCtx) {
      meterCtx.close().catch(() => {});
      meterCtx = null;
    }
  };

  // Live microphone volume meter so user knows their voice is being captured
  try {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (Ctor) {
      meterCtx = new Ctor();
      const source = meterCtx.createMediaStreamSource(stream);
      const analyser = meterCtx.createAnalyser();
      analyser.fftSize = 512;
      source.connect(analyser);
      const data = new Uint8Array(analyser.fftSize);

      const tick = () => {
        if (stopped || cancelled) return;
        analyser.getByteTimeDomainData(data);
        let sumSq = 0;
        for (let i = 0; i < data.length; i += 1) {
          const norm = (data[i] - 128) / 128;
          sumSq += norm * norm;
        }
        const rms = Math.sqrt(sumSq / data.length);
        // Boost visual sensitivity gently so normal speech moves the meter clearly
        const level = Math.min(1, rms * 4.2);
        if (level > peakLevel) peakLevel = level;
        options.onLevel?.(level);
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
    }
  } catch {
    // Metering is optional; recording continues cleanly
  }

  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  let resolveStop: ((res: AudioRecordingResult | null) => void) | null = null;
  const stopPromise = new Promise<AudioRecordingResult | null>((resolve) => {
    resolveStop = resolve;
  });

  recorder.onstop = async () => {
    const durationMs = Date.now() - startedAt;
    const rawMime = recorder.mimeType || preferredMime || 'audio/webm';
    cleanupResources();
    options.onLevel?.(0);

    if (cancelled || chunks.length === 0) {
      resolveStop?.(null);
      return;
    }

    const blob = new Blob(chunks, { type: rawMime });
    if (blob.size < 350) {
      resolveStop?.(null);
      return;
    }

    try {
      const base64 = await blobToBase64(blob);
      resolveStop?.({
        base64,
        mimeType: rawMime.split(';')[0].trim().toLowerCase() || 'audio/webm',
        durationMs,
        peakLevel,
      });
    } catch {
      resolveStop?.(null);
    }
  };

  recorder.start(150);

  if (options.maxDurationMs && options.maxDurationMs > 0) {
    maxTimer = window.setTimeout(() => {
      if (!stopped && !cancelled && recorder.state !== 'inactive') {
        stopped = true;
        recorder.stop();
      }
    }, options.maxDurationMs);
  }

  return {
    stop: async () => {
      if (!stopped && !cancelled && recorder.state !== 'inactive') {
        stopped = true;
        try {
          recorder.stop();
        } catch {
          cleanupResources();
          return null;
        }
      }
      return stopPromise;
    },
    cancel: () => {
      cancelled = true;
      stopped = true;
      if (recorder.state !== 'inactive') {
        try {
          recorder.stop();
        } catch {
          // ignore
        }
      } else {
        cleanupResources();
      }
      options.onLevel?.(0);
    },
  };
}
