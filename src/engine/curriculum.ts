import { EXTRA_TOPICS, EXTRA_VOCAB_ITEMS } from './extraCurriculum';
import { CEFR_ORDER, type CEFRLevel, type CustomModule, type Topic, type VocabItem, type WordProgress } from './types';

export const TOPICS: Topic[] = [
  {
    id: 'food',
    titlePt: 'Alimentação e bebidas',
    titleEn: 'Food & Drinks',
    description: 'Ingredientes, refeições, restaurantes, sabores e hábitos alimentares.',
    levels: ['A1', 'A2'],
    category: 'vocabulary',
    estimatedMinutes: 8,
  },
  {
    id: 'home',
    titlePt: 'Casa e objetos',
    titleEn: 'Home & Objects',
    description: 'Cômodos, móveis, utensílios domésticos e expressões sobre onde moramos.',
    levels: ['A1', 'A2'],
    category: 'vocabulary',
    estimatedMinutes: 8,
  },
  {
    id: 'people',
    titlePt: 'Pessoas e características',
    titleEn: 'People & Appearance',
    description: 'Aparência física, traços de personalidade e descrições naturais de pessoas.',
    levels: ['A1', 'A2', 'B1'],
    category: 'vocabulary',
    estimatedMinutes: 8,
  },
  {
    id: 'nature',
    titlePt: 'Animais e natureza',
    titleEn: 'Animals & Nature',
    description: 'Paisagens, clima, plantas, animais e sustentabilidade.',
    levels: ['A1', 'A2', 'B1'],
    category: 'vocabulary',
    estimatedMinutes: 9,
  },
  {
    id: 'family',
    titlePt: 'Família e relacionamentos',
    titleEn: 'Family & Relationships',
    description: 'Membros da família, laços afetivos, casamento e convivência no dia a dia.',
    levels: ['A1', 'A2'],
    category: 'vocabulary',
    estimatedMinutes: 8,
  },
  {
    id: 'travel',
    titlePt: 'Viagens e cotidiano',
    titleEn: 'Travel & Daily Life',
    description: 'Aeroportos, hotéis, direções, transporte público e imprevistos de viagem.',
    levels: ['A2', 'B1'],
    category: 'vocabulary',
    estimatedMinutes: 9,
  },
  {
    id: 'school',
    titlePt: 'Escola e estudos',
    titleEn: 'School & Learning',
    description: 'Rotina acadêmica, disciplinas, provas, pesquisa e aprendizado contínuo.',
    levels: ['A2', 'B1'],
    category: 'vocabulary',
    estimatedMinutes: 9,
  },
  {
    id: 'work',
    titlePt: 'Trabalho e profissões',
    titleEn: 'Work & Careers',
    description: 'Profissões, reuniões, metas, entrevistas e comunicação profissional.',
    levels: ['A2', 'B1', 'B2'],
    category: 'vocabulary',
    estimatedMinutes: 10,
  },
  {
    id: 'tech',
    titlePt: 'Tecnologia e internet',
    titleEn: 'Technology & Web',
    description: 'Dispositivos, segurança digital, software, nuvem e rotina conectada.',
    levels: ['B1', 'B2'],
    category: 'vocabulary',
    estimatedMinutes: 10,
  },
  {
    id: 'feelings',
    titlePt: 'Sentimentos e comunicação',
    titleEn: 'Feelings & Communication',
    description: 'Emoções sutis, empatia, argumentação e clareza ao se expressar.',
    levels: ['B1', 'B2', 'C1'],
    category: 'vocabulary',
    estimatedMinutes: 10,
  },
  {
    id: 'conversation',
    titlePt: 'Conversação e expressões nativas',
    titleEn: 'Everyday Idioms & Fluency',
    description: 'Frases prontas, phrasal verbs, perguntas naturais e expressões de nativos.',
    levels: ['B1', 'B2', 'C1', 'C2'],
    category: 'conversation',
    estimatedMinutes: 11,
  },
  {
    id: 'grammar',
    titlePt: 'Verbos, tempos verbais e gramática',
    titleEn: 'Verbs, Tenses & Structures',
    description: 'Construção de frases, verbos irregulares, condicionais e conectivos avançados.',
    levels: ['A2', 'B1', 'B2', 'C1', 'C2'],
    category: 'grammar',
    estimatedMinutes: 12,
  },
  ...EXTRA_TOPICS,
];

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

