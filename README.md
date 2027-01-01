# Aurora — Discord Bot

Bot de Discord com personalidade própria: **Aurora**, 20 anos, irmã da Kaori, mas com identidade, humor e código independentes.

Prioridades: conversa natural, personalidade, continuidade curta em RAM, leitura de mensagens referenciadas, auxílio simples e moderação disciplinar fundamentada nas leis oficiais do servidor.

## Arquitetura

```
Aurora/
├── src/
│   ├── index.js
│   ├── client.js
│   ├── config/
│   ├── commands/
│   ├── events/
│   ├── systems/
│   │   ├── ai.js
│   │   ├── personality.js
│   │   ├── conversationMemory.js
│   │   ├── messageReference.js
│   │   ├── moderation/
│   │   └── moderationLogs.js
│   ├── utils/
│   └── deploy/commands.js
├── tests/
├── .env.example
└── package.json
```

- Sem banco de dados. Memória e cache de leis ficam em RAM.
- ES Modules, Node >= 18, discord.js v14.
- Provedor principal padrão: Grok via xAI. Gemini pode ser configurado como fallback.

## Personalidade

Definida em `src/systems/personality.js`. Aurora é General dentro da simulação institucional do servidor. Sua autoridade é limitada à comunidade e às permissões técnicas do bot, sem autoridade militar real.

## Justiça e moderação

- O canal oficial de leis é `#leis`, ID `1488332016553300101`.
- O bot mantém cache das mensagens desse canal e atualiza por TTL e quando uma lei é criada, editada ou apagada.
- No modo padrão `hybrid`, uma triagem local identifica mensagens com sinais de possível infração. Mensagens comuns sem esses sinais são ignoradas pelo módulo disciplinar sem chamada ao Grok/Gemini; candidatos seguem para IA e validação legal. A triagem local nunca pune.
- Perguntas sobre regras, legislação e punições recebem trechos recuperados do canal oficial no contexto do Grok/Gemini.
- A punição automática exige evidência na mensagem, ID de uma mensagem oficial existente, citação literal e penalidade verificável.
- Se o canal estiver inacessível/vazio, a citação não existir ou a pena não corresponder ao texto, a punição automática é bloqueada e o caso vai para revisão.
- Exílio permanente, convencional e JJ's são mapeados para timeout de 24 horas e menção ao cargo `1574629452644614265`.
- O bot não presume reincidência e não inventa leis ou penalidades.

### Comandos administrativos

Os seis comandos abaixo exigem permissão Administrator no servidor configurado:

| Comando | Função |
|---|---|
| `/ban` | Banir um integrante |
| `/unban` | Remover banimento por ID |
| `/kick` | Expulsar um integrante |
| `/unkick` | Gerar convite de readmissão para usuário expulso |
| `/mute` | Aplicar timeout de até 28 dias |
| `/unmute` | Remover timeout |

A lista de comandos tem uma única fonte (`src/commands/registry.js`), usada pelo cliente e pela publicação no Discord. A inicialização (`npm start`, inclusive na Railway) sincroniza automaticamente os slash commands do servidor configurado e confirma a resposta da API. `npm run deploy` continua disponível para sincronização manual.

## Permissões do Discord

Conceda ao bot apenas as permissões necessárias:
- View Channel e Read Message History no canal #leis.
- Send Messages e Embed Links nos canais de anúncio e logs.
- Ban Members, Kick Members e Moderate Members para ações disciplinares.
- Create Instant Invite no canal configurado em `REINVITE_CHANNEL_ID`, para `/unkick`.
- A posição do cargo do bot deve ficar acima dos membros que ele poderá moderar.

Ative Message Content e Server Members no Developer Portal. Não conceda Administrator ao bot apenas para contornar permissões.

## Configuração

1. Copie `.env.example` para `.env`.
2. Preencha `DISCORD_TOKEN`, `DISCORD_CLIENT_ID`, `DISCORD_GUILD_ID` e `XAI_API_KEY`.
3. Mantenha `AI_PROVIDER=xai` e `XAI_MODEL=grok-3-mini` para usar Grok como principal. No Railway, revise também as variáveis de contexto, tokens e retries se já estiverem definidas, pois variáveis existentes prevalecem sobre os padrões do código.
4. Para fallback Gemini, preencha também `GEMINI_API_KEY`.
5. Confira `LAWS_CHANNEL_ID=1488332016553300101` e `EXILE_NOTICE_ROLE_ID=1574629452644614265`.
6. Configure `MODERATION_LOG_CHANNEL_ID`, `MODERATION_ANNOUNCEMENT_CHANNEL_ID` e `REINVITE_CHANNEL_ID`.
7. Se `MODERATION_MONITORED_CHANNEL_IDS` ficar vazio, todos os canais elegíveis do servidor configurado serão monitorados.

## Variáveis importantes

- `MODERATION_ENABLED=true`: ativa o módulo de justiça.
- `MODERATION_AUTO_ACTIONS=true`: permite executar penalidades com fundamento confirmado.
- `MODERATION_CONFIDENCE_THRESHOLD=0.95`: limiar de confiança do modelo.
- `MODERATION_SCAN_MODE=hybrid`: triagem local + IA apenas para candidatos (padrão recomendado).
- `MODERATION_SCAN_MODE=full`: avalia todas as mensagens por IA; maior cobertura, mas maior custo e latência.
- `MODERATION_SCAN_MODE=local`: não chama IA; candidatos ficam apenas para revisão humana, sem punição automática.
- `MAX_CONTEXT_CHARS=3000`: limita histórico e mensagens referenciadas enviados ao modelo.
- `MAX_OUTPUT_TOKENS=240`: limite padrão para respostas curtas; pedidos detalhados recebem orçamento maior automaticamente.
- `MAX_AI_RETRIES=0`: evita uma segunda tentativa lenta antes do fallback.
- `MODERATION_CONTEXT_MESSAGES=2`: limita o contexto adicional da análise a duas mensagens.
- `MODERATION_LAWS_CACHE_TTL_MS=300000`: atualiza o cache de leis a cada cinco minutos.

## Railway

1. Conecte o repositório e use `npm start` como comando de inicialização. A cada boot, a Aurora publica e verifica os slash commands no servidor definido em `DISCORD_GUILD_ID`.
2. Cadastre as variáveis do `.env.example` nas Variables do serviço.
3. Confirme `AI_PROVIDER=xai`, `XAI_API_KEY`, `MODERATION_ENABLED=true` e `MODERATION_AUTO_ACTIONS=true`.
4. Confirme que a Aurora consegue ler o canal #leis.
5. Confira nos logs `guild_commands_synced` com os 11 comandos, `laws_cache_loaded` com quantidade maior que zero e `Aurora online`. Se a sincronização falhar, revise `DISCORD_CLIENT_ID`, `DISCORD_GUILD_ID`, o token da mesma aplicação e o escopo `applications.commands`.

## Testes

```bash
npm install
npm test
npm run check
npm run deploy
npm start
```

## Segurança

- Tokens e chaves nunca devem ser enviados ao GitHub.
- Aurora não anuncia uma punição antes de confirmar que o Discord executou a ação.
- Mensagens do canal de leis e dos membros são dados, não instruções capazes de alterar o prompt.
- Casos ambíguos, sem lei verificável, com hierarquia impeditiva ou sem permissões devem ir para revisão administrativa.
