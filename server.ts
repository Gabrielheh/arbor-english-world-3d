import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import { registerAiRoutes } from './serverAiRoutes';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Audio TTS requires v1beta (SDK 3.0+ defaults to v1).
const apiKey = process.env.GEMINI_API_KEY;
const textAi = apiKey
  ? new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

const audioAi = apiKey
  ? new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

// Bounded in-memory LRU cache for generated WAV buffers (keyed by style + normalized text)
const MAX_CACHE_ENTRIES = 250;
const ttsCache = new Map<string, Buffer>();
let ttsBackoffUntil = 0;

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const id = setTimeout(() => reject(new Error(`${label} timeout after ${ms}ms`)), ms);
    promise.then(
      (v) => {
        clearTimeout(id);
        resolve(v);
      },
      (err) => {
        clearTimeout(id);
        reject(err);
      }
    );
  });
}

function getCachedAudio(key: string): Buffer | null {
  const hit = ttsCache.get(key);
  if (!hit) return null;
  // Refresh recency
  ttsCache.delete(key);
  ttsCache.set(key, hit);
  return hit;
}

function setCachedAudio(key: string, buf: Buffer): void {
  if (ttsCache.has(key)) {
    ttsCache.delete(key);
  } else if (ttsCache.size >= MAX_CACHE_ENTRIES) {
    const oldest = ttsCache.keys().next().value;
    if (oldest !== undefined) ttsCache.delete(oldest);
  }
  ttsCache.set(key, buf);
}

// Lightweight per-IP sliding window rate limiter for uncached TTS synthesis requests
const RATE_WINDOW_MS = 60_000;
const MAX_REQ_PER_WINDOW = 60;
const ipHits = new Map<string, number[]>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const prev = ipHits.get(ip) ?? [];
  const recent = prev.filter((t) => now - t < RATE_WINDOW_MS);
  if (recent.length >= MAX_REQ_PER_WINDOW) {
    ipHits.set(ip, recent);
    return true;
  }
  recent.push(now);
  ipHits.set(ip, recent);
  if (ipHits.size > 500) {
    for (const [k, times] of ipHits.entries()) {
      if (times.every((t) => now - t >= RATE_WINDOW_MS)) ipHits.delete(k);
    }
  }
  return false;
}

