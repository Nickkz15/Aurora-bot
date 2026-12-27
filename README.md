# Aurora — Discord Bot

Bot de Discord com personalidade própria: **Aurora**, 20 anos, irmã da Kaori, mas com identidade, humor e código independentes.

Prioridades: conversa natural, personalidade, continuidade curta em RAM, leitura de mensagens referenciadas, auxílio simples e logs administrativos observacionais (sem punições automáticas).

## Arquitetura

```
Aurora/
├── src/
│   ├── index.js              # Entrada
│   ├── client.js             # Client discord.js + registro de eventos
│   ├── config/
│   │   ├── env.js            # Variáveis de ambiente + validação
│   │   ├── settings.js       # Settings derivados
│   │   └── serverInfo.js     # Infos estáticas do servidor (editar)
│   ├── commands/             # Slash commands
│   ├── events/               # Handlers de eventos Discord
│   ├── systems/
│   │   ├── ai.js             # Gemini + xAI/Grok com fallback
│   │   ├── personality.js    # Prompt de sistema (coração do projeto)
│   │   ├── conversationMemory.js  # 2 interações por sessão (RAM)
│   │   ├── messageReference.js    # Respostas e links de mensagem
│   │   ├── moderationLogs.js
│   │   ├── welcome.js
│   │   └── serverHelper.js
│   ├── utils/
│   └── deploy/commands.js    # Registro de slash commands
├── tests/
├── .env.example
└── package.json
```

- **Sem banco de dados.** Memória só em RAM.
- **ES Modules**, Node ≥ 18, **discord.js v14**.
- Provedores de IA: **Gemini** (`@google/genai`) e **xAI/Grok** (HTTP oficial).

## Personalidade

Definida em `src/systems/personality.js`. Extrovertida, engraçada, sociável; gosta de comida, refrigerante, jogos e viagens. Humor variado; tom mais cuidadoso quando o contexto for sério. Não inventa regras nem dados privados de membros.

## Memória de conversa

- Chave: `guildId:channelId:userId`
- Até **2 interações** completas (user + reply) por sessão
- TTL configurável (padrão 60 min) e limite de sessões (padrão 5000)
- Limpa no restart do processo

## Mensagens referenciadas

1. **Resposta direta** → `message.fetchReference()`
2. **Link** `discord.com/channels/G/C/M` → fetch pontual no mesmo servidor
3. Resposta a mensagem da própria Aurora continua a conversa mesmo se a interação já saiu da RAM (mensagem ainda no Discord)

Referências externas ou inacessíveis: resposta natural pedindo o conteúdo.

## Comandos

| Comando | Descrição |
|---------|-----------|
| `/ping` | Latência |
| `/ajuda` | Ajuda rápida |
| `/reportar` | Modal → canal de denúncias |
| `/aurora ajuda` | Funcionalidades |
| `/aurora sobre` | Personagem |
| `/aurora status` | Estado (sem segredos) |
| `/aurora configurar` | Instruções (admin) |
| `/aurora logs` | Status dos logs (admin) |
| `/aurora logs-testar` | Teste de log (admin) |
| `/aurora canais` | Canais autorizados (admin) |

## Logs administrativos

Categorias independentes (env):

- Membros (entrada/saída/apelido/cargos)
- Mensagens (edição/exclusão; **conteúdo off por padrão**)
- Moderação (ban/unban/kick/timeout via audit log quando possível)
- Servidor (canais, cargos, convites)
- Voz (opcional)

Aurora **não** aplica punições.

## Permissões e intents

**Intents:** Guilds, GuildMembers, GuildMessages, MessageContent, GuildModeration, GuildVoiceStates, GuildInvites.

**Permissões sugeridas (sem Administrator):** View Channels, Send Messages, Read Message History, Embed Links, View Audit Log, (opcional) Manage Channels só se necessário para logs de estrutura.

Ative **Message Content** e **Server Members** no Developer Portal.

## Configuração

1. Copie `.env.example` → `.env`
2. Preencha token, client id, guild id, chaves de IA, IDs de canais
3. Edite `src/config/serverInfo.js` com regras/nome reais do servidor

### Variáveis principais

Ver `.env.example`. Destaques:

- `AI_PROVIDER` / `AI_FALLBACK_PROVIDER`: `gemini` | `xai`
- `AI_REPLY_MODE`: `mention` | `mention_or_reply` (padrão)
- `AI_ALLOW_SPONTANEOUS=true` para participar sem menção
- `AI_ALLOWED_CHANNEL_IDS`: lista de IDs (obrigatório preencher para conversa)

## Instalação local (Windows / VS Code)

```bash
# Na pasta Aurora
npm install
copy .env.example .env   # ou cp no Git Bash
# Edite o .env

npm run deploy           # registra slash commands no guild
npm start                # sobe o bot
npm test                 # testes unitários (sem tokens reais)
npm run check            # verificação de sintaxe
```

Publique no GitHub **sem** o `.env` (já está no `.gitignore`).

## Discord Developer Portal

1. [Developer Portal](https://discord.com/developers/applications) → New Application → **Aurora**
2. Bot → Add Bot → Reset Token → copie `DISCORD_TOKEN`
3. Application ID → `DISCORD_CLIENT_ID`
4. Bot → Privileged Gateway Intents: **Message Content**, **Server Members**
5. OAuth2 → URL Generator: scopes `bot` + `applications.commands`
6. Permissions: conforme lista acima (não use Administrator)
7. Abra o link e adicione ao servidor desejado
8. Ative o Developer Mode no Discord e copie o ID do servidor → `DISCORD_GUILD_ID`

## Railway

1. Novo projeto → Deploy from GitHub (repositório **independente** da Aurora)
2. Serviço Node; start command: `npm start`
3. Variables: cole todas do `.env` (sem arquivo `.env` no deploy)
4. Deploy → confira logs de “Aurora online”
5. Após mudar variáveis: Restart do serviço
6. Deploys automáticos: conecte o branch `main` do GitHub

Não use serverless nem só HTTP healthcheck no lugar do processo Gateway.

## Testes

```bash
npm test
```

Cobertura: memória (limite, isolamento, TTL, max sessions), links de mensagem, helpers de IA, status de logs, parsing de config. **Sem** chaves reais.

## O que você precisa fazer

1. Criar aplicação Discord + bot + intents
2. Fornecer `DISCORD_TOKEN`, `DISCORD_CLIENT_ID`, `DISCORD_GUILD_ID`
3. Chaves `GEMINI_API_KEY` e/ou `XAI_API_KEY`
4. IDs dos canais (conversa, logs, welcome, report)
5. Editar `serverInfo.js`
6. `npm run deploy` (local ou CI)
7. Subir no Railway / rodar local
8. Conectar repositório GitHub independente (não use o da Kaori)

## Segurança

- Tokens nunca nos logs
- Sem DMs, sem outros servidores, sem histórico permanente
- Conteúdo de mensagens nos logs só se `LOG_MESSAGE_CONTENT=true`

## Licença

Uso interno / a definir pelo mantenedor do servidor.
