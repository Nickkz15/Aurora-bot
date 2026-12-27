import { logMessageUpdate } from '../systems/moderationLogs.js';
import { settings } from '../config/settings.js';

export async function handleMessageUpdate(oldMessage, newMessage) {
  if (!newMessage.guild) return;
  if (settings.guildId && newMessage.guildId !== settings.guildId) return;
  await logMessageUpdate(newMessage.client, oldMessage, newMessage);
}