export const VOCAB_ITEMS: VocabItem[] = [
  // 1. FAMILY
  v('fam-1', 'family', 'A1', 'family', 'Família', '/ˈfæm.əl.i/', 'substantivo', 'My family lives near the park.', 'Minha família mora perto do parque.', 'Som de "fémili", quase sem pronunciar o "i" do meio.'),
  v('fam-2', 'family', 'A1', 'mother', 'Mãe', '/ˈmʌð.ər/', 'substantivo', 'My mother makes great coffee.', 'Minha mãe faz um ótimo café.', 'O "th" em "mother" vibra suavemente com a língua entre os dentes.'),
  v('fam-3', 'family', 'A1', 'father', 'Pai', '/ˈfɑː.ðər/', 'substantivo', 'His father teaches history.', 'O pai dele ensina história.', 'Vogal longa "aa" no início, seguida de "th" sonoro.'),
  v('fam-4', 'family', 'A1', 'sister', 'Irmã', '/ˈsɪs.tər/', 'substantivo', 'She has an older sister.', 'Ela tem uma irmã mais velha.', 'Lembre-se do primeiro "i" curto, como em "sit".'),
  v('fam-5', 'family', 'A1', 'brother', 'Irmão', '/ˈbrʌð.ər/', 'substantivo', 'My brother plays guitar every evening.', 'Meu irmão toca violão toda noite.', 'O "o" tem som de "â" curto, igual em "mother".'),
  v('fam-6', 'family', 'A1', 'parents', 'Pais', '/ˈpeə.rənts/', 'substantivo', 'Her parents are visiting this weekend.', 'Os pais dela estão visitando neste fim de semana.', 'Falso cognato: "parents" significa pais (pai e mãe), não parentes ("relatives").'),
  v('fam-7', 'family', 'A1', 'daughter', 'Filha', '/ˈdɔː.tər/', 'substantivo', 'Their daughter loves painting.', 'A filha deles adora pintar.', 'O "gh" é totalmente silencioso.'),
  v('fam-8', 'family', 'A1', 'son', 'Filho', '/sʌn/', 'substantivo', 'Their son started school today.', 'O filho deles começou na escola hoje.', 'Tem exatamente a mesma pronúncia de "sun" (sol).'),
  v('fam-9', 'family', 'A2', 'relative', 'Parente', '/ˈrel.ə.tɪv/', 'substantivo', 'Every relative came to the dinner.', 'Todos os parentes vieram ao jantar.', 'Esta é a palavra correta para parentes em geral.'),
  v('fam-10', 'family', 'A2', 'cousin', 'Primo / Prima', '/ˈkʌz.ən/', 'substantivo', 'I met my cousin at the airport.', 'Encontrei meu primo no aeroporto.', 'A mesma palavra serve para primo e prima.'),
  v('fam-11', 'family', 'A2', 'relationship', 'Relacionamento', '/rɪˈleɪ.ʃən.ʃɪp/', 'substantivo', 'Trust is the key to a good relationship.', 'Confiança é a chave para um bom relacionamento.', 'A sílaba forte é "LAY": ri-LAY-shân-ship.'),
  v('fam-12', 'family', 'A2', 'neighbor', 'Vizinho', '/ˈneɪ.bər/', 'substantivo', 'Our neighbor watered our plants.', 'Nosso vizinho regou nossas plantas.', 'No inglês americano escreve-se com "-or": neighbor (NÊI-bâr).'),

  // 2. PEOPLE
  v('peo-1', 'people', 'A1', 'friend', 'Amigo', '/frend/', 'substantivo', 'You are a very loyal friend.', 'Você é um amigo muito leal.', 'O "i" não é pronunciado: soa como "frend".'),
  v('peo-2', 'people', 'A1', 'tall', 'Alto', '/tɔːl/', 'adjetivo', 'My uncle is very tall.', 'Meu tio é muito alto.', 'A vogal tem som aberto e alongado de "ó".'),
  v('peo-3', 'people', 'A1', 'kind', 'Gentil', '/kaɪnd/', 'adjetivo', 'Thank you for being so kind.', 'Obrigado por ser tão gentil.', 'Também pode significar "tipo" (what kind of music?).'),
  v('peo-4', 'people', 'A1', 'young', 'Jovem', '/jʌŋ/', 'adjetivo', 'The young teacher speaks clearly.', 'A professora jovem fala com clareza.', 'Não pronuncie o "g" duro no final; é som nasal suave.'),
  v('peo-5', 'people', 'A1', 'smile', 'Sorriso / Sorrir', '/smaɪl/', 'subst./verbo', 'Her smile brightened the room.', 'O sorriso dela iluminou a sala.', 'Em inglês não há vogal antes do "s": comece direto no "s-m".'),
  v('peo-6', 'people', 'A2', 'honest', 'Honesto', '/ˈɒn.ɪst/', 'adjetivo', 'Please give me an honest answer.', 'Por favor, me dê uma resposta honesta.', 'O "h" inicial é mudo; por isso usamos "an honest".'),
  v('peo-7', 'people', 'A2', 'patient', 'Paciente', '/ˈpeɪ.ʃənt/', 'adjetivo', 'Learning a language requires being patient.', 'Aprender um idioma exige ser paciente.', 'O "ti" soa como "sh": PÊI-shânt.'),
  v('peo-8', 'people', 'A2', 'beard', 'Barba', '/bɪərd/', 'substantivo', 'He trimmed his beard before the meeting.', 'Ele aparou a barba antes da reunião.', 'Atenção para não confundir com "bird" (pássaro) ou "bear" (urso).'),
  v('peo-9', 'people', 'B1', 'reliable', 'Confiável', '/rɪˈlaɪ.ə.bəl/', 'adjetivo', 'She is the most reliable person on the team.', 'Ela é a pessoa mais confiável da equipe.', 'Deriva do verbo "rely on" (confiar / depender de).'),
  v('peo-10', 'people', 'B1', 'thoughtful', 'Atencioso', '/ˈθɔːt.fəl/', 'adjetivo', 'That was a very thoughtful gift.', 'Esse foi um presente muito atencioso.', 'Literalmente "cheio de pensamento" (thought + ful).'),
  v('peo-11', 'people', 'B1', 'curious', 'Curioso', '/ˈkjʊə.ri.əs/', 'adjetivo', 'Children are naturally curious about nature.', 'Crianças são naturalmente curiosas sobre a natureza.', 'Atenção à grafia: termina com "-ous", não "-os".'),
  v('peo-12', 'people', 'B1', 'stubborn', 'Teimoso', '/ˈstʌb.ərn/', 'adjetivo', 'He can be stubborn during debates.', 'Ele pode ser teimoso durante debates.', 'Sílaba forte no começo: STÂ-bârn.'),

  // 3. HOME
  v('hom-1', 'home', 'A1', 'house', 'Casa', '/haʊs/', 'substantivo', 'Their house has a small garden.', 'A casa deles tem um pequeno jardim.', '"House" é a construção; "home" é o lar.'),
  v('hom-2', 'home', 'A1', 'kitchen', 'Cozinha', '/ˈkɪtʃ.ən/', 'substantivo', 'We had breakfast in the kitchen.', 'Tomamos café da manhã na cozinha.', 'Não confunda com "chicken" (frango)!'),
  v('hom-3', 'home', 'A1', 'window', 'Janela', '/ˈwɪn.doʊ/', 'substantivo', 'Open the window to let fresh air in.', 'Abra a janela para deixar o ar fresco entrar.', 'Termina com som suave de "ou".'),
  v('hom-4', 'home', 'A1', 'chair', 'Cadeira', '/tʃeər/', 'substantivo', 'Pull up a chair and sit down.', 'Puxe uma cadeira e sente-se.', 'O "ch" tem som forte de "tch".'),
  v('hom-5', 'home', 'A1', 'bedroom', 'Quarto', '/ˈbed.ruːm/', 'substantivo', 'My bedroom faces the quiet street.', 'Meu quarto fica de frente para a rua calma.', 'Palavra composta: bed (cama) + room (cômodo).'),
  v('hom-6', 'home', 'A1', 'table', 'Mesa', '/ˈteɪ.bəl/', 'substantivo', 'Put the notebook on the table.', 'Coloque o caderno sobre a mesa.', 'Sílaba forte "TEI": TÊI-bôl.'),
  v('hom-7', 'home', 'A2', 'furniture', 'Móveis / Mobília', '/ˈfɜː.nɪ.tʃər/', 'substantivo', 'We bought wooden furniture for the living room.', 'Compramos móveis de madeira para a sala.', 'É incontável em inglês: nunca diga "furnitures".'),
  v('hom-8', 'home', 'A2', 'mirror', 'Espelho', '/ˈmɪr.ər/', 'substantivo', 'There is a round mirror in the hallway.', 'Há um espelho redondo no corredor.', 'Atenção aos dois "r" seguidos no meio da palavra.'),
  v('hom-9', 'home', 'A2', 'blanket', 'Cobertor', '/ˈblæŋ.kɪt/', 'substantivo', 'Take an extra blanket because it gets cold.', 'Leve um cobertor extra porque fica frio.', 'Ótima palavra para praticar o som de "nk".'),
  v('hom-10', 'home', 'A2', 'stairs', 'Escadas', '/steərz/', 'substantivo', 'Be careful walking down the stairs.', 'Tenha cuidado ao descer as escadas.', 'Geralmente usada no plural para escadarias fixas.'),

  // 4. FOOD
  v('foo-1', 'food', 'A1', 'water', 'Água', '/ˈwɔː.tər/', 'substantivo', 'Drink plenty of water every day.', 'Beba bastante água todos os dias.', 'No inglês americano o "t" soa suave, parecido com "r" rápido.'),
  v('foo-2', 'food', 'A1', 'bread', 'Pão', '/bred/', 'substantivo', 'She bought warm bread from the bakery.', 'Ela comprou pão quentinho na padaria.', 'Apesar do "ea", a pronúncia é curta: "bred".'),
  v('foo-3', 'food', 'A1', 'apple', 'Maçã', '/ˈæp.əl/', 'substantivo', 'An apple is a healthy afternoon snack.', 'Uma maçã é um lanche saudável da tarde.', 'Lembre-se do duplo "p" na escrita.'),
  v('foo-4', 'food', 'A1', 'coffee', 'Café', '/ˈkɒf.i/', 'substantivo', 'Would you like tea or coffee?', 'Você gostaria de chá ou café?', 'Tem dois "f" e dois "e": c-o-f-f-e-e.'),
  v('foo-5', 'food', 'A1', 'breakfast', 'Café da manhã', '/ˈbrek.fəst/', 'substantivo', 'Breakfast is served until ten.', 'O café da manhã é servido até as dez.', 'Literalmente "quebrar o jejum" (break + fast).'),
  v('foo-6', 'food', 'A2', 'recipe', 'Receita', '/ˈres.ɪ.pi/', 'substantivo', 'Can you share that soup recipe?', 'Você pode compartilhar essa receita de sopa?', 'O "e" final é pronunciado: RÉ-si-pi.'),
  v('foo-7', 'food', 'A2', 'flavor', 'Sabor', '/ˈfleɪ.vər/', 'substantivo', 'This mango juice has a fresh flavor.', 'Este suco de manga tem um sabor fresco.', 'No inglês americano escreve-se com "-or": flavor (FLÊI-vâr).'),
  v('foo-8', 'food', 'A2', 'spicy', 'Apimentado', '/ˈspaɪ.si/', 'adjetivo', 'I love spicy food, especially curry.', 'Eu adoro comida apimentada, especialmente curry.', 'Deriva de "spice" (tempero / especiaria).'),
  v('foo-9', 'food', 'A2', 'vegetable', 'Vegetal / Legume', '/ˈvedʒ.tə.bəl/', 'substantivo', 'Try to add one green vegetable to lunch.', 'Tente incluir um vegetal verde no almoço.', 'Pronuncia-se com 3 sílabas: VEDJ-tâ-bôl.'),
  v('foo-10', 'food', 'A2', 'delicious', 'Delicioso', '/dɪˈlɪʃ.əs/', 'adjetivo', 'The homemade pasta tasted delicious.', 'A massa caseira estava deliciosa.', 'Sílaba tônica em "LI": di-LI-shâs.'),

  // 5. NATURE
  v('nat-1', 'nature', 'A1', 'tree', 'Árvore', '/triː/', 'substantivo', 'We sat under the shade of a big tree.', 'Sentamos à sombra de uma grande árvore.', 'Não confunda com "three" (três), que usa "th".'),
  v('nat-2', 'nature', 'A1', 'river', 'Rio', '/ˈrɪv.ər/', 'substantivo', 'The river flows slowly through the valley.', 'O rio corre devagar pelo vale.', 'Vogal curta no primeiro "i".'),
  v('nat-3', 'nature', 'A1', 'forest', 'Floresta', '/ˈfɒr.ɪst/', 'substantivo', 'They hiked across the pine forest.', 'Eles fizeram trilha pela floresta de pinheiros.', 'Apenas um "r" no meio.'),
  v('nat-4', 'nature', 'A1', 'rain', 'Chuva', '/reɪn/', 'subst./verbo', 'The rain stopped just before sunset.', 'A chuva parou logo antes do pôr do sol.', 'Tem som de "êi": rên.'),
  v('nat-5', 'nature', 'A2', 'bird', 'Pássaro', '/bɜːrd/', 'substantivo', 'A small bird sang on the branch.', 'Um pequeno pássaro cantou no galho.', 'O "ir" tem som fechado central, igual em "word".'),
  v('nat-6', 'nature', 'A2', 'mountain', 'Montanha', '/ˈmaʊn.tən/', 'substantivo', 'Snow covered the top of the mountain.', 'A neve cobriu o topo da montanha.', 'O "ai" final é quase neutro: MÁUN-tân.'),
  v('nat-7', 'nature', 'A2', 'weather', 'Clima / Tempo', '/ˈweð.ər/', 'substantivo', 'The weather is sunny and breezy today.', 'O tempo está ensolarado e ventoso hoje.', 'Mesma pronúncia de "whether" (se).'),
  v('nat-8', 'nature', 'B1', 'breeze', 'Brisa', '/briːz/', 'substantivo', 'A cool breeze moved the leaves.', 'Uma brisa fresca moveu as folhas.', 'Som longo de "i" (ee) e "z" vibrante no final.'),
  v('nat-9', 'nature', 'B1', 'wildlife', 'Vida selvagem', '/ˈwaɪld.laɪf/', 'substantivo', 'The park protects local wildlife.', 'O parque protege a vida selvagem local.', 'Palavra composta: wild (selvagem) + life (vida).'),
  v('nat-10', 'nature', 'B1', 'environment', 'Meio ambiente', '/ɪnˈvaɪ.rən.mənt/', 'substantivo', 'Small habits help protect the environment.', 'Pequenos hábitos ajudam a proteger o meio ambiente.', 'Atenção ao "nm" na grafia: en-vi-ron-ment.'),

  // 6. SCHOOL
  v('sch-1', 'school', 'A2', 'library', 'Biblioteca', '/ˈlaɪ.brər.i/', 'substantivo', 'I study at the library after class.', 'Eu estudo na biblioteca depois da aula.', 'Falso cognato: "library" é biblioteca; livraria é "bookstore".'),
  v('sch-2', 'school', 'A2', 'notebook', 'Caderno', '/ˈnoʊt.bʊk/', 'substantivo', 'Write new words in your notebook.', 'Escreva palavras novas no seu caderno.', 'Também é usado no Brasil para laptop, mas em inglês significa caderno.'),
  v('sch-3', 'school', 'A2', 'subject', 'Matéria / Disciplina', '/ˈsʌb.dʒekt/', 'substantivo', 'Biology is my favorite school subject.', 'Biologia é minha matéria favorita.', 'Sílaba forte no começo quando substantivo: SÂB-dject.'),
  v('sch-4', 'school', 'A2', 'homework', 'Lição de casa', '/ˈhoʊm.wɜːrk/', 'substantivo', 'Have you finished your homework yet?', 'Você já terminou sua lição de casa?', 'Incontável em inglês: use "some homework", sem "s".'),
  v('sch-5', 'school', 'A2', 'dictionary', 'Dicionário', '/ˈdɪk.ʃən.ər.i/', 'substantivo', 'Check the pronunciation in a dictionary.', 'Confira a pronúncia em um dicionário.', 'Atenção ao "ti" com som de "sh".'),
  v('sch-6', 'school', 'B1', 'assignment', 'Tarefa / Trabalho', '/əˈsaɪn.mənt/', 'substantivo', 'The written assignment is due on Friday.', 'O trabalho escrito deve ser entregue na sexta.', 'O "g" é mudo: a-SÁIN-mânt.'),
  v('sch-7', 'school', 'B1', 'research', 'Pesquisa', '/rɪˈsɜːrtʃ/', 'subst./verbo', 'Her research explores solar energy.', 'A pesquisa dela explora energia solar.', 'No singular mesmo quando significa várias buscas.'),
  v('sch-8', 'school', 'B1', 'knowledge', 'Conhecimento', '/ˈnɒl.ɪdʒ/', 'substantivo', 'Reading expands your knowledge steadily.', 'A leitura expande seu conhecimento constantemente.', 'O "k" inicial é totalmente silencioso.'),
  v('sch-9', 'school', 'B1', 'scholarship', 'Bolsa de estudos', '/ˈskɒl.ər.ʃɪp/', 'substantivo', 'She won a full scholarship to study abroad.', 'Ela ganhou uma bolsa integral para estudar fora.', 'O "ch" tem som de "k": SKÓ-lâr-ship.'),
  v('sch-10', 'school', 'B1', 'progress', 'Progresso', '/ˈprəʊ.ɡres/', 'subst./verbo', 'You are making steady progress every week.', 'Você está fazendo um progresso constante toda semana.', 'Como verbo, a sílaba forte vai para o final: pro-GRESS.'),

  // 7. WORK
  v('wrk-1', 'work', 'A2', 'meeting', 'Reunião', '/ˈmiː.tɪŋ/', 'substantivo', 'The team meeting starts at nine.', 'A reunião da equipe começa às nove.', 'Lembre-se do duplo "e": m-e-e-t-i-n-g.'),
  v('wrk-2', 'work', 'A2', 'schedule', 'Cronograma / Agenda', '/ˈskedʒ.uːl/', 'subst./verbo', 'My schedule is lighter on Thursday.', 'Minha agenda está mais leve na quinta.', 'Pronúncia americana: SKÉ-djuul.'),
  v('wrk-3', 'work', 'A2', 'colleague', 'Colega de trabalho', '/ˈkɒl.iːɡ/', 'substantivo', 'A colleague helped me solve the issue.', 'Um colega me ajudou a resolver o problema.', 'Atenção às letras finais "-gue", que soam apenas como "g".'),
  v('wrk-4', 'work', 'B1', 'deadline', 'Prazo final', '/ˈded.laɪn/', 'substantivo', 'We delivered the report before the deadline.', 'Entregamos o relatório antes do prazo.', 'Composta por dead + line (linha limite).'),
  v('wrk-5', 'work', 'B1', 'interview', 'Entrevista', '/ˈɪn.tər.vjuː/', 'subst./verbo', 'She prepared carefully for the job interview.', 'Ela se preparou bem para a entrevista de emprego.', 'Lembre-se do "r" depois de "inte".'),
  v('wrk-6', 'work', 'B1', 'experience', 'Experiência', '/ɪkˈspɪə.ri.əns/', 'substantivo', 'He has five years of design experience.', 'Ele tem cinco anos de experiência em design.', 'Termina em "-ence", não "-encia".'),
  v('wrk-7', 'work', 'B1', 'feedback', 'Retorno / Avaliação', '/ˈfiːd.bæk/', 'substantivo', 'Honest feedback helps the project grow.', 'Feedback honesto ajuda o projeto a crescer.', 'Também é incontável: "a piece of feedback".'),
  v('wrk-8', 'work', 'B2', 'negotiate', 'Negociar', '/nɪˈɡoʊ.ʃi.eɪt/', 'verbo', 'They need to negotiate the new terms.', 'Eles precisam negociar os novos termos.', 'Atenção ao "ti" com som de "sh".'),
  v('wrk-9', 'work', 'B2', 'achievement', 'Conquista', '/əˈtʃiːv.mənt/', 'substantivo', 'Finishing this course is a real achievement.', 'Concluir este curso é uma conquista real.', 'Deriva do verbo "achieve" (alcançar / conquistar).'),
  v('wrk-10', 'work', 'B2', 'collaborate', 'Colaborar', '/kəˈlæb.ə.reɪt/', 'verbo', 'Different teams collaborate on this platform.', 'Equipes diferentes colaboram nesta plataforma.', 'Lembre-se do duplo "l": co-ll-aborate.'),

  // 8. TECH
  v('tec-1', 'tech', 'B1', 'keyboard', 'Teclado', '/ˈkiː.bɔːrd/', 'substantivo', 'Typing on a quiet keyboard feels great.', 'Digitar em um teclado silencioso é muito bom.', 'Palavra composta: key (tecla) + board (placa).'),
  v('tec-2', 'tech', 'B1', 'password', 'Senha', '/ˈpæs.wɜːrd/', 'substantivo', 'Always choose a strong password.', 'Sempre escolha uma senha forte.', 'Composta por pass + word.'),
  v('tec-3', 'tech', 'B1', 'browser', 'Navegador', '/ˈbraʊ.zər/', 'substantivo', 'Update your browser for better security.', 'Atualize seu navegador para maior segurança.', 'Deriva de "browse" (navegar / folhear).'),
  v('tec-4', 'tech', 'B1', 'download', 'Baixar / Download', '/ˈdaʊn.loʊd/', 'verbo/subst.', 'The update took two minutes to download.', 'A atualização levou dois minutos para baixar.', 'Oposto: "upload" (enviar).'),
  v('tec-5', 'tech', 'B1', 'feature', 'Funcionalidade / Recurso', '/ˈfiː.tʃər/', 'substantivo', 'Voice practice is a helpful feature.', 'Prática de voz é um recurso útil.', 'Pronúncia: FI-tchâr.'),
  v('tec-6', 'tech', 'B2', 'privacy', 'Privacidade', '/ˈpraɪ.və.si/', 'substantivo', 'Protecting user privacy builds trust.', 'Proteger a privacidade do usuário gera confiança.', 'No inglês americano começa com "prái": PRÁI-vâ-si.'),
  v('tec-7', 'tech', 'B2', 'software', 'Programa / Software', '/ˈsɒft.weər/', 'substantivo', 'The company builds educational software.', 'A empresa cria software educacional.', 'Incontável: não acrescente "s".'),
  v('tec-8', 'tech', 'B2', 'algorithm', 'Algoritmo', '/ˈæl.ɡə.rɪð.əm/', 'substantivo', 'The algorithm adapts the review schedule.', 'O algoritmo adapta a agenda de revisões.', 'Atenção ao "th" no meio da palavra.'),
  v('tec-9', 'tech', 'B2', 'accessible', 'Acessível', '/əkˈses.ə.bəl/', 'adjetivo', 'Good interfaces are accessible to everyone.', 'Boas interfaces são acessíveis a todos.', 'Atenção aos dois pares de letras dobradas: cc e ss.'),
  v('tec-10', 'tech', 'B2', 'reliable', 'Estável / Confiável', '/rɪˈlaɪ.ə.bəl/', 'adjetivo', 'Offline storage keeps progress reliable.', 'O armazenamento local mantém o progresso confiável.', 'Use também para conexões, aplicativos e pessoas.'),

  // 9. TRAVEL
  v('trv-1', 'travel', 'A2', 'airport', 'Aeroporto', '/ˈeər.pɔːrt/', 'substantivo', 'We arrived at the airport two hours early.', 'Chegamos ao aeroporto duas horas mais cedo.', 'A sílaba forte é no começo: ÉR-port.'),
  v('trv-2', 'travel', 'A2', 'luggage', 'Bagagem', '/ˈlʌɡ.ɪdʒ/', 'substantivo', 'Keep your luggage close while waiting.', 'Mantenha sua bagagem por perto enquanto espera.', 'Incontável em inglês; para contar use "bags" ou "suitcases".'),
  v('trv-3', 'travel', 'A2', 'passport', 'Passaporte', '/ˈpæs.pɔːrt/', 'substantivo', 'Check that your passport is valid.', 'Confira se seu passaporte está válido.', 'Dois "s" no meio: p-a-s-s-p-o-r-t.'),
  v('trv-4', 'travel', 'A2', 'ticket', 'Bilhete / Passagem', '/ˈtɪk.ɪt/', 'substantivo', 'I booked a return ticket online.', 'Reservei uma passagem de volta online.', 'Use "one-way" para só ida e "round-trip" / "return" para ida e volta.'),
  v('trv-5', 'travel', 'B1', 'journey', 'Jornada / Viagem', '/ˈdʒɜːr.ni/', 'substantivo', 'The train journey along the coast was calm.', 'A viagem de trem pela costa foi tranquila.', 'Mais focada no trajeto e na experiência do percurso.'),
  v('trv-6', 'travel', 'B1', 'departure', 'Partida', '/dɪˈpɑːr.tʃər/', 'substantivo', 'Check the screen for your departure gate.', 'Confira o painel para ver o portão de partida.', 'Oposto: "arrival" (chegada).'),
  v('trv-7', 'travel', 'B1', 'directions', 'Direções / Instruções', '/dəˈrek.ʃənz/', 'substantivo', 'She asked a local for directions.', 'Ela pediu direções a um morador local.', 'Para pedir o caminho use: "Could you give me directions to...?"'),
  v('trv-8', 'travel', 'B1', 'reservation', 'Reserva', '/ˌrez.ərˈveɪ.ʃən/', 'substantivo', 'We have a dinner reservation for seven.', 'Temos uma reserva para jantar às sete.', 'Também pode ser dita como "booking".'),
  v('trv-9', 'travel', 'B1', 'subway', 'Metrô', '/ˈsʌb.weɪ/', 'substantivo', 'Taking the subway avoids heavy traffic.', 'Pegar o metrô evita trânsito pesado.', 'Palavra padrão para metrô no inglês americano (SÂB-uêi).'),
  v('trv-10', 'travel', 'B1', 'delayed', 'Atrasado', '/dɪˈleɪd/', 'adjetivo', 'The evening flight was delayed by fog.', 'O voo da noite atrasou por causa da neblina.', 'Muito comum em placas de aeroporto e trem.'),

  // 10. FEELINGS
  v('fee-1', 'feelings', 'B1', 'grateful', 'Grato', '/ˈɡreɪt.fəl/', 'adjetivo', 'I am grateful for your steady support.', 'Sou grato pelo seu apoio constante.', 'Atenção: escreve-se com "grate-", diferente de "great" (ótimo).'),
  v('fee-2', 'feelings', 'B1', 'confident', 'Confiante', '/ˈkɒn.fɪ.dənt/', 'adjetivo', 'Daily practice makes you feel more confident.', 'A prática diária faz você se sentir mais confiante.', 'Com "t" no final é o adjetivo; "confidence" é o substantivo.'),
  v('fee-3', 'feelings', 'B1', 'anxious', 'Ansioso', '/ˈæŋk.ʃəs/', 'adjetivo', 'It is normal to feel anxious before speaking.', 'É normal sentir-se ansioso antes de falar.', 'Som de "x" parecido com "ksh": ÉNK-shâs.'),
  v('fee-4', 'feelings', 'B1', 'relieved', 'Aliviado', '/rɪˈliːvd/', 'adjetivo', 'He felt relieved after passing the test.', 'Ele se sentiu aliviado depois de passar no teste.', 'O "ie" tem som de "i" longo.'),
  v('fee-5', 'feelings', 'B2', 'overwhelmed', 'Sobrecarregado', '/ˌoʊ.vərˈwelmd/', 'adjetivo', 'Take a breath when you feel overwhelmed.', 'Respire fundo quando se sentir sobrecarregado.', 'Muito usada para excesso de tarefas ou informações.'),
  v('fee-6', 'feelings', 'B2', 'empathy', 'Empatia', '/ˈem.pə.θi/', 'substantivo', 'Listening closely shows genuine empathy.', 'Ouvir com atenção demonstra empatia genuína.', 'Lembre-se do "th" sem vibração no final.'),
  v('fee-7', 'feelings', 'B2', 'encouraging', 'Encorajador', '/ɪnˈkɜːr.ɪ.dʒɪŋ/', 'adjetivo', 'The teacher left an encouraging note.', 'A professora deixou um bilhete encorajador.', 'Vem de "encourage" (encorajar).'),
  v('fee-8', 'feelings', 'C1', 'resilient', 'Resiliente', '/rɪˈzɪl.jənt/', 'adjetivo', 'Resilient learners treat mistakes as clues.', 'Aprendizes resilientes tratam erros como pistas.', 'Uma das palavras mais valorizadas em inglês avançado.'),
  v('fee-9', 'feelings', 'C1', 'eloquent', 'Eloquente', '/ˈel.ə.kwənt/', 'adjetivo', 'She gave an eloquent summary of the book.', 'Ela fez um resumo eloquente do livro.', 'Indica fala clara, fluida e persuasiva.'),
  v('fee-10', 'feelings', 'C1', 'nuanced', 'Com nuances / Sutil', '/ˈnjuː.ɑːnst/', 'adjetivo', 'We had a nuanced conversation about ethics.', 'Tivemos uma conversa cheia de nuances sobre ética.', 'Essencial para análises mais profundas em C1/C2.'),

  // 11. CONVERSATION & IDIOMS
  v('con-1', 'conversation', 'B1', 'by the way', 'A propósito / Aliás', '/baɪ ðə weɪ/', 'expressão', 'By the way, did you hear the new podcast?', 'A propósito, você ouviu o novo podcast?', 'Usada para mudar suavemente de assunto.'),
  v('con-2', 'conversation', 'B1', 'make sense', 'Fazer sentido', '/meɪk sens/', 'expressão', 'Your explanation really makes sense now.', 'Sua explicação realmente faz sentido agora.', 'Em inglês usa-se "make", nunca "do sense".'),
  v('con-3', 'conversation', 'B1', 'figure out', 'Descobrir / Entender', '/ˈfɪɡ.jər aʊt/', 'phrasal verb', 'Let us figure out the best route together.', 'Vamos descobrir juntos a melhor rota.', 'Phrasal verb extremamente frequente na fala nativa.'),
  v('con-4', 'conversation', 'B2', 'catch up', 'Colocar o papo em dia', '/kætʃ ʌp/', 'phrasal verb', 'Let us catch up over coffee next week.', 'Vamos colocar o papo em dia tomando um café semana que vem.', 'Também significa "alcançar" quem está à frente.'),
  v('con-5', 'conversation', 'B2', 'keep in mind', 'Ter em mente', '/kiːp ɪn maɪnd/', 'expressão', 'Keep in mind that fluency grows slowly.', 'Tenha em mente que a fluência cresce devagar.', 'Ótima para dar dicas ou lembrar um ponto importante.'),
  v('con-6', 'conversation', 'B2', 'never mind', 'Deixa pra lá / Não importa', '/ˈnev.ər maɪnd/', 'expressão', 'Never mind, I found my keys in my pocket.', 'Deixa pra lá, achei minhas chaves no bolso.', 'Expressão leve e natural para cancelar algo pequeno.'),
  v('con-7', 'conversation', 'C1', 'on the same page', 'Em sintonia / De acordo', '/ɒn ðə seɪm peɪdʒ/', 'expressão', 'Let us review the plan so we are on the same page.', 'Vamos revisar o plano para estarmos na mesma página.', 'Muito comum tanto no trabalho quanto em conversas casuais.'),
  v('con-8', 'conversation', 'C1', 'silver lining', 'Lado positivo', '/ˈsɪl.vər ˈlaɪ.nɪŋ/', 'expressão', 'Every delay has a silver lining if you use it well.', 'Todo atraso tem um lado positivo se bem aproveitado.', 'Vem da imagem do raio de sol atrás da nuvem escura.'),
  v('con-9', 'conversation', 'C1', 'take for granted', 'Dar como garantido', '/teɪk fɔːr ˈɡræn.tɪd/', 'expressão', 'Never take good health for granted.', 'Nunca dê a boa saúde como garantida.', 'Expressa quando deixamos de valorizar algo cotidiano.'),
  v('con-10', 'conversation', 'C2', 'wrap your head around', 'Compreender algo complexo', '/ræp jʊər hed əˈraʊnd/', 'expressão', 'It took me a moment to wrap my head around that idea.', 'Levei um instante para assimilar aquela ideia.', 'Expressão idiomática muito natural em C1/C2.'),

  // 12. GRAMMAR, VERBS & TENSES
  v('grm-1', 'grammar', 'A2', 'although', 'Embora / Apesar de', '/ɔːlˈðoʊ/', 'conjunção', 'Although it rained, we enjoyed the walk.', 'Embora tenha chovido, aproveitamos a caminhada.', 'Sempre seguida de sujeito + verbo (ex: although it rained).'),
  v('grm-2', 'grammar', 'A2', 'because', 'Porque', '/bɪˈkɒz/', 'conjunção', 'I practice daily because it works.', 'Pratico diariamente porque funciona.', 'Use para explicar a causa ou motivo.'),
  v('grm-3', 'grammar', 'B1', 'already', 'Já', '/ɔːlˈred.i/', 'advérbio', 'I have already completed three lessons.', 'Eu já concluí três lições.', 'Costuma aparecer antes do verbo principal ou no final da frase afirmativa.'),
  v('grm-4', 'grammar', 'B1', 'however', 'No entanto / Porém', '/haʊˈev.ər/', 'conjunção', 'It was difficult; however, she kept trying.', 'Estava difícil; no entanto, ela continuou tentando.', 'Excelente substituto formal para "but".'),
  v('grm-5', 'grammar', 'B1', 'since', 'Desde / Já que', '/sɪns/', 'preposição', 'I have lived here since 2021.', 'Moro aqui desde 2021.', 'Com "present perfect", marca o ponto de início.'),
  v('grm-6', 'grammar', 'B2', 'nevertheless', 'Ainda assim / Mesmo assim', '/ˌnev.ər.ðəˈles/', 'advérbio', 'The trip was long; nevertheless, it was worth it.', 'A viagem foi longa; ainda assim, valeu a pena.', 'Conectivo elegante para textos e apresentações.'),
  v('grm-7', 'grammar', 'B2', 'meanwhile', 'Enquanto isso', '/ˈmiːn.waɪl/', 'advérbio', 'Cook the sauce; meanwhile, boil the water.', 'Cozinhe o molho; enquanto isso, ferva a água.', 'Une duas ações que acontecem no mesmo período.'),
  v('grm-8', 'grammar', 'C1', 'furthermore', 'Além disso', '/ˌfɜːr.ðərˈmɔːr/', 'advérbio', 'The method is free; furthermore, it adapts to you.', 'O método é gratuito; além disso, adapta-se a você.', 'Usado para acrescentar um argumento de peso.'),
  v('grm-9', 'grammar', 'C1', 'nonetheless', 'Não obstante / Contudo', '/ˌnʌn.ðəˈles/', 'advérbio', 'The task was subtle; nonetheless, she mastered it.', 'A tarefa era sutil; contudo, ela a dominou.', 'Praticamente sinônimo de "nevertheless".'),
  v('grm-10', 'grammar', 'C2', 'notwithstanding', 'Apesar de / Não obstante', '/ˌnɒt.wɪðˈstæn.dɪŋ/', 'preposição', 'Notwithstanding the storm, the summit began on time.', 'Apesar da tempestade, o encontro começou no horário.', 'Conector formal clássico de nível C2.'),
  ...EXTRA_VOCAB_ITEMS,
];

