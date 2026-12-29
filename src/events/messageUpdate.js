import { logMessageUpdate } from '../systems/moderationLogs.js';
import { settings } from '../config/settings.js';
import { scanMessageForInfractions } from '../systems/moderation/scanner.js';

export async function handleMessageUpdate(oldMessage, newMessage) {
  if (!newMessage.guild) return;
  if (settings.guildId && newMessage.guildId !== settings.guildId) return;
  await logMessageUpdate(newMessage.client, oldMessage, newMessage);
  if (newMessage.partial) {
    try {
      newMessage = await newMessage.fetch();
    } catch {
      return;
    }
  }
  if (oldMessage.content === newMessage.content) return;
  scanMessageForInfractions(newMessage.client, newMessage, true).catch(() => {});
}
