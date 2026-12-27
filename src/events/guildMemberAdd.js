import { logMemberJoin } from '../systems/moderationLogs.js';
import { handleWelcome } from '../systems/welcome.js';
import { settings } from '../config/settings.js';

export async function handleGuildMemberAdd(member) {
  if (settings.guildId && member.guild.id !== settings.guildId) return;
  await logMemberJoin(member.client, member);
  await handleWelcome(member);
}