export function getAllTopics(customModules?: CustomModule[]): Topic[] {
  if (!customModules || customModules.length === 0) return TOPICS;
  return [...customModules.map((cm) => cm.topic), ...TOPICS];
}

export function getAllVocab(customModules?: CustomModule[]): VocabItem[] {
  if (!customModules || customModules.length === 0) return VOCAB_ITEMS;
  return [...customModules.flatMap((cm) => cm.words), ...VOCAB_ITEMS];
}

export function getTopicById(topicId: string, customModules?: CustomModule[]): Topic | undefined {
  if (customModules) {
    const custom = customModules.find((cm) => cm.topic.id === topicId);
    if (custom) return custom.topic;
  }
  return TOPICS.find((t) => t.id === topicId);
}

export function getVocabById(wordId: string, customModules?: CustomModule[]): VocabItem | undefined {
  if (customModules) {
    for (const cm of customModules) {
      const found = cm.words.find((w) => w.id === wordId);
      if (found) return found;
    }
  }
  return VOCAB_ITEMS.find((w) => w.id === wordId);
}

export function getVocabForTopic(topicId: string, customModules?: CustomModule[]): VocabItem[] {
  if (customModules) {
    const custom = customModules.find((cm) => cm.topic.id === topicId);
    if (custom) return custom.words;
  }
  return VOCAB_ITEMS.filter((w) => w.topicId === topicId);
}

