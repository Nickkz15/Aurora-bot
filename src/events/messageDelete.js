import { logMessageDelete } from '../systems/moderationLogs.js';
import { settings } from '../config/settings.js';
import { lawsCache } from '../systems/moderation/lawsCache.js';

export async function handleMessageDelete(message) {
  if (!message.guild) return;
  if (settings.guildId && message.guildId !== settings.guildId) return;

  await logMessageDelete(message.client, message);

  // A deleted law must disappear from the source cache immediately.
  if (message.channelId === settings.moderation?.lawsChannelId) {
    lawsCache.invalidate();
    await lawsCache.ensureLoaded(message.client);
  }
}
