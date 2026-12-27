import { logChannelChange, logRoleChange } from '../systems/moderationLogs.js';
import { settings } from '../config/settings.js';

export async function handleChannelCreate(channel) {
  if (!channel.guild) return;
  if (settings.guildId && channel.guild.id !== settings.guildId) return;
  await logChannelChange(channel.client, 'Canal criado', channel);
}

export async function handleChannelDelete(channel) {
  if (!channel.guild) return;
  if (settings.guildId && channel.guild.id !== settings.guildId) return;
  await logChannelChange(channel.client, 'Canal excluído', channel);
}

export async function handleChannelUpdate(oldChannel, newChannel) {
  if (!newChannel.guild) return;
  if (settings.guildId && newChannel.guild.id !== settings.guildId) return;
  if (oldChannel.name === newChannel.name) return;
  await logChannelChange(newChannel.client, 'Canal atualizado', newChannel, [
    { name: 'Nome', value: `\`${oldChannel.name}\` → \`${newChannel.name}\`` }
  ]);
}

export async function handleRoleCreate(role) {
  if (settings.guildId && role.guild.id !== settings.guildId) return;
  await logRoleChange(role.client, 'Cargo criado', role);
}

export async function handleRoleDelete(role) {
  if (settings.guildId && role.guild.id !== settings.guildId) return;
  await logRoleChange(role.client, 'Cargo excluído', role);
}

export async function handleRoleUpdate(oldRole, newRole) {
  if (settings.guildId && newRole.guild.id !== settings.guildId) return;
  if (oldRole.name === newRole.name && oldRole.permissions.bitfield === newRole.permissions.bitfield)
    return;
  await logRoleChange(newRole.client, 'Cargo atualizado', newRole, [
    { name: 'Nome', value: `\`${oldRole.name}\` → \`${newRole.name}\`` }
  ]);
}
