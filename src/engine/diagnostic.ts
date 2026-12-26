import {
  CEFR_ORDER,
  cefrToIndex,
  indexToCefr,
  type CEFRLevel,
  type DiagnosticQuestion,
  type DiagnosticResult,
  type DiagnosticSkill,
} from './types';

export const DIAGNOSTIC_POOL: DiagnosticQuestion[] = [
  // A1
  {
    id: 'd-a1-v',
    level: 'A1',
    skill: 'vocabulary',
    type: 'multiple',
    instructionPt: 'Escolha a palavra em inglês que completa a frase corretamente.',
    prompt: 'Every morning I drink a cup of hot ___.',
    translationPt: 'Toda manhã eu bebo uma xícara de ___ quente.',
    options: ['chair', 'coffee', 'window', 'shoes'],
    correctIndex: 1,
    explanationPt: '"Coffee" (café) é a única bebida entre as opções.',
  },
  {
    id: 'd-a1-g',
    level: 'A1',
    skill: 'grammar',
    type: 'multiple',
    instructionPt: 'Selecione a forma correta do verbo no presente simples.',
    prompt: 'She ___ to work by bus every day.',
    translationPt: 'Ela ___ para o trabalho de ônibus todos os dias.',
    options: ['go', 'going', 'goes', 'gone'],
    correctIndex: 2,
    explanationPt: 'Na terceira pessoa do singular (he/she/it) no presente simples, "go" recebe "-es": "goes".',
  },
  {
    id: 'd-a1-r',
    level: 'A1',
    skill: 'reading',
    type: 'multiple',
    instructionPt: 'Leia o pequeno texto e responda à pergunta abaixo.',
    passage: 'Tom has a brown dog named Max. They walk in the park every afternoon after lunch.',
    passagePt: 'Tom tem um cachorro marrom chamado Max. Eles caminham no parque todas as tardes depois do almoço.',
    prompt: 'When does Tom walk with Max?',
    translationPt: 'Quando Tom caminha com Max?',
    options: ['Before breakfast', 'In the afternoon', 'At midnight', 'Only on Sundays'],
    correctIndex: 1,
    explanationPt: 'O texto diz explicitamente "every afternoon after lunch".',
  },
  {
    id: 'd-a1-l',
    level: 'A1',
    skill: 'listening',
    type: 'multiple',
    instructionPt: 'Ouça o áudio em inglês (quantas vezes precisar) e escolha a resposta correta.',
    audioText: 'My brother is twenty years old and lives in Rio.',
    prompt: 'How old is the speaker’s brother?',
    translationPt: 'Quantos anos tem o irmão da pessoa que fala?',
    options: ['Twelve', 'Twenty', 'Thirty', 'Ten'],
    correctIndex: 1,
    explanationPt: 'O áudio informa "twenty years old" (vinte anos).',
  },
  {
    id: 'd-a1-fill',
    level: 'A1',
    skill: 'grammar',
    type: 'fill',
    instructionPt: 'Digite a palavra que falta para completar a pergunta em inglês.',
    prompt: '___ is your name?',
    translationPt: 'Qual é o seu nome?',
    acceptedAnswers: ['what'],
    placeholderEn: 'Ex.: What',
    explanationPt: 'Para perguntar "qual" ou "o que" em inglês, usamos "What".',
  },

  // A2
  {
    id: 'd-a2-v',
    level: 'A2',
    skill: 'vocabulary',
    type: 'multiple',
    instructionPt: 'Escolha a palavra que corresponde à definição em inglês.',
    prompt: 'Which word means "the place where you borrow books for free"?',
    translationPt: 'Qual palavra significa "o lugar onde você pega livros emprestados gratuitamente"?',
    options: ['bakery', 'airport', 'library', 'kitchen'],
    correctIndex: 2,
    explanationPt: '"Library" é biblioteca em inglês (diferente de "bookstore", livraria).',
  },
  {
    id: 'd-a2-g',
    level: 'A2',
    skill: 'grammar',
    type: 'multiple',
    instructionPt: 'Complete a frase com o verbo corretamente conjugado no passado.',
    prompt: 'Yesterday I ___ my cousin at the station.',
    translationPt: 'Ontem eu ___ meu primo na estação.',
    options: ['meet', 'met', 'meeting', 'meets'],
    correctIndex: 1,
    explanationPt: '"Yesterday" exige passado simples; o passado irregular de "meet" é "met".',
  },
  {
    id: 'd-a2-r',
    level: 'A2',
    skill: 'reading',
    type: 'multiple',
    instructionPt: 'Leia a nota de viagem e identifique o motivo descrito.',
    passage: 'Our flight was delayed for one hour because of heavy rain. Fortunately, we still arrived before dinner.',
    passagePt: 'Nosso voo atrasou uma hora por causa da chuva forte. Felizmente, ainda chegamos antes do jantar.',
    prompt: 'Why did the flight leave late?',
    translationPt: 'Por que o voo saiu atrasado?',
    options: ['No seats left', 'Heavy rain', 'Lost passport', 'Traffic jam'],
    correctIndex: 1,
    explanationPt: 'A causa do atraso está em "because of heavy rain".',
  },
  {
    id: 'd-a2-l',
    level: 'A2',
    skill: 'listening',
    type: 'multiple',
    instructionPt: 'Ouça o pedido em inglês e marque o que a pessoa solicitou.',
    audioText: 'Could you please open the window? It is quite warm in this room.',
    prompt: 'What is the speaker asking for?',
    translationPt: 'O que a pessoa que fala está pedindo?',
    options: ['To close the door', 'To turn on the TV', 'To open the window', 'To bring cold water'],
    correctIndex: 2,
    explanationPt: 'O pedido direto no áudio é "open the window".',
  },
  {
    id: 'd-a2-fill',
    level: 'A2',
    skill: 'vocabulary',
    type: 'fill',
    instructionPt: 'Complete a frase digitando o oposto de "forget" (esquecer) em inglês.',
    prompt: 'Please ___ to review your notes tonight.',
    translationPt: 'Por favor, ___ de revisar suas anotações hoje à noite.',
    acceptedAnswers: ['remember'],
    placeholderEn: 'Digite o verbo em inglês',
    explanationPt: '"Remember" significa lembrar, o oposto direto de "forget".',
  },

  // B1
  {
    id: 'd-b1-v',
    level: 'B1',
    skill: 'vocabulary',
    type: 'multiple',
    instructionPt: 'Escolha o significado mais próximo da expressão destacada.',
    prompt: 'Closest meaning to "figure out" in: "We need to figure out this problem."',
    translationPt: 'Significado mais próximo de "figure out" em: "Precisamos descobrir/resolver este problema."',
    options: ['ignore', 'solve / understand', 'hide', 'postpone'],
    correctIndex: 1,
    explanationPt: '"Figure out" significa descobrir, desvendar ou entender como resolver algo.',
  },
  {
    id: 'd-b1-g',
    level: 'B1',
    skill: 'grammar',
    type: 'multiple',
    instructionPt: 'Selecione a preposição correta para indicar o ponto inicial no tempo.',
    prompt: 'I have lived in this city ___ 2019.',
    translationPt: 'Eu moro nesta cidade ___ 2019.',
    options: ['for', 'since', 'during', 'from'],
    correctIndex: 1,
    explanationPt: 'Com ponto exato de início (2019) no present perfect, usamos "since".',
  },
  {
    id: 'd-b1-r',
    level: 'B1',
    skill: 'reading',
    type: 'multiple',
    instructionPt: 'Leia o trecho sobre rotina de trabalho e escolha a alternativa fiel ao texto.',
    passage: 'Although Sofia enjoyed remote work, she missed spontaneous conversations with her colleagues. That is why she visits the office twice a week.',
    passagePt: 'Embora Sofia gostasse do trabalho remoto, ela sentia falta das conversas espontâneas com os colegas. Por isso ela vai ao escritório duas vezes por semana.',
    prompt: 'Why does Sofia go to the office twice a week?',
    translationPt: 'Por que Sofia vai ao escritório duas vezes por semana?',
    options: [
      'Her internet never works',
      'She prefers long commutes',
      'She misses chatting naturally with coworkers',
      'Her manager forbids remote work',
    ],
    correctIndex: 2,
    explanationPt: 'Ela sente falta de conversas espontâneas ("spontaneous conversations") com colegas.',
  },
  {
    id: 'd-b1-l',
    level: 'B1',
    skill: 'listening',
    type: 'multiple',
    instructionPt: 'Ouça o recado e identifique exatamente qual é o prazo informado.',
    audioText: 'Please keep in mind that the final assignment is due next Friday at five.',
    prompt: 'What is the deadline?',
    translationPt: 'Qual é o prazo final?',
    options: ['This Monday at noon', 'Next Friday at five', 'Tomorrow morning', 'Next Sunday night'],
    correctIndex: 1,
    explanationPt: 'A expressão "is due next Friday at five" define o prazo final.',
  },
  {
    id: 'd-b1-fill',
    level: 'B1',
    skill: 'grammar',
    type: 'fill',
    instructionPt: 'Digite o conector em inglês que expressa causa ("porque").',
    prompt: 'She speaks confidently ___ she practices every day.',
    translationPt: 'Ela fala com confiança ___ pratica todos os dias.',
    acceptedAnswers: ['because', 'since'],
    placeholderEn: 'Digite o conector',
    explanationPt: '"Because" introduz diretamente o motivo ou causa da ação.',
  },

  // B2
  {
    id: 'd-b2-v',
    level: 'B2',
    skill: 'vocabulary',
    type: 'multiple',
    instructionPt: 'Escolha o adjetivo que melhor completa o contexto profissional.',
    prompt: 'Even under pressure, Maya remained remarkably ___ and solved the bug.',
    translationPt: 'Mesmo sob pressão, Maya permaneceu notavelmente ___ e resolveu o erro.',
    options: ['fragile', 'resilient', 'stubborn', 'delayed'],
    correctIndex: 1,
    explanationPt: '"Resilient" descreve alguém que se mantém firme e se recupera bem sob pressão.',
  },
  {
    id: 'd-b2-g',
    level: 'B2',
    skill: 'grammar',
    type: 'multiple',
    instructionPt: 'Selecione a estrutura correta para o Third Conditional (hipótese no passado).',
    prompt: 'If I ___ more time yesterday, I would have reviewed the essay.',
    translationPt: 'Se eu ___ mais tempo ontem, teria revisado a redação.',
    options: ['have', 'had', 'had had', 'would have'],
    correctIndex: 2,
    explanationPt: 'No Third Conditional (hipótese no passado), usa-se "if + past perfect" ("had had").',
  },
  {
    id: 'd-b2-r',
    level: 'B2',
    skill: 'reading',
    type: 'multiple',
    instructionPt: 'Interprete a ideia central do parágrafo abaixo.',
    passage: 'Familiarity often disguises itself as mastery. Simply recognizing a word on a page feels comforting, yet real fluency demands pulling that word straight from memory when you need to speak.',
    passagePt: 'A familiaridade muitas vezes se disfarça de domínio. Apenas reconhecer uma palavra na página parece reconfortante, mas a fluência real exige puxá-la direto da memória quando você precisa falar.',
    prompt: 'What is the main point of the passage?',
    translationPt: 'Qual é o ponto principal do trecho?',
    options: [
      'Reading is unnecessary for language learning',
      'True fluency requires active recall, not just recognition',
      'Speaking is always easier than reading',
      'Comfort guarantees quick progress',
    ],
    correctIndex: 1,
    explanationPt: 'O autor contrapõe reconhecimento passivo com recuperação ativa da memória.',
  },
  {
    id: 'd-b2-l',
    level: 'B2',
    skill: 'listening',
    type: 'multiple',
    instructionPt: 'Ouça o trecho de conversa e marque o sentido da expressão idiomática usada.',
    audioText: 'We had a quick catch-up earlier so the whole team is finally on the same page.',
    prompt: 'What does "on the same page" mean here?',
    translationPt: 'O que significa a expressão "on the same page" nesse contexto?',
    options: ['Reading the same book', 'Aligned and in agreement', 'Working different hours', 'Running out of time'],
    correctIndex: 1,
    explanationPt: '"On the same page" significa que todos estão alinhados e de acordo.',
  },
  {
    id: 'd-b2-fill',
    level: 'B2',
    skill: 'vocabulary',
    type: 'fill',
    instructionPt: 'Complete a frase digitando a palavra que significa "embora / apesar de" antes de sujeito + verbo.',
    prompt: '___ it rained all morning, we enjoyed our walk in the park.',
    translationPt: '___ tenha chovido a manhã toda, aproveitamos nossa caminhada no parque.',
    acceptedAnswers: ['although', 'though'],
    placeholderEn: 'Digite a conjunção em inglês',
    explanationPt: '"Although" (ou "though") introduz uma oração de contraste seguida de sujeito + verbo.',
  },

  // C1 / C2
  {
    id: 'd-c1-g',
    level: 'C1',
    skill: 'grammar',
    type: 'multiple',
    instructionPt: 'Escolha a inversão verbal mais natural após advérbio negativo inicial.',
    prompt: 'Rarely ___ such thoughtful feedback from a reviewer.',
    translationPt: 'Raramente ___ um retorno tão atencioso de um avaliador.',
    options: ['I receive', 'do I receive', 'I am receiving', 'received I'],
    correctIndex: 1,
    explanationPt: 'Quando "rarely" inicia a frase para ênfase, ocorre inversão auxiliar: "Rarely do I receive".',
  },
  {
    id: 'd-c1-v',
    level: 'C1',
    skill: 'vocabulary',
    type: 'multiple',
    instructionPt: 'Selecione a expressão que melhor traduz o sentido de "nuanced".',
    prompt: 'The essay offers a nuanced view of urban planning.',
    translationPt: 'O ensaio oferece uma visão cheia de nuances sobre planejamento urbano.',
    options: ['overly simple', 'subtle and multi-layered', 'loud and aggressive', 'completely outdated'],
    correctIndex: 1,
    explanationPt: '"Nuanced" indica uma visão sutil, equilibrada e cheia de camadas.',
  },
  {
    id: 'd-c2-v',
    level: 'C2',
    skill: 'grammar',
    type: 'multiple',
    instructionPt: 'Escolha o conector formal adequado antes de substantivo.',
    prompt: '___ the sudden storm, the conference opened promptly at nine.',
    translationPt: '___ a tempestade repentina, a conferência abriu pontualmente às nove.',
    options: ['Because', 'Notwithstanding', 'Meanwhile', 'Unless'],
    correctIndex: 1,
    explanationPt: '"Notwithstanding" significa "apesar de / não obstante" e combina diretamente com um substantivo.',
  },
];