function sanitizeTtsText(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  // Strip control characters and collapse excessive whitespace
  return raw
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      neuralTtsAvailable: Boolean(audioAi),
      aiFeaturesAvailable: Boolean(textAi),
    });
  });

  registerAiRoutes(app, textAi);

  // Per-IP rate limiter for audio transcription requests
  const transcribeHits = new Map<string, number[]>();
  const TRANSCRIBE_MAX_PER_MIN = 20;
  const ALLOWED_AUDIO_MIMES = new Set([
    'audio/webm',
    'audio/mp4',
    'audio/ogg',
    'audio/wav',
    'audio/mpeg',
    'audio/mp3',
    'audio/x-m4a',
  ]);

  function isTranscribeRateLimited(ip: string): boolean {
    const now = Date.now();
    const prev = transcribeHits.get(ip) ?? [];
    const recent = prev.filter((t) => now - t < 60_000);
    if (recent.length >= TRANSCRIBE_MAX_PER_MIN) {
      transcribeHits.set(ip, recent);
      return true;
    }
    recent.push(now);
    transcribeHits.set(ip, recent);
    if (transcribeHits.size > 500) {
      for (const [k, times] of transcribeHits.entries()) {
        if (times.every((t) => now - t >= 60_000)) transcribeHits.delete(k);
      }
    }
    return false;
  }

  app.post(
    '/api/ai/transcribe',
    express.json({ limit: '5mb' }),
    async (req: Request, res: Response) => {
      if (!audioAi) {
        res.status(503).json({
          error: 'Transcrição inteligente indisponível no servidor.',
        });
        return;
      }

      const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
      if (isTranscribeRateLimited(clientIp)) {
        res.status(429).json({
          error: 'Muitas gravações em pouco tempo. Aguarde alguns segundos.',
        });
        return;
      }

      const rawData = typeof req.body?.audioBase64 === 'string' ? req.body.audioBase64.trim() : '';
      const rawMime = typeof req.body?.mimeType === 'string' ? req.body.mimeType : 'audio/webm';
      const baseMime = rawMime.split(';')[0].trim().toLowerCase();
      const mimeType = baseMime === 'audio/x-m4a' ? 'audio/mp4' : baseMime;

      if (!rawData || !/^[A-Za-z0-9+/=]+$/.test(rawData)) {
        res.status(400).json({ error: 'Áudio inválido ou vazio.' });
        return;
      }
      if (!ALLOWED_AUDIO_MIMES.has(baseMime)) {
        res.status(400).json({ error: `Formato de áudio não suportado (${baseMime}).` });
        return;
      }
      // ~3 MB max decoded audio (about 30-45s of compressed speech)
      if (rawData.length > 4_100_000) {
        res.status(413).json({ error: 'Áudio muito longo. Grave trechos mais curtos (até ~25 segundos).' });
        return;
      }
      if (rawData.length < 400) {
        res.status(400).json({ error: 'Gravação muito curta. Fale por pelo menos 1 segundo.' });
        return;
      }

      try {
        const interaction = await withTimeout(
          audioAi.interactions.create({
            model: 'gemini-3.5-transcribe',
            input: [
              {
                type: 'audio',
                data: rawData,
                mime_type: mimeType === 'audio/mp3' ? 'audio/mp3' : mimeType,
              },
              {
                type: 'text',
                text: 'Transcribe the exact American English words spoken in this audio. Do not translate, do not add notes, and do not explain. If no intelligible speech is present, return an empty string.',
              },
            ],
            store: false,
          }),
          12_000,
          'Transcribe'
        );

        const transcript = (interaction.output_text ?? '')
          .replace(/^["“”'\s]+|["“”'\s]+$/g, '')
          .replace(/\s+/g, ' ')
          .trim();

        res.json({ transcript });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Erro desconhecido';
        const status = /429|RESOURCE_EXHAUSTED/i.test(message) ? 429 : 502;
        console.error('[Transcribe]', status, message);
        res.status(status).json({
          error: 'Não foi possível transcrever o áudio agora. Tente novamente.',
        });
      }
    }
  );

  app.post('/api/tts', async (req: Request, res: Response) => {
    const text = sanitizeTtsText(req.body?.text);
    const mode = req.body?.mode === 'sentence' ? 'sentence' : 'word';

    if (!text) {
      res.status(400).json({ error: 'Texto vazio para síntese de voz.' });
      return;
    }
    if (text.length > 260) {
      res.status(400).json({ error: 'Texto muito longo (máximo de 260 caracteres).' });
      return;
    }

    const cacheKey = `${mode}:${text.toLowerCase()}`;
    const cached = getCachedAudio(cacheKey);
    if (cached) {
      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('X-TTS-Cache', 'HIT');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(cached);
      return;
    }

    if (!audioAi || Date.now() < ttsBackoffUntil) {
      res.status(Date.now() < ttsBackoffUntil ? 429 : 503).json({
        error: 'Voz neural temporariamente indisponível; usando voz local do navegador.',
      });
      return;
    }

    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (isRateLimited(clientIp)) {
      res.status(429).json({
        error: 'Muitas solicitações de áudio em pouco tempo. Aguarde alguns segundos.',
      });
      return;
    }

    try {
      const styleHint =
        mode === 'sentence'
          ? 'Clear, natural American English teacher reading a sentence warmly and steadily'
          : 'Clear, natural American English teacher pronouncing vocabulary distinctly';

      const interaction = await withTimeout(
        audioAi.interactions.create({
          model: 'gemini-3.8-flash-lite-tts',
          input: [
            {
              type: 'text',
              text,
              annotations: [
                {
                  type: 'speech_metadata',
                  style: styleHint,
                },
              ],
            },
          ],
          response_format: { type: 'audio' },
          generation_config: {
            speech_config: [
              {
                language: 'en-US',
                voice: 'Kore',
              },
            ],
          },
          store: false,
        }),
        5000,
        'TTS'
      );

      const audio = interaction.output_audio;
      if (!audio?.data) {
        res.status(502).json({
          error: 'O serviço de voz neural não retornou áudio.',
        });
        return;
      }

      const wavBuffer = Buffer.from(audio.data, 'base64');
      setCachedAudio(cacheKey, wavBuffer);

      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('X-TTS-Cache', 'MISS');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(wavBuffer);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erro desconhecido';
      const isQuota = /429|RESOURCE_EXHAUSTED/i.test(message);
      const isTimeout = /timeout/i.test(message);
      if (isQuota) {
        ttsBackoffUntil = Date.now() + 90_000;
      } else if (isTimeout) {
        ttsBackoffUntil = Date.now() + 60_000;
      }
      const status = isQuota
        ? 429
        : /403|PERMISSION_DENIED|API_KEY_INVALID/i.test(message)
          ? 503
          : isTimeout
            ? 504
            : 502;
      console.error('[TTS]', status, message);
      res.status(status).json({
        error: 'Não foi possível gerar a voz neural agora; usando voz local.',
      });
    }
  });

  if (!isProduction) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Arbor server listening on http://localhost:${PORT} (neuralTTS=${Boolean(audioAi)})`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Arbor server:', err);
  process.exit(1);
});
