import type { WritingPrompt } from './types';

export interface WritingEvaluationResult {
  score: number; // 0-100
  passed: boolean;
  wordCount: number;
  matchedKeywords: string[];
  missingKeywords: string[];
  feedbackPt: string[];
}

export function evaluateWritingResponse(
  prompt: WritingPrompt,
  response: string
): WritingEvaluationResult {
  const cleaned = response.trim();
  const words = cleaned.length > 0 ? cleaned.split(/\s+/).filter(Boolean) : [];
  const wordCount = words.length;
  const lower = cleaned.toLowerCase();

  const matchedKeywords: string[] = [];
  const missingKeywords: string[] = [];

  for (const kw of prompt.expectedKeywords) {
    const kwLower = kw.toLowerCase();
    const regex = new RegExp(`\\b${escapeRegex(kwLower)}`, 'i');
    if (regex.test(lower) || lower.includes(kwLower)) {
      matchedKeywords.push(kw);
    } else {
      missingKeywords.push(kw);
    }
  }

  const feedbackPt: string[] = [];

  if (wordCount === 0) {
    return {
      score: 0,
      passed: false,
      wordCount: 0,
      matchedKeywords: [],
      missingKeywords: prompt.expectedKeywords,
      feedbackPt: ['Escreva sua resposta em inglês antes de verificar.'],
    };
  }

  // Length component (max 35 pts)
  const lengthRatio = Math.min(1, wordCount / Math.max(1, prompt.minWords));
  const lengthScore = Math.round(lengthRatio * 35);
  if (wordCount < prompt.minWords) {
    feedbackPt.push(
      `Tente desenvolver um pouco mais: você escreveu ${wordCount} palavra${wordCount === 1 ? '' : 's'} (meta mínima: ${prompt.minWords}).`
    );
  } else {
    feedbackPt.push(`Bom tamanho de resposta (${wordCount} palavras).`);
  }

  // Keyword / vocabulary relevance (max 40 pts)
  const kwRatio =
    prompt.expectedKeywords.length > 0
      ? matchedKeywords.length / prompt.expectedKeywords.length
      : 1;
  const kwScore = Math.round(Math.min(1, kwRatio / 0.65) * 40);
  if (matchedKeywords.length > 0) {
    feedbackPt.push(`Vocabulário útil encontrado: ${matchedKeywords.join(', ')}.`);
  }
  if (missingKeywords.length > 0 && kwRatio < 0.65) {
    feedbackPt.push(
      `Você pode enriquecer a frase usando termos como: ${missingKeywords.slice(0, 3).join(', ')}.`
    );
  }

  // Mechanics: starts with uppercase, ends with punctuation, contains basic English verb/pronoun (max 25 pts)
  let mechanicsScore = 0;
  if (/^[A-Z]/.test(cleaned)) {
    mechanicsScore += 8;
  } else {
    feedbackPt.push('Comece a frase com letra maiúscula.');
  }

  if (/[.!?]$/.test(cleaned)) {
    mechanicsScore += 8;
  } else {
    feedbackPt.push('Finalize sua frase com pontuação (., ! ou ?).');
  }

  // Portuguese character warning (helps beginners avoid mixing languages)
  if (/[ãõçáéíóúâêô]/i.test(cleaned)) {
    feedbackPt.push('Parece haver caracteres do português — tente escrever tudo em inglês.');
  } else {
    mechanicsScore += 9;
  }

  const score = Math.min(100, lengthScore + kwScore + mechanicsScore);
  const passed = score >= 65 && wordCount >= Math.max(3, Math.floor(prompt.minWords * 0.7));

  if (passed) {
    feedbackPt.unshift('Ótima produção escrita! Compare sua resposta com o modelo abaixo para aperfeiçoar o estilo.');
  }

  return {
    score,
    passed,
    wordCount,
    matchedKeywords,
    missingKeywords,
    feedbackPt,
  };
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
