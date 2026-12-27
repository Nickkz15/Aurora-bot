import { logInvite } from '../systems/moderationLogs.js';
import { settings } from '../config/settings.js';

export async function handleInviteDelete(invite) {
  if (settings.guildId && invite.guild?.id !== settings.guildId) return;
  await logInvite(invite.client, 'Convite excluído', invite);
}
