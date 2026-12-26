import type { CEFRLevel, Topic, VocabItem } from './types';

function v(
  id: string,
  topicId: string,
  level: CEFRLevel,
  english: string,
  portuguese: string,
  ipa: string,
  partOfSpeech: string,
  exampleEn: string,
  examplePt: string,
  tip: string
): VocabItem {
  return { id, topicId, level, english, portuguese, ipa, partOfSpeech, exampleEn, examplePt, tip };
}

export const EXTRA_TOPICS: Topic[] = [
  {
    id: 'body',
    titlePt: 'Corpo humano e saúde',
    titleEn: 'Body & Wellbeing',
    description: 'Partes do corpo, bem-estar, descanso e situações cotidianas de cuidado pessoal.',
    levels: ['A1', 'A2', 'B1'],
    category: 'vocabulary',
    estimatedMinutes: 8,
  },
  {
    id: 'shopping',
    titlePt: 'Compras e dinheiro',
    titleEn: 'Shopping & Money',
    description: 'Preços, pagamentos, descontos, escolhas e conversas em lojas e serviços.',
    levels: ['A1', 'A2', 'B1'],
    category: 'vocabulary',
    estimatedMinutes: 8,
  },
  {
    id: 'verbs',
    titlePt: 'Verbos essenciais e irregulares',
    titleEn: 'Core & Irregular Verbs',
    description: 'Verbos de uso diário, mudanças no passado e combinações naturais de frases.',
    levels: ['A1', 'A2', 'B1', 'B2'],
    category: 'grammar',
    estimatedMinutes: 10,
  },
  {
    id: 'sentences',
    titlePt: 'Formação de frases e perguntas',
    titleEn: 'Sentence Building & Questions',
    description: 'Ordem das palavras, perguntas frequentes, respostas naturais e conectores claros.',
    levels: ['A1', 'A2', 'B1', 'B2'],
    category: 'grammar',
    estimatedMinutes: 10,
  },
];

