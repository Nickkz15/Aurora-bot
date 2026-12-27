import { logVoice } from '../systems/moderationLogs.js';
import { settings } from '../config/settings.js';

export async function handleVoiceStateUpdate(oldState, newState) {
  if (settings.guildId && newState.guild?.id !== settings.guildId) return;
  await logVoice(newState.client, oldState, newState);
}
