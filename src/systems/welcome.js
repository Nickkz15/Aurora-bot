import { settings } from '../config/settings.js';
import { serverInfo } from '../config/serverInfo.js';
import { logger } from '../utils/logger.js';

export async function handleWelcome(member) {
  if (!settings.welcome.enabled || !settings.welcome.channelId) return;
  try {
    const channel = await member.client.channels.fetch(settings.welcome.channelId).catch(() => null);
    if (!channel?.isTextBased?.()) return;

    const name = serverInfo.name || member.guild.name;
    const text =
      `Oi, ${member}! Bem-vindo(a) ao **${name}**.\n` +
      `${serverInfo.entryInfo || 'Leia as regras e sinta-se em casa.'}\n` +
      `Se precisar de ajuda, use \`/aurora ajuda\` ou \`/reportar\`.`;

    await channel.send({ content: text });
  } catch (err) {
    logger.warn('welcome_failed', { error: err.message });
  }
}
