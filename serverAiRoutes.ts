import type { Express, Request, Response } from 'express';
import { GoogleGenAI } from '@google/genai';

const VALID_LEVELS = new Set(['A1', 'A2', 'B1', 'B2', 'C1', 'C2']);
const AI_RATE_WINDOW_MS = 60_000;
const MAX_AI_REQ_PER_WINDOW = 25;
const aiIpHits = new Map<string, number[]>();

function isAiRateLimited(ip: string): boolean {
  const now = Date.now();
  const prev = aiIpHits.get(ip) ?? [];
  const recent = prev.filter((t) => now - t < AI_RATE_WINDOW_MS);
  if (recent.length >= MAX_AI_REQ_PER_WINDOW) {
    aiIpHits.set(ip, recent);
    return true;
  }
  recent.push(now);
  aiIpHits.set(ip, recent);
  if (aiIpHits.size > 500) {
    for (const [k, times] of aiIpHits.entries()) {
      if (times.every((t) => now - t >= AI_RATE_WINDOW_MS)) aiIpHits.delete(k);
    }
  }
  return false;
}

function cleanText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function cleanLevel(raw: unknown): string {
  if (typeof raw === 'string' && VALID_LEVELS.has(raw.toUpperCase())) {
    return raw.toUpperCase();
  }
  return 'A2';
}

function parseJsonResponse<T>(rawText: string | undefined): T {
  const cleaned = (rawText ?? '').trim().replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
  if (!cleaned) {
    throw new Error('EMPTY_MODEL_OUTPUT');
  }
  return JSON.parse(cleaned) as T;
}

function sendAiError(res: Response, err: unknown, tag: string): void {
  const message = err instanceof Error ? err.message : 'Erro desconhecido';
  console.error(`[AI:${tag}]`, message);
  if (/429|RESOURCE_EXHAUSTED/i.test(message)) {
    res.status(429).json({
      error: 'Limite temporário atingido. Aguarde alguns segundos e tente novamente.',
    });
    return;
  }
  if (/403|PERMISSION_DENIED|API_KEY_INVALID/i.test(message)) {
    res.status(503).json({
      error: 'O recurso inteligente não está autorizado neste ambiente. Verifique as configurações de chave.',
    });
    return;
  }
  if (message === 'EMPTY_MODEL_OUTPUT' || err instanceof SyntaxError) {
    res.status(502).json({
      error: 'A resposta não pôde ser interpretada. Tente gerar novamente.',
    });
    return;
  }
  res.status(502).json({
    error: 'Não foi possível concluir a solicitação inteligente agora. Tente novamente.',
  });
}

function ensureAiReady(ai: GoogleGenAI | null, req: Request, res: Response): ai is GoogleGenAI {
  if (!ai) {
    res.status(503).json({
      error: 'Os recursos inteligentes estão temporariamente indisponíveis neste servidor.',
    });
    return false;
  }
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  if (isAiRateLimited(ip)) {
    res.status(429).json({
      error: 'Muitas solicitações seguidas. Aguarde alguns segundos antes de tentar novamente.',
    });
    return false;
  }
  return true;
}

