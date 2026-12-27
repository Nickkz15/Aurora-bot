import { logModerationAction } from '../systems/moderationLogs.js';
import { settings } from '../config/settings.js';

export async function handleGuildBanAdd(ban) {
  if (settings.guildId && ban.guild.id !== settings.guildId) return;
  await logModerationAction(ban.client, ban.guild, 'Ban', ban.user, [
    { name: 'Motivo', value: ban.reason || '—' }
  ]);
}

export async function handleGuildBanRemove(ban) {
  if (settings.guildId && ban.guild.id !== settings.guildId) return;
  await logModerationAction(ban.client, ban.guild, 'Unban', ban.user);
}
