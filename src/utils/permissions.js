import { PermissionFlagsBits } from 'discord.js';

export function isGuildAdmin(member) {
  if (!member) return false;
  return (
    member.permissions.has(PermissionFlagsBits.Administrator) ||
    member.permissions.has(PermissionFlagsBits.ManageGuild)
  );
}

export function canViewChannel(channel, me) {
  if (!channel || !me) return false;
  try {
    const perms = channel.permissionsFor(me);
    return perms?.has(PermissionFlagsBits.ViewChannel) ?? false;
  } catch {
    return false;
  }
}

export function canSend(channel, me) {
  if (!channel || !me) return false;
  try {
    const perms = channel.permissionsFor(me);
    return (
      (perms?.has(PermissionFlagsBits.ViewChannel) &&
        perms?.has(PermissionFlagsBits.SendMessages)) ??
      false
    );
  } catch {
    return false;
  }
}