export function registerAiRoutes(app: Express, ai: GoogleGenAI | null): void {
  // 1. Dynamic Listening exercise tailored to CEFR level
  app.post('/api/ai/generate-listening', async (req: Request, res: Response) => {
    if (!ensureAiReady(ai, req, res)) return;
    const level = cleanLevel(req.body?.level);
    const exType = req.body?.type === 'dictation' ? 'dictation' : 'comprehension';
    const theme = cleanText(req.body?.theme, 80);

    const prompt =
      exType === 'dictation'
        ? `Create ONE realistic American English (en-US) listening dictation exercise for CEFR level ${level}${
            theme ? ` about "${theme}"` : ''
          }. The audioText should be 1 natural sentence (6 to 14 words depending on level). correctAnswer must equal audioText exactly. Keep instructions and explanations in Brazilian Portuguese.`
        : `Create ONE realistic American English (en-US) listening comprehension exercise for CEFR level ${level}${
            theme ? ` about "${theme}"` : ''
          }. audioText must be 2 to 4 natural spoken sentences. Provide 4 distinct multiple-choice options in English where EXACTLY one equals correctAnswer. The question and options must NOT quote or leak the whole audioText verbatim. Provide explanationPt, instructionPt, questionPt, and translationPt in Brazilian Portuguese.`;

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: prompt,
        system_instruction:
          'You are an American English curriculum designer for Brazilian Portuguese speakers. Use strictly American English spelling and expressions (color, favorite, schedule, subway, apartment). Respond ONLY with valid JSON matching the schema.',
        generation_config: { thinking_level: 'low' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              audioText: { type: 'string' },
              instructionPt: { type: 'string' },
              question: { type: 'string' },
              questionPt: { type: 'string' },
              options: {
                type: 'array',
                items: { type: 'string' },
              },
              correctAnswer: { type: 'string' },
              explanationPt: { type: 'string' },
              translationPt: { type: 'string' },
            },
            required: [
              'title',
              'audioText',
              'instructionPt',
              'question',
              'questionPt',
              'correctAnswer',
              'explanationPt',
              'translationPt',
            ],
          },
        },
      });

      const data = parseJsonResponse<{
        title: string;
        audioText: string;
        instructionPt: string;
        question: string;
        questionPt: string;
        options?: string[];
        correctAnswer: string;
        explanationPt: string;
        translationPt: string;
      }>(interaction.output_text);

      const audioText = cleanText(data.audioText, 420);
      if (!audioText) {
        res.status(502).json({ error: 'O exercício gerado veio incompleto. Tente novamente.' });
        return;
      }

      const rawOptions = Array.isArray(data.options)
        ? data.options.map((o) => cleanText(o, 160)).filter(Boolean).slice(0, 4)
        : [];
      const correctAnswer =
        exType === 'dictation' ? audioText : cleanText(data.correctAnswer, 160);

      if (exType === 'comprehension') {
        if (!rawOptions.includes(correctAnswer)) {
          rawOptions.unshift(correctAnswer);
        }
        if (rawOptions.length < 2) {
          res.status(502).json({ error: 'Opções insuficientes no exercício gerado. Tente novamente.' });
          return;
        }
      }

      res.json({
        id: `ai-lis-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        level,
        type: exType,
        title: cleanText(data.title, 100) || 'Prática de escuta',
        audioText,
        instructionPt: cleanText(data.instructionPt, 200) || 'Ouça o áudio com atenção.',
        question:
          cleanText(data.question, 220) ||
          (exType === 'dictation' ? 'Type the exact sentence you heard.' : 'What is the main idea?'),
        questionPt: cleanText(data.questionPt, 220),
        options: exType === 'comprehension' ? rawOptions.slice(0, 4) : undefined,
        correctAnswer,
        explanationPt: cleanText(data.explanationPt, 320),
        translationPt: cleanText(data.translationPt, 420),
      });
    } catch (err) {
      sendAiError(res, err, 'generate-listening');
    }
  });

  // 2. Dynamic Reading passage tailored to CEFR level
  app.post('/api/ai/generate-reading', async (req: Request, res: Response) => {
    if (!ensureAiReady(ai, req, res)) return;
    const level = cleanLevel(req.body?.level);
    const theme = cleanText(req.body?.theme, 80);

    const prompt = `Create ONE original, engaging American English (en-US) short reading passage for CEFR level ${level}${
      theme ? ` about "${theme}"` : ''
    }. Length: 55-120 words depending on level. Include a glossary of 4 useful words (en/pt) and EXACTLY 3 multiple-choice comprehension questions with 4 options each and 0-based correctIndex. Explanations and translations must be in Brazilian Portuguese.`;

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: prompt,
        system_instruction:
          'You are an American English reading teacher for Brazilian Portuguese speakers. Use strictly American English spelling. Respond ONLY with valid JSON matching the schema.',
        generation_config: { thinking_level: 'low' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              titlePt: { type: 'string' },
              text: { type: 'string' },
              glossary: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    en: { type: 'string' },
                    pt: { type: 'string' },
                  },
                  required: ['en', 'pt'],
                },
              },
              questions: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    question: { type: 'string' },
                    questionPt: { type: 'string' },
                    options: {
                      type: 'array',
                      items: { type: 'string' },
                    },
                    correctIndex: { type: 'integer' },
                    explanationPt: { type: 'string' },
                  },
                  required: ['question', 'questionPt', 'options', 'correctIndex', 'explanationPt'],
                },
              },
            },
            required: ['title', 'titlePt', 'text', 'glossary', 'questions'],
          },
        },
      });

      const data = parseJsonResponse<{
        title: string;
        titlePt: string;
        text: string;
        glossary: { en: string; pt: string }[];
        questions: {
          question: string;
          questionPt: string;
          options: string[];
          correctIndex: number;
          explanationPt: string;
        }[];
      }>(interaction.output_text);

      const text = cleanText(data.text, 1200);
      const questions = Array.isArray(data.questions)
        ? data.questions
            .slice(0, 3)
            .map((q, idx) => {
              const opts = Array.isArray(q.options)
                ? q.options.map((o) => cleanText(o, 140)).filter(Boolean).slice(0, 4)
                : [];
              const safeIdx =
                typeof q.correctIndex === 'number' && q.correctIndex >= 0 && q.correctIndex < opts.length
                  ? q.correctIndex
                  : 0;
              return {
                id: `ai-rq-${Date.now()}-${idx}`,
                question: cleanText(q.question, 220),
                questionPt: cleanText(q.questionPt, 220),
                options: opts,
                correctIndex: safeIdx,
                explanationPt: cleanText(q.explanationPt, 300),
              };
            })
            .filter((q) => q.question && q.options.length >= 2)
        : [];

      if (!text || questions.length === 0) {
        res.status(502).json({ error: 'O texto gerado veio incompleto. Tente novamente.' });
        return;
      }

      const glossary = Array.isArray(data.glossary)
        ? data.glossary
            .slice(0, 6)
            .map((g) => ({ en: cleanText(g.en, 50), pt: cleanText(g.pt, 80) }))
            .filter((g) => g.en && g.pt)
        : [];

      res.json({
        id: `ai-read-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        level,
        title: cleanText(data.title, 100) || 'Leitura personalizada',
        titlePt: cleanText(data.titlePt, 120),
        text,
        glossary,
        questions,
      });
    } catch (err) {
      sendAiError(res, err, 'generate-reading');
    }
  });

  // 3. Real Writing feedback with corrections and explanations in PT-BR
  app.post('/api/ai/evaluate-writing', async (req: Request, res: Response) => {
    if (!ensureAiReady(ai, req, res)) return;
    const level = cleanLevel(req.body?.level);
    const promptEn = cleanText(req.body?.promptEn, 300);
    const grammarHintPt = cleanText(req.body?.grammarHintPt, 200);
    const userText = cleanText(req.body?.userText, 1200);

    if (userText.length < 3) {
      res.status(400).json({ error: 'Escreva pelo menos uma frase curta em inglês antes de avaliar.' });
      return;
    }

    const prompt = `Evaluate this Brazilian learner's American English writing response (CEFR target: ${level}).
Prompt given: "${promptEn || 'Free writing in English'}"
${grammarHintPt ? `Focus hint: "${grammarHintPt}"` : ''}
Learner's text: """${userText}"""

Provide:
- score (0 to 100, fair for level ${level})
- passed (boolean, true if score >= 65)
- summaryPt (short encouraging 1-2 sentence overview in Brazilian Portuguese)
- correctedText (the learner's exact idea fixed in clean American English)
- naturalAlternativeEn (how a native American speaker would naturally phrase it)
- naturalAlternativePt (Brazilian Portuguese translation of the natural alternative)
- strengthsPt (1 to 3 concise strengths in PT-BR)
- corrections (0 to 5 specific fixes: original, suggestion, reasonPt in PT-BR; empty array if no errors)`;

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: prompt,
        system_instruction:
          'You are a warm, precise American English writing tutor helping a Brazilian learner. Never invent errors that are not there. Write all explanations, summaries, and strengths in clear Brazilian Portuguese. Respond ONLY with valid JSON.',
        generation_config: { thinking_level: 'low' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              score: { type: 'integer' },
              passed: { type: 'boolean' },
              summaryPt: { type: 'string' },
              correctedText: { type: 'string' },
              naturalAlternativeEn: { type: 'string' },
              naturalAlternativePt: { type: 'string' },
              strengthsPt: { type: 'array', items: { type: 'string' } },
              corrections: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    original: { type: 'string' },
                    suggestion: { type: 'string' },
                    reasonPt: { type: 'string' },
                  },
                  required: ['original', 'suggestion', 'reasonPt'],
                },
              },
            },
            required: [
              'score',
              'passed',
              'summaryPt',
              'correctedText',
              'naturalAlternativeEn',
              'naturalAlternativePt',
              'strengthsPt',
              'corrections',
            ],
          },
        },
      });

      const data = parseJsonResponse<{
        score: number;
        passed: boolean;
        summaryPt: string;
        correctedText: string;
        naturalAlternativeEn: string;
        naturalAlternativePt: string;
        strengthsPt: string[];
        corrections: { original: string; suggestion: string; reasonPt: string }[];
      }>(interaction.output_text);

      const safeScore = Math.max(0, Math.min(100, Math.round(Number(data.score) || 0)));
      res.json({
        score: safeScore,
        passed: typeof data.passed === 'boolean' ? data.passed : safeScore >= 65,
        summaryPt: cleanText(data.summaryPt, 350),
        correctedText: cleanText(data.correctedText, 1200) || userText,
        naturalAlternativeEn: cleanText(data.naturalAlternativeEn, 1200),
        naturalAlternativePt: cleanText(data.naturalAlternativePt, 1200),
        strengthsPt: Array.isArray(data.strengthsPt)
          ? data.strengthsPt.slice(0, 4).map((s) => cleanText(s, 200)).filter(Boolean)
          : [],
        corrections: Array.isArray(data.corrections)
          ? data.corrections
              .slice(0, 6)
              .map((c) => ({
                original: cleanText(c.original, 160),
                suggestion: cleanText(c.suggestion, 160),
                reasonPt: cleanText(c.reasonPt, 260),
              }))
              .filter((c) => c.original && c.suggestion)
          : [],
      });
    } catch (err) {
      sendAiError(res, err, 'evaluate-writing');
    }
  });

  // 4. Guided voice conversation tutor turn (American English)
  app.post('/api/ai/conversation', async (req: Request, res: Response) => {
    if (!ensureAiReady(ai, req, res)) return;
    const level = cleanLevel(req.body?.level);
    const scenario = cleanText(req.body?.scenario, 100) || 'Ordering coffee at an American cafe';
    const userMessage = cleanText(req.body?.userMessage, 400);

    if (!userMessage) {
      res.status(400).json({ error: 'Fale ou digite sua resposta em inglês.' });
      return;
    }

    const rawHistory = Array.isArray(req.body?.history) ? req.body.history.slice(-10) : [];
    const transcript = rawHistory
      .map((t: { role?: string; textEn?: string }) => {
        const who = t?.role === 'user' ? 'Learner' : 'Tutor';
        const txt = cleanText(t?.textEn, 300);
        return txt ? `${who}: ${txt}` : '';
      })
      .filter(Boolean)
      .join('\n');

    const prompt = `Scenario: "${scenario}" (American English, CEFR level ${level}).
Recent conversation:
${transcript || '(Start of conversation)'}
Learner just said: "${userMessage}"

Respond in character to keep the conversation moving naturally (1-2 short spoken sentences in American English).
Also give:
- translationPt: Portuguese translation of your replyEn
- correctionEn: If the learner made a clear grammar/wording error, write the natural corrected version of their message; otherwise empty string ""
- tipPt: One short helpful coaching tip in Brazilian Portuguese (about phrasing, politeness, or pronunciation); empty string if nothing notable
- suggestedRepliesEn: 2 short natural reply ideas in English (at level ${level}) so the learner can keep speaking easily.`;

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: prompt,
        system_instruction:
          'You are a friendly American English conversation partner practicing real-life dialogue with a Brazilian learner. Keep your English replies short, natural, spoken, and adapted to their CEFR level. Respond ONLY with valid JSON.',
        generation_config: { thinking_level: 'low' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              replyEn: { type: 'string' },
              translationPt: { type: 'string' },
              correctionEn: { type: 'string' },
              tipPt: { type: 'string' },
              suggestedRepliesEn: {
                type: 'array',
                items: { type: 'string' },
              },
            },
            required: ['replyEn', 'translationPt', 'correctionEn', 'tipPt', 'suggestedRepliesEn'],
          },
        },
      });

      const data = parseJsonResponse<{
        replyEn: string;
        translationPt: string;
        correctionEn: string;
        tipPt: string;
        suggestedRepliesEn: string[];
      }>(interaction.output_text);

      const replyEn = cleanText(data.replyEn, 400);
      if (!replyEn) {
        res.status(502).json({ error: 'Não recebi uma resposta da conversa. Tente novamente.' });
        return;
      }

      res.json({
        replyEn,
        translationPt: cleanText(data.translationPt, 450),
        correctionEn: cleanText(data.correctionEn, 300) || undefined,
        tipPt: cleanText(data.tipPt, 280) || undefined,
        suggestedRepliesEn: Array.isArray(data.suggestedRepliesEn)
          ? data.suggestedRepliesEn.slice(0, 3).map((s) => cleanText(s, 140)).filter(Boolean)
          : [],
      });
    } catch (err) {
      sendAiError(res, err, 'conversation');
    }
  });

  // 5. Generate custom themed vocabulary module (Work, Travel, Interview, etc.)
  app.post('/api/ai/generate-module', async (req: Request, res: Response) => {
    if (!ensureAiReady(ai, req, res)) return;
    const level = cleanLevel(req.body?.level);
    const theme = cleanText(req.body?.theme, 80);
    const rawCount = Number(req.body?.wordCount);
    const wordCount = Number.isFinite(rawCount) ? Math.max(5, Math.min(10, Math.round(rawCount))) : 8;

    if (theme.length < 2) {
      res.status(400).json({ error: 'Informe um tema com pelo menos 2 letras (ex.: trabalho, viagem, entrevistas).' });
      return;
    }

    const prompt = `Create a custom American English (en-US) vocabulary & typing module for a Brazilian Portuguese speaker on the theme "${theme}", targeted at CEFR level ${level}.
Include EXACTLY ${wordCount} high-utility words or short phrases (1-3 words each, practical for typing drills).
Each item needs:
- english (strictly American English)
- portuguese (natural Brazilian Portuguese meaning)
- ipa (General American IPA pronunciation)
- partOfSpeech (in Portuguese, e.g., substantivo, verbo, adjetivo, expressão)
- exampleEn (natural 6-12 word American English sentence using the word)
- examplePt (natural Brazilian Portuguese translation)
- tip (short practical tip in Brazilian Portuguese, max 1 sentence)`;

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: prompt,
        system_instruction:
          'You are a senior American English curriculum designer for Brazilian learners. Strictly use American English (en-US). Respond ONLY with valid JSON.',
        generation_config: { thinking_level: 'low' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              titlePt: { type: 'string' },
              titleEn: { type: 'string' },
              description: { type: 'string' },
              category: { type: 'string' },
              words: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    english: { type: 'string' },
                    portuguese: { type: 'string' },
                    ipa: { type: 'string' },
                    partOfSpeech: { type: 'string' },
                    exampleEn: { type: 'string' },
                    examplePt: { type: 'string' },
                    tip: { type: 'string' },
                  },
                  required: [
                    'english',
                    'portuguese',
                    'ipa',
                    'partOfSpeech',
                    'exampleEn',
                    'examplePt',
                    'tip',
                  ],
                },
              },
            },
            required: ['titlePt', 'titleEn', 'description', 'category', 'words'],
          },
        },
      });

      const data = parseJsonResponse<{
        titlePt: string;
        titleEn: string;
        description: string;
        category: string;
        words: {
          english: string;
          portuguese: string;
          ipa: string;
          partOfSpeech: string;
          exampleEn: string;
          examplePt: string;
          tip: string;
        }[];
      }>(interaction.output_text);

      const stamp = Date.now();
      const topicId = `custom-${stamp}-${Math.random().toString(36).slice(2, 6)}`;
      const words = Array.isArray(data.words)
        ? data.words
            .slice(0, wordCount)
            .map((w, idx) => ({
              id: `${topicId}-w${idx + 1}`,
              topicId,
              level,
              english: cleanText(w.english, 60),
              portuguese: cleanText(w.portuguese, 90),
              ipa: cleanText(w.ipa, 80),
              partOfSpeech: cleanText(w.partOfSpeech, 32) || 'expressão',
              exampleEn: cleanText(w.exampleEn, 200),
              examplePt: cleanText(w.examplePt, 220),
              tip: cleanText(w.tip, 200),
            }))
            .filter((w) => w.english && w.portuguese && w.exampleEn)
        : [];

      if (words.length < 3) {
        res.status(502).json({ error: 'O módulo gerado veio incompleto. Tente outro tema.' });
        return;
      }

      const category =
        data.category === 'grammar' || data.category === 'conversation'
          ? data.category
          : 'vocabulary';

      res.json({
        topic: {
          id: topicId,
          titlePt: cleanText(data.titlePt, 70) || theme,
          titleEn: cleanText(data.titleEn, 70) || theme,
          description:
            cleanText(data.description, 180) ||
            `Módulo sob medida focado em ${theme} (${level}).`,
          levels: [level],
          category,
          estimatedMinutes: Math.max(5, Math.round(words.length * 1.2)),
        },
        words,
        createdAt: stamp,
      });
    } catch (err) {
      sendAiError(res, err, 'generate-module');
    }
  });
}
