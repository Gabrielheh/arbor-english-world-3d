# Arbor — Mundo 3D de Inglês

Este projeto combina o mundo 3D Folio 2025 de Bruno Simon com o aplicativo Arbor — Inglês Progressivo.

## O que foi integrado

- O mundo 3D foi colocado em `folio-world/` e é compilado para `public/world/`. Os recursos originais de edição (`resources/` e `scripts/`) também foram preservados para futuras alterações de modelos e materiais.
- O Arbor continua sendo a aplicação principal: currículo, diagnóstico, revisões, progresso, exercícios, Gemini, TTS neural e transcrição permanecem no servidor original.
- A página principal abre no mundo 3D. Cada estação envia uma mensagem segura para o React do Arbor e abre a área de estudo correspondente.
- O mapa não teletransporta mais o veículo: selecionar um ponto define o destino, destaca a estação em amarelo, desenha uma rota tracejada até ela e exibe uma pequena legenda.
- Uma seta amarela acompanha a direção do próximo destino no mundo 3D.
- A trilha sonora original é reduzida suavemente de 0,20 para 0,022 enquanto o usuário está em uma área de estudo e volta ao volume normal ao retornar ao mundo.
- As classes de raio/trovão foram removidas da cena. Chuva, ciclo de tempo e sons ambientais leves permanecem.
- O letreiro original OnlyFans fica invisível e sem colisão; o local vira a estação English Club.
- Contadores de visitantes/cookies e o contador de cataclisma do altar foram desativados para deixar o cenário mais limpo.
- Elementos antigos de portfólio que não fazem parte do aprendizado foram escondidos no menu.

## Google AI Studio Build e Gemini

As chamadas Gemini permanecem no servidor, em `server.ts` e `serverAiRoutes.ts`, usando `process.env.GEMINI_API_KEY`.

No Google AI Studio Build, a plataforma disponibiliza a variável `GEMINI_API_KEY` para as aplicações que usam Gemini. **O usuário não precisa gerar, copiar ou cadastrar uma chave manualmente.** A chave não é armazenada neste ZIP e não deve ser exposta no navegador, no frontend ou no repositório.

Depois de incorporar este projeto ao AI Studio Build, execute a prévia e valide as rotas de IA, TTS e transcrição no próprio ambiente. Se a variável não estiver disponível no runtime importado, peça ao agente do AI Studio para corrigir a compatibilidade com a autenticação gerenciada pela plataforma — não para solicitar uma chave manual ao usuário.

## Estações do mundo

| Local 3D | Área Arbor |
|---|---|
| Praça do Diagnóstico | Diagnóstico inicial / Aprender |
| Módulos de Inglês | Currículo e lições |
| Listening | Abre diretamente a aba de escuta |
| Pronúncia | Abre diretamente a prática de fala e pronúncia |
| Digitação | Inicia o exercício de frases para digitação |
| Escrita | Abre diretamente a aba de escrita com avaliação por IA |
| Vocabulário | Currículo e palavras |
| Praça de Revisão | Revisões espaçadas |
| Progresso | Estatísticas e configurações |
| Compreensão | Abre diretamente a aba de leitura |
| Desafio Rápido | Revisão rápida |
| English Club | Abre diretamente a prática de conversa |

## Execução local opcional

Requisitos: Node.js 20.19+ ou 22.12+.

```bash
npm install
npm run dev
```

O comando `dev` compila primeiro o mundo 3D e depois inicia o servidor Express/Vite do Arbor. Abra a URL exibida pelo terminal. O fluxo local é opcional; a finalidade deste pacote é continuar o trabalho no Google AI Studio Build.

## Créditos e licença

O código-fonte e os recursos do mundo 3D original permanecem acompanhados do arquivo `folio-world/license.md`. A licença MIT exige a preservação do aviso de copyright e do texto de licença nas cópias ou partes substanciais do software.

## Verificações importantes antes de considerar pronto

1. Testar no navegador do Google AI Studio se WebGPU está disponível; quando não estiver, verificar se o navegador executa o fallback suportado pelo Three.js usado no projeto original.
2. Testar interação teclado/controle, mapa e mensagens entre iframe e React.
3. Testar voz, microfone, transcrição e TTS usando a integração Gemini gerenciada pelo AI Studio Build.
4. Confirmar a qualidade do áudio no PC e ajustar o valor `musicLessonVolume` em `folio-world/sources/Game/Audio.js` se necessário.
5. Executar o build e corrigir eventuais incompatibilidades do runtime do AI Studio antes de considerar a integração validada.
