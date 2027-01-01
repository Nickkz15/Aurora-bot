import { validateEnv, env } from './config/env.js';
import { logger } from './utils/logger.js';
import { createClient } from './client.js';
import { syncGuildCommands } from './systems/commandRegistration.js';

async function main() {
  try {
    validateEnv();
  } catch (err) {
    logger.error('config_invalid', { message: err.message });
    process.exit(1);
    return;
  }

  logger.info('Starting Aurora…', {
    nodeEnv: env.NODE_ENV, provider: env.AI_PROVIDER, fallback: env.AI_FALLBACK_PROVIDER
  });

  // Railway's normal "npm start" path now publishes commands before gateway login.
  try {
    const sync = await syncGuildCommands();
    logger.info('guild_commands_synced', {
      guildId: sync.guildId, count: sync.count, commands: sync.commandNames
    });
  } catch (err) {
    logger.error('guild_command_sync_failed', { error: err.message });
    process.exit(1);
    return;
  }

  const client = createClient();
  try {
    await client.login(env.DISCORD_TOKEN);
  } catch (err) {
    logger.error('login_failed', { error: err.message });
    process.exit(1);
  }
}

main().catch((err) => {
  logger.error('fatal', { error: err.message });
  process.exit(1);
});

process.on('unhandledRejection', (reason) => {
  logger.error('unhandledRejection', {
    error: reason instanceof Error ? reason.message : String(reason)
  });
});

process.on('uncaughtException', (err) => {
  logger.error('uncaughtException', { error: err.message });
});
