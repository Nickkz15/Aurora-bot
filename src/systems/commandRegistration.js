import { REST, Routes } from 'discord.js';
import { env } from '../config/env.js';
import { buildCommandPayloads } from '../commands/registry.js';

/** Idempotently replace this application's guild commands with the bot's current registry. */
export async function syncGuildCommands(options = {}) {
  const token = options.token ?? env.DISCORD_TOKEN;
  const clientId = options.clientId ?? env.DISCORD_CLIENT_ID;
  const guildId = options.guildId ?? env.DISCORD_GUILD_ID;

  if (!token) throw new Error('DISCORD_TOKEN não configurado.');
  if (!/^\d{15,20}$/.test(String(clientId || ''))) {
    throw new Error('DISCORD_CLIENT_ID ausente ou inválido. Use o Application ID do mesmo bot do DISCORD_TOKEN.');
  }
  if (!/^\d{15,20}$/.test(String(guildId || ''))) {
    throw new Error('DISCORD_GUILD_ID ausente ou inválido. Use o ID do servidor de destino.');
  }

  const body = buildCommandPayloads();
  const rest = options.restClient || new REST({ version: '10' }).setToken(token);
  const route = Routes.applicationGuildCommands(clientId, guildId);
  let registered;

  try {
    registered = await rest.put(route, { body });
  } catch (error) {
    const detail = String(error?.message || error).slice(0, 500);
    throw new Error(
      `O Discord recusou o registro de ${body.length} comandos no servidor ${guildId}: ${detail}. Confira se DISCORD_CLIENT_ID corresponde ao token, se o bot está no servidor e se a aplicação tem o escopo applications.commands.`,
      { cause: error }
    );
  }

  if (!Array.isArray(registered)) {
    throw new Error('O Discord respondeu sem a lista de comandos registrados; sincronização não confirmada.');
  }

  const registeredNames = new Set(registered.map((command) => command?.name).filter(Boolean));
  const expectedNames = body.map((command) => command.name);
  const missing = expectedNames.filter((name) => !registeredNames.has(name));
  if (missing.length) {
    throw new Error(`Sincronização incompleta no servidor ${guildId}. Comandos ausentes: ${missing.map((name) => `/${name}`).join(', ')}.`);
  }

  return { guildId, count: registered.length, commandNames: expectedNames };
}
