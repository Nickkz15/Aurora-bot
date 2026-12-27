import { logMemberUpdate } from '../systems/moderationLogs.js';
import { settings } from '../config/settings.js';

export async function handleGuildMemberUpdate(oldMember, newMember) {
  if (settings.guildId && newMember.guild.id !== settings.guildId) return;
  await logMemberUpdate(newMember.client, oldMember, newMember);
}
