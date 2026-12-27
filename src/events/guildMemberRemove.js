import { logMemberLeave } from '../systems/moderationLogs.js';
import { settings } from '../config/settings.js';

export async function handleGuildMemberRemove(member) {
  if (settings.guildId && member.guild.id !== settings.guildId) return;
  await logMemberLeave(member.client, member);
}
