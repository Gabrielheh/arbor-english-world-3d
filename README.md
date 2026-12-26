# Arbor English World 3D

Plataforma interativa de aprendizado de inglês que combina o aplicativo **Arbor — Inglês Progressivo** com o mundo 3D explorável baseado no **Folio 2025**, de Bruno Simon.

O projeto foi preparado para o **Google AI Studio Build** e mantém a integração Gemini já existente na camada de servidor, sem exigir que o usuário gere ou cadastre uma chave de API manualmente.

## Funcionalidades

- Mundo 3D explorável com estações de aprendizado interligadas ao aplicativo React.
- Diagnóstico inicial e currículo adaptativo de inglês.
- Lições de vocabulário, gramática, leitura, escuta, escrita e conversação.
- Exercícios de digitação e pronúncia com feedback sonoro.
- Revisões espaçadas, progresso, metas diárias e estatísticas de estudo.
- Integração Gemini no servidor para recursos de IA, síntese de voz e transcrição.
- Áudio ambiente, ciclo de natureza e estações visuais dentro do mundo 3D.
- Interface responsiva em React, Vite e TypeScript.

## Stack

- React 19 e TypeScript
- Vite
- Tailwind CSS
- Express e servidor Node.js/`tsx`
- Three.js/WebGL/WebGPU por meio do mundo 3D Folio
- `@google/genai` para integração Gemini

## Estrutura do projeto

```text
.
├── src/                         # Aplicativo Arbor: telas, currículo e regras de aprendizado
│   ├── components/              # Componentes React das atividades e progresso
│   └── engine/                  # Currículo, diagnóstico, SRS, áudio, IA e avaliações
├── folio-world/                 # Mundo 3D, fontes, modelos, texturas, sons e licença
│   ├── sources/                 # Código-fonte do mundo 3D
│   ├── static/                  # Recursos públicos usados pelo build do mundo
│   ├── resources/               # Materiais e arquivos-fonte preservados
│   ├── package.json             # Dependências específicas do mundo 3D
│   └── license.md               # Licença MIT do Folio 2025
├── server.ts                    # Servidor Express e inicialização da aplicação
├── serverAiRoutes.ts            # Rotas de IA, TTS e transcrição
├── vite.config.ts               # Build da aplicação principal
├── folio-world/vite.embedded.config.js
├── metadata.json                # Metadados do Google AI Studio
├── .env.example                 # Referência de variáveis de ambiente
└── README.md
```

O mundo 3D é compilado para `public/world/` e carregado pela aplicação em `/world/index.html`.

## Importação no Google AI Studio Build

1. No Google AI Studio, abra o fluxo de criação/importação do **Build**.
2. Selecione a importação por repositório GitHub.
3. Use o repositório:

   ```text
   https://github.com/Gabrielheh/arbor-english-world-3d
   ```

4. Use a branch `main` e o diretório raiz `/` do repositório.
5. Aguarde a detecção do `package.json` na raiz.
6. Execute o projeto no AI Studio Build.

**Credenciais Gemini:** a integração existente utiliza `process.env.GEMINI_API_KEY` no servidor (`server.ts` e `serverAiRoutes.ts`). No Google AI Studio Build, a plataforma disponibiliza essa variável para aplicações que usam Gemini. Não é necessário gerar, copiar ou inserir uma chave manualmente. Nenhuma chave real está incluída neste repositório.

## Execução local opcional

Requisitos recomendados: Node.js 20.19+ ou 22.12+.

```bash
npm install
npm run dev
```

O script `dev` compila primeiro o mundo 3D e depois inicia o servidor. O mundo fica disponível em `/world/index.html` e a aplicação Arbor na raiz.

Para build de produção:

```bash
npm run build
npm start
```

## Verificações e observações

- O navegador precisa permitir áudio e, para os recursos de fala, acesso ao microfone quando solicitado.
- WebGPU pode não estar disponível em todos os navegadores; o projeto mantém o caminho de renderização do mundo 3D original.
- Arquivos `.env` reais, `node_modules`, `dist`, logs e outras dependências geradas não fazem parte do repositório.
- Consulte [`INTEGRACAO_MUNDO_3D.md`](./INTEGRACAO_MUNDO_3D.md) para detalhes da integração entre as estações 3D e as áreas de estudo.

## Créditos e licenças

- **Arbor — Inglês Progressivo:** aplicativo de aprendizado de inglês integrado a este projeto.
- **Folio 2025:** mundo 3D original criado por **Bruno Simon**. O código e os recursos estão acompanhados de [`folio-world/license.md`](./folio-world/license.md), licença MIT. Copyright (c) 2025 Bruno Simon.
- **Trilhas do mundo:** músicas de **Kounine**, disponibilizadas sob licença CC0; a licença completa está em [`folio-world/static/sounds/musics/license.md`](./folio-world/static/sounds/musics/license.md).
- Bibliotecas e componentes de terceiros permanecem sujeitos às respectivas licenças declaradas em suas dependências.

Este repositório preserva a versão integrada fornecida, sem alterações funcionais no aplicativo ou no mundo 3D.