export function getRecommendedTopicsForLevel(
  level: CEFRLevel,
  customModules?: CustomModule[]
): Topic[] {
  const userIdx = CEFR_ORDER.indexOf(level);
  return [...getAllTopics(customModules)].sort((a, b) => {
    const aMinDist = Math.min(...a.levels.map((l) => Math.abs(CEFR_ORDER.indexOf(l) - userIdx)));
    const bMinDist = Math.min(...b.levels.map((l) => Math.abs(CEFR_ORDER.indexOf(l) - userIdx)));
    if (aMinDist !== bMinDist) return aMinDist - bMinDist;
    return CEFR_ORDER.indexOf(a.levels[0]) - CEFR_ORDER.indexOf(b.levels[0]);
  });
}

export function getWordsForSession(
  topicId: string,
  level: CEFRLevel,
  limit?: number,
  wordProgress?: Record<string, WordProgress>,
  customModules?: CustomModule[]
): VocabItem[] {
  const words = getVocabForTopic(topicId, customModules);
  const userIdx = CEFR_ORDER.indexOf(level);
  const getPriority = (w: VocabItem): number => {
    if (!wordProgress) return 0;
    const wp = wordProgress[w.id];
    if (!wp || wp.correctCount === 0) return 0; // Unpracticed first so learner finishes the whole module!
    if (wp.status === 'struggling') return 1;
    if (wp.status === 'learning') return 2;
    return 3; // Mastered last
  };
  const sorted = [...words].sort((a, b) => {
    const pDiff = getPriority(a) - getPriority(b);
    if (pDiff !== 0) return pDiff;
    const aDist = Math.abs(CEFR_ORDER.indexOf(a.level) - userIdx);
    const bDist = Math.abs(CEFR_ORDER.indexOf(b.level) - userIdx);
    return aDist - bDist;
  });
  if (typeof limit === 'number' && limit > 0) {
    return sorted.slice(0, limit);
  }
  return sorted;
}

