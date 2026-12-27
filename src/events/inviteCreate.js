import { logInvite } from '../systems/moderationLogs.js';
import { settings } from '../config/settings.js';

export async function handleInviteCreate(invite) {
  if (settings.guildId && invite.guild?.id !== settings.guildId) return;
  await logInvite(invite.client, 'Convite criado', invite);
}