export const DIAGNOSTIC_SPEAKING_ITEM: DiagnosticQuestion = {
  id: 'd-speak',
  level: 'B1',
  skill: 'speaking',
  type: 'speaking',
  instructionPt: 'Leia a frase em inglês em voz alta usando o microfone (etapa opcional).',
  prompt: 'Read the sentence below aloud so we can check your pronunciation.',
  translationPt: 'Estou aprendendo inglês passo a passo todos os dias.',
  targetSpeech: 'I am learning English step by step every day.',
  explanationPt: 'Avaliação opcional feita localmente pelo reconhecimento de voz do navegador.',
};

export interface AdaptiveDiagnosticState {
  currentLevelIndex: number; // 0 = A1 .. 5 = C2
  askedIds: string[];
  answers: { questionId: string; level: CEFRLevel; skill: DiagnosticSkill; correct: boolean }[];
  maxQuestions: number;
  speakingCompleted: boolean;
  speakingSkipped: boolean;
}

export function createAdaptiveDiagnosticState(): AdaptiveDiagnosticState {
  return {
    currentLevelIndex: 1, // start gently at A2
    askedIds: [],
    answers: [],
    maxQuestions: 8,
    speakingCompleted: false,
    speakingSkipped: false,
  };
}

export function isFillAnswerCorrect(question: DiagnosticQuestion, rawInput: string): boolean {
  const normalized = rawInput.trim().toLowerCase().replace(/[.?!,;:]+$/g, '');
  if (!normalized || !question.acceptedAnswers?.length) return false;
  return question.acceptedAnswers.some((ans) => ans.trim().toLowerCase() === normalized);
}