/**
 * Selects vocabulary items containing the learner's highest-error keys so they can drill
 * weak letters naturally inside real English words.
 */
export function getWordsForWeakKeys(
  weakKeys: string[],
  level: CEFRLevel,
  limit = 8,
  customModules?: CustomModule[]
): VocabItem[] {
  if (weakKeys.length === 0) return [];
  const targets = weakKeys.map((k) => k.toLowerCase());
  const userIdx = CEFR_ORDER.indexOf(level);

  const scored = getAllVocab(customModules)
    .map((item) => {
      const lower = item.english.toLowerCase();
      let score = 0;
      targets.forEach((k, idx) => {
        const weight = Math.max(1, targets.length - idx);
        let occurrences = 0;
        for (const ch of lower) {
          if (ch === k) occurrences += 1;
        }
        score += occurrences * weight;
      });
      const levelDist = Math.abs(CEFR_ORDER.indexOf(item.level) - userIdx);
      return { item, score, levelDist };
    })
    .filter((entry) => entry.score > 0);

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.levelDist - b.levelDist;
  });

  return scored.slice(0, limit).map((e) => e.item);
}

/**
 * Selects rich full-sentence examples for touch-typing challenges, prioritizing words
 * the learner is studying or struggling with at their CEFR level.
 */
export function getWordsForSentenceDrill(
  level: CEFRLevel,
  wordProgress: Record<string, WordProgress>,
  limit = 6,
  customModules?: CustomModule[]
): VocabItem[] {
  const userIdx = CEFR_ORDER.indexOf(level);
  const candidates = getAllVocab(customModules).filter(
    (w) => w.exampleEn && w.exampleEn.trim().split(/\s+/).length >= 4
  );
  candidates.sort((a, b) => {
    const wpA = wordProgress[a.id];
    const wpB = wordProgress[b.id];
    const prio = (wp?: WordProgress) => {
      if (!wp) return 2;
      if (wp.status === 'struggling') return 0;
      if (wp.status === 'learning') return 1;
      return 3;
    };
    const pDiff = prio(wpA) - prio(wpB);
    if (pDiff !== 0) return pDiff;
    const dA = Math.abs(CEFR_ORDER.indexOf(a.level) - userIdx);
    const dB = Math.abs(CEFR_ORDER.indexOf(b.level) - userIdx);
    return dA - dB;
  });
  return candidates.slice(0, Math.max(1, limit));
}