export const EXTRA_VOCAB_ITEMS: VocabItem[] = [
  // BODY & HEALTH
  v('bod-1', 'body', 'A1', 'hand', 'Mão', '/hænd/', 'substantivo', 'Raise your hand if you have a question.', 'Levante a mão se tiver uma pergunta.', 'O "h" inicial tem som suave de ar soprado.'),
  v('bod-2', 'body', 'A1', 'heart', 'Coração', '/hɑːrt/', 'substantivo', 'Walking keeps your heart strong.', 'Caminhar mantém seu coração forte.', 'Pronuncia-se como "haart", sem o "e" audível.'),
  v('bod-3', 'body', 'A1', 'head', 'Cabeça', '/hed/', 'substantivo', 'I had a light headache yesterday.', 'Tive uma dor de cabeça leve ontem.', 'O "ea" tem som curto de "e", igual em "bread".'),
  v('bod-4', 'body', 'A2', 'breath', 'Respiração / Fôlego', '/breθ/', 'substantivo', 'Take a deep breath before speaking.', 'Respire fundo antes de falar.', 'Sem "e" no final é substantivo ("breath"); com "e" é verbo ("breathe").'),
  v('bod-5', 'body', 'A2', 'shoulder', 'Ombro', '/ˈʃoʊl.dər/', 'substantivo', 'Carry the bag on your right shoulder.', 'Carregue a bolsa no ombro direito.', 'O "l" é bem sutil: SHOUL-dâr.'),
  v('bod-6', 'body', 'A2', 'healthy', 'Saudável', '/ˈhel.θi/', 'adjetivo', 'A healthy routine improves your memory.', 'Uma rotina saudável melhora sua memória.', 'Atenção ao "th" soprado antes do "y".'),
  v('bod-7', 'body', 'B1', 'energy', 'Energia', '/ˈen.ər.dʒi/', 'substantivo', 'Good sleep restores your energy quickly.', 'Um bom sono recupera sua energia rápido.', 'Sílaba forte no começo: É-nâr-dji.'),
  v('bod-8', 'body', 'B1', 'recover', 'Recuperar-se', '/rɪˈkʌv.ər/', 'verbo', 'Take time to recover after a long week.', 'Tire um tempo para se recuperar depois de uma semana longa.', 'Muito usada para descanso físico ou recuperação de doenças.'),

  // SHOPPING & MONEY
  v('shp-1', 'shopping', 'A1', 'price', 'Preço', '/praɪs/', 'substantivo', 'What is the price of this notebook?', 'Qual é o preço deste caderno?', 'A vogal "i" soa longa como "ai".'),
  v('shp-2', 'shopping', 'A1', 'money', 'Dinheiro', '/ˈmʌn.i/', 'substantivo', 'Save a little money every month.', 'Guarde um pouco de dinheiro todo mês.', 'É incontável: usamos "much money", nunca "moneys".'),
  v('shp-3', 'shopping', 'A2', 'discount', 'Desconto', '/ˈdɪs.kaʊnt/', 'substantivo', 'Students receive a small discount here.', 'Estudantes recebem um pequeno desconto aqui.', 'Pronuncia-se DIS-caunt.'),
  v('shp-4', 'shopping', 'A2', 'receipt', 'Recibo / Nota', '/rɪˈsiːt/', 'substantivo', 'Always keep your receipt after paying.', 'Guarde sempre seu recibo depois de pagar.', 'A letra "p" é totalmente muda: ri-SÍT.'),
  v('shp-5', 'shopping', 'A2', 'cheap', 'Barato', '/tʃiːp/', 'adjetivo', 'The bus is a cheap way to travel.', 'O ônibus é uma forma barata de viajar.', 'Cuidado para não confundir com "sheep" (ovelha).'),
  v('shp-6', 'shopping', 'A2', 'expensive', 'Caro', '/ɪkˈspen.sɪv/', 'adjetivo', 'That coat looks warm but expensive.', 'Aquele casaco parece quente, mas caro.', 'Sílaba tônica em "PEN".'),
  v('shp-7', 'shopping', 'B1', 'afford', 'Ter condições de pagar', '/əˈfɔːrd/', 'verbo', 'We cannot afford to waste time.', 'Não podemos nos dar ao luxo de desperdiçar tempo.', 'Quase sempre acompanha "can / cannot / be able to".'),
  v('shp-8', 'shopping', 'B1', 'budget', 'Orçamento', '/ˈbʌdʒ.ɪt/', 'substantivo', 'Plan your monthly budget with calm.', 'Planeje seu orçamento mensal com calma.', 'O "dg" tem som forte de "dj".'),

  // CORE & IRREGULAR VERBS
  v('vrb-1', 'verbs', 'A1', 'understand', 'Entender', '/ˌʌn.dərˈstænd/', 'verbo', 'I understand the main idea now.', 'Eu entendo a ideia principal agora.', 'Passado irregular: "understood".'),
  v('vrb-2', 'verbs', 'A1', 'speak', 'Falar', '/spiːk/', 'verbo', 'Do you speak English at work?', 'Você fala inglês no trabalho?', 'Passado: "spoke". Particípio: "spoken".'),
  v('vrb-3', 'verbs', 'A2', 'choose', 'Escolher', '/tʃuːz/', 'verbo', 'Choose a quiet place to practice.', 'Escolha um lugar calmo para praticar.', 'Passado: "chose" (com apenas um "o").'),
  v('vrb-4', 'verbs', 'A2', 'forget', 'Esquecer', '/fərˈɡet/', 'verbo', 'Do not forget to review difficult words.', 'Não esqueça de revisar palavras difíceis.', 'Passado: "forgot". Particípio: "forgotten".'),
  v('vrb-5', 'verbs', 'A2', 'improve', 'Melhorar', '/ɪmˈpruːv/', 'verbo', 'Daily typing helps improve your spelling.', 'Digitar diariamente ajuda a melhorar sua escrita.', 'Verbo regular: passado "improved".'),
  v('vrb-6', 'verbs', 'B1', 'remember', 'Lembrar', '/rɪˈmem.bər/', 'verbo', 'I still remember my first English book.', 'Ainda me lembro do meu primeiro livro de inglês.', 'Oposto direto de "forget".'),
  v('vrb-7', 'verbs', 'B1', 'achieve', 'Alcançar / Conquistar', '/əˈtʃiːv/', 'verbo', 'Consistent habits help you achieve fluency.', 'Hábitos consistentes ajudam você a alcançar fluência.', 'Atenção à ordem "ie": a-ch-i-e-v-e.'),
  v('vrb-8', 'verbs', 'B2', 'overcome', 'Superar', '/ˌoʊ.vərˈkʌm/', 'verbo', 'Small steps help overcome fear of speaking.', 'Pequenos passos ajudam a superar o medo de falar.', 'Passado irregular: "overcame".'),

  // SENTENCE BUILDING & QUESTIONS
  v('snt-1', 'sentences', 'A1', 'where', 'Onde', '/weər/', 'advérbio', 'Where do you usually study?', 'Onde você costuma estudar?', 'O "h" é silencioso: soa parecido com "uér".'),
  v('snt-2', 'sentences', 'A1', 'which', 'Qual (entre opções)', '/wɪtʃ/', 'pronome', 'Which lesson sounds best today?', 'Qual lição parece melhor hoje?', 'Usada quando existe um grupo definido de escolhas.'),
  v('snt-3', 'sentences', 'A2', 'usually', 'Geralmente / Costumo', '/ˈjuː.ʒu.ə.li/', 'advérbio', 'I usually read for ten minutes at night.', 'Costumo ler por dez minutos à noite.', 'Posição natural: antes do verbo principal.'),
  v('snt-4', 'sentences', 'A2', 'should', 'Deveria', '/ʃʊd/', 'verbo modal', 'You should repeat the audio slowly.', 'Você deveria repetir o áudio devagar.', 'O "l" é totalmente silencioso: "shud".'),
  v('snt-5', 'sentences', 'B1', 'instead', 'Em vez disso', '/ɪnˈsted/', 'advérbio', 'Do not rush; type carefully instead.', 'Não tenha pressa; em vez disso, digite com cuidado.', 'Com "of" depois: "instead of rushing".'),
  v('snt-6', 'sentences', 'B1', 'unless', 'A menos que', '/ənˈles/', 'conjunção', 'We will leave at six unless it rains.', 'Sairemos às seis, a menos que chova.', 'Equivale a "if not" em frases condicionais.'),
  v('snt-7', 'sentences', 'B2', 'whether', 'Se (entre alternativas)', '/ˈweð.ər/', 'conjunção', 'Check whether your microphone is active.', 'Verifique se o seu microfone está ativo.', 'Mesma pronúncia de "weather" (clima).'),
  v('snt-8', 'sentences', 'B2', 'despite', 'Apesar de', '/dɪˈspaɪt/', 'preposição', 'Despite the noise, she stayed calm.', 'Apesar do barulho, ela manteve a calma.', 'Nunca use "despite of" — diga apenas "despite".'),
];