/**
 * Picks the next unseen question matching the learner's current adaptive level,
 * prioritizing varied skills and mixing multiple-choice with typed fill-in-the-blank exercises.
 */
export function selectNextDiagnosticQuestion(
  state: AdaptiveDiagnosticState
): DiagnosticQuestion | null {
  if (state.answers.length >= state.maxQuestions) {
    return null;
  }

  const skillCounts: Record<DiagnosticSkill, number> = {
    vocabulary: 0,
    grammar: 0,
    reading: 0,
    listening: 0,
    speaking: 0,
  };
  let fillAsked = 0;
  for (const ans of state.answers) {
    skillCounts[ans.skill] += 1;
    const found = DIAGNOSTIC_POOL.find((q) => q.id === ans.questionId);
    if (found?.type === 'fill') fillAsked += 1;
  }

  const remaining = DIAGNOSTIC_POOL.filter((q) => !state.askedIds.includes(q.id));
  if (remaining.length === 0) return null;

  const lastQuestionId = state.answers[state.answers.length - 1]?.questionId;
  const lastSkill = state.answers[state.answers.length - 1]?.skill;
  const wantFillBoost = fillAsked < 2 && state.answers.length >= 2 && lastQuestionId?.includes('fill') === false;

  remaining.sort((a, b) => {
    const aLevelDist = Math.abs(cefrToIndex(a.level) - state.currentLevelIndex);
    const bLevelDist = Math.abs(cefrToIndex(b.level) - state.currentLevelIndex);
    const aSameSkillPenalty = a.skill === lastSkill ? 2.5 : 0;
    const bSameSkillPenalty = b.skill === lastSkill ? 2.5 : 0;
    const aFillBonus = wantFillBoost && a.type === 'fill' ? -1.8 : 0;
    const bFillBonus = wantFillBoost && b.type === 'fill' ? -1.8 : 0;

    const aScore = aLevelDist * 2 + skillCounts[a.skill] * 1.4 + aSameSkillPenalty + aFillBonus;
    const bScore = bLevelDist * 2 + skillCounts[b.skill] * 1.4 + bSameSkillPenalty + bFillBonus;
    return aScore - bScore;
  });

  return remaining[0];
}

