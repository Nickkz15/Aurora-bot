import { validateEnv, env } from './config/env.js';
import { logger } from './utils/logger.js';
import { createClient } from './client.js';

async function main() {
  try {
    validateEnv();
  } catch (err) {
    logger.error('config_invalid', { message: err.message });
    process.exit(1);
  }

  logger.info('Starting Aurora…', {
    nodeEnv: env.NODE_ENV,
    provider: env.AI_PROVIDER,
    fallback: env.AI_FALLBACK_PROVIDER
  });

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
