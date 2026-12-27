import { logMessageDelete } from '../systems/moderationLogs.js';
import { settings } from '../config/settings.js';

export async function handleMessageDelete(message) {
  if (!message.guild) return;
  if (settings.guildId && message.guildId !== settings.guildId) return;
  await logMessageDelete(message.client, message);
}