export function recordDiagnosticAnswer(
  state: AdaptiveDiagnosticState,
  question: DiagnosticQuestion,
  correct: boolean
): AdaptiveDiagnosticState {
  // Adaptive adjustment: move up when answering right, down when missing
  const delta = correct ? 0.85 : -0.75;
  const nextLevel = Math.max(0, Math.min(CEFR_ORDER.length - 1, state.currentLevelIndex + delta));

  return {
    ...state,
    currentLevelIndex: nextLevel,
    askedIds: [...state.askedIds, question.id],
    answers: [
      ...state.answers,
      { questionId: question.id, level: question.level, skill: question.skill, correct },
    ],
  };
}

export function computeDiagnosticResult(
  state: AdaptiveDiagnosticState,
  speakingResult: { tested: boolean; correct: boolean },
  now: number = Date.now()
): DiagnosticResult {
  const breakdown: Record<DiagnosticSkill, { asked: number; correct: number }> = {
    vocabulary: { asked: 0, correct: 0 },
    grammar: { asked: 0, correct: 0 },
    reading: { asked: 0, correct: 0 },
    listening: { asked: 0, correct: 0 },
    speaking: { asked: 0, correct: 0 },
  };

  let weightedSum = 0;
  let totalWeight = 0;

  for (const ans of state.answers) {
    breakdown[ans.skill].asked += 1;
    if (ans.correct) breakdown[ans.skill].correct += 1;

    const lvlWeight = cefrToIndex(ans.level) + 1; // A1=1 .. C2=6
    totalWeight += lvlWeight;
    if (ans.correct) {
      weightedSum += lvlWeight;
    }
  }

  if (speakingResult.tested) {
    breakdown.speaking.asked = 1;
    breakdown.speaking.correct = speakingResult.correct ? 1 : 0;
  }

  const totalAsked = state.answers.length + (speakingResult.tested ? 1 : 0);
  const totalCorrect =
    state.answers.filter((a) => a.correct).length + (speakingResult.tested && speakingResult.correct ? 1 : 0);
  const scorePercent = totalAsked > 0 ? Math.round((totalCorrect / totalAsked) * 100) : 0;

  const correctRatio = totalWeight > 0 ? weightedSum / totalWeight : 0;
  let blendedIndex = state.currentLevelIndex * 0.65 + correctRatio * 5 * 0.35;
  if (speakingResult.tested && speakingResult.correct) {
    blendedIndex = Math.min(5, blendedIndex + 0.15);
  }

  if (scorePercent < 25) {
    blendedIndex = 0;
  }

  const level = indexToCefr(blendedIndex);

  return {
    completedAt: now,
    level,
    scorePercent,
    breakdown,
    speakingSkipped: !speakingResult.tested,
  };
}