/**
 * Builds a fast 2-minute mobile review queue: due/struggling words first, then
 * level-appropriate words so the user can jump in anytime for a rapid sprint.
 */
export function getWordsForQuickReview(
  level: CEFRLevel,
  wordProgress: Record<string, WordProgress>,
  limit = 12,
  customModules?: CustomModule[],
  nowMs = Date.now()
): VocabItem[] {
  const userIdx = CEFR_ORDER.indexOf(level);
  const all = getAllVocab(customModules);
  const scored = all.map((w) => {
    const wp = wordProgress[w.id];
    let priority = 3;
    if (wp) {
      if (wp.status === 'struggling' || wp.dueAt <= nowMs) priority = 0;
      else if (wp.status === 'learning') priority = 1;
      else priority = 4;
    } else {
      priority = 2;
    }
    const levelDist = Math.abs(CEFR_ORDER.indexOf(w.level) - userIdx);
    return { w, priority, levelDist, errors: wp?.errorCount ?? 0 };
  });
  scored.sort((a, b) => {
    if (a.priority !== b.priority) return a.priority - b.priority;
    if (b.errors !== a.errors) return b.errors - a.errors;
    return a.levelDist - b.levelDist;
  });
  return scored.slice(0, Math.max(4, limit)).map((s) => s.w);
}

