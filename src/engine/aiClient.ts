import type {
  CEFRLevel,
  ConversationTurn,
  CustomModule,
  ListeningExercise,
  ReadingPassage,
  WritingAiFeedback,
} from './types';

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }
  if (!response.ok) {
    const errMsg =
      data && typeof data === 'object' && 'error' in data && typeof (data as { error: unknown }).error === 'string'
        ? (data as { error: string }).error
        : `Falha na solicitação (${response.status}). Tente novamente em instantes.`;
    throw new Error(errMsg);
  }
  return data as T;
}

export async function transcribeAudioWithAi(params: {
  audioBase64: string;
  mimeType: string;
}): Promise<string> {
  const res = await fetch('/api/ai/transcribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = (await res.json().catch(() => ({}))) as { transcript?: string; error?: string };
  if (!res.ok) {
    throw new Error(data.error || 'Falha ao transcrever sua fala agora.');
  }
  return (data.transcript ?? '').trim();
}

export async function generateListeningExercise(
  level: CEFRLevel,
  exerciseType: 'comprehension' | 'dictation',
  theme?: string
): Promise<ListeningExercise> {
  return postJson<ListeningExercise>('/api/ai/generate-listening', {
    level,
    type: exerciseType,
    theme: theme?.trim() || undefined,
  });
}

export async function generateReadingExercise(
  level: CEFRLevel,
  theme?: string
): Promise<ReadingPassage> {
  return postJson<ReadingPassage>('/api/ai/generate-reading', {
    level,
    theme: theme?.trim() || undefined,
  });
}

export async function evaluateWritingWithAi(params: {
  level: CEFRLevel;
  promptEn: string;
  grammarHintPt?: string;
  userText: string;
}): Promise<WritingAiFeedback> {
  return postJson<WritingAiFeedback>('/api/ai/evaluate-writing', params);
}

export interface ConversationApiResponse {
  replyEn: string;
  translationPt: string;
  tipPt?: string;
  correctionEn?: string;
  suggestedRepliesEn: string[];
}

export async function sendConversationTurn(params: {
  level: CEFRLevel;
  scenario: string;
  history: ConversationTurn[];
  userMessage: string;
}): Promise<ConversationApiResponse> {
  return postJson<ConversationApiResponse>('/api/ai/conversation', params);
}

export async function generateCustomModule(params: {
  level: CEFRLevel;
  theme: string;
  wordCount?: number;
}): Promise<CustomModule> {
  return postJson<CustomModule>('/api/ai/generate-module', params);
}
