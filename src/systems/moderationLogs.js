import { AuditLogEvent, Colors } from 'discord.js';
import { settings } from '../config/settings.js';
import { logEmbed } from '../utils/embeds.js';
import { truncate } from '../utils/messageUtils.js';
import { logger } from '../utils/logger.js';

async function sendLog(client, channelId, embed) {
  if (!channelId) return;
  try {
    const ch = await client.channels.fetch(channelId).catch(() => null);
    if (!ch?.isTextBased?.()) return;
    await ch.send({ embeds: [embed] });
  } catch (err) {
    logger.warn('log_send_failed', { channelId, error: err.message });
  }
}

async function findExecutor(guild, type, targetId, maxAgeMs = 15000) {
  try {
    const logs = await guild.fetchAuditLogs({ type, limit: 6 });
    const entry = logs.entries.find((e) => {
      if (targetId && e.target?.id !== targetId) return false;
      return Date.now() - e.createdTimestamp < maxAgeMs;
    });
    return entry?.executor || null;
  } catch {
    return null;
  }
}

export async function logMemberJoin(client, member) {
  if (!settings.logs.members.enabled) return;
  const embed = logEmbed({
    title: 'Membro entrou',
    color: Colors.Green,
    fields: [
      { name: 'Usuário', value: `${member.user.tag} (\`${member.id}\`)`, inline: true },
      { name: 'Conta criada', value: `<t:${Math.floor(member.user.createdTimestamp / 1000)}:R>`, inline: true }
    ]
  });
  await sendLog(client, settings.logs.members.channelId, embed);
}

export async function logMemberLeave(client, member) {
  if (!settings.logs.members.enabled) return;
  const embed = logEmbed({
    title: 'Membro saiu',
    color: Colors.Orange,
    fields: [
      { name: 'Usuário', value: `${member.user?.tag || 'desconhecido'} (\`${member.id}\`)`, inline: true }
    ]
  });
  await sendLog(client, settings.logs.members.channelId, embed);
}

export async function logMemberUpdate(client, oldMember, newMember) {
  if (!settings.logs.members.enabled) return;
  const fields = [];

  if (oldMember.nickname !== newMember.nickname) {
    fields.push({
      name: 'Apelido',
      value: `\`${oldMember.nickname || 'nenhum'}\` → \`${newMember.nickname || 'nenhum'}\``
    });
  }

  const oldRoles = new Set(oldMember.roles.cache.keys());
  const newRoles = new Set(newMember.roles.cache.keys());
  const added = [...newRoles].filter((id) => !oldRoles.has(id) && id !== newMember.guild.id);
  const removed = [...oldRoles].filter((id) => !newRoles.has(id) && id !== newMember.guild.id);
  if (added.length) {
    fields.push({ name: 'Cargos adicionados', value: added.map((id) => `<@&${id}>`).join(', ').slice(0, 1000) });
  }
  if (removed.length) {
    fields.push({ name: 'Cargos removidos', value: removed.map((id) => `<@&${id}>`).join(', ').slice(0, 1000) });
  }

  if (!fields.length) return;

  fields.unshift({
    name: 'Usuário',
    value: `${newMember.user.tag} (\`${newMember.id}\`)`,
    inline: true
  });

  const embed = logEmbed({
    title: 'Membro atualizado',
    color: Colors.Blue,
    fields
  });
  await sendLog(client, settings.logs.members.channelId, embed);
}

export async function logMessageDelete(client, message) {
  if (!settings.logs.messages.enabled) return;
  if (!message.guild) return;

  const fields = [
    { name: 'Canal', value: `<#${message.channelId}>`, inline: true },
    {
      name: 'Autor',
      value: message.author ? `${message.author.tag} (\`${message.author.id}\`)` : 'desconhecido',
      inline: true
    }
  ];

  if (settings.logs.messages.includeContent && message.content) {
    fields.push({ name: 'Conteúdo', value: truncate(message.content, 1000) || '(vazio)' });
  } else {
    fields.push({ name: 'Conteúdo', value: '(conteúdo desabilitado nas configurações)' });
  }

  const embed = logEmbed({
    title: 'Mensagem excluída',
    color: Colors.Red,
    fields
  });
  await sendLog(client, settings.logs.messages.channelId, embed);
}

export async function logMessageUpdate(client, oldMessage, newMessage) {
  if (!settings.logs.messages.enabled) return;
  if (!newMessage.guild) return;
  if (oldMessage.content === newMessage.content) return;

  const fields = [
    { name: 'Canal', value: `<#${newMessage.channelId}>`, inline: true },
    {
      name: 'Autor',
      value: newMessage.author
        ? `${newMessage.author.tag} (\`${newMessage.author.id}\`)`
        : 'desconhecido',
      inline: true
    },
    {
      name: 'Link',
      value: newMessage.url || `(id ${newMessage.id})`
    }
  ];

  if (settings.logs.messages.includeContent) {
    fields.push({
      name: 'Antes',
      value: truncate(oldMessage.content || '(vazio)', 500)
    });
    fields.push({
      name: 'Depois',
      value: truncate(newMessage.content || '(vazio)', 500)
    });
  } else {
    fields.push({ name: 'Conteúdo', value: '(conteúdo desabilitado nas configurações)' });
  }

  const embed = logEmbed({
    title: 'Mensagem editada',
    color: Colors.Yellow,
    fields
  });
  await sendLog(client, settings.logs.messages.channelId, embed);
}

export async function logModerationAction(client, guild, actionLabel, target, extraFields = []) {
  if (!settings.logs.moderation.enabled) return;

  let executor = null;
  const typeMap = {
    Ban: AuditLogEvent.MemberBanAdd,
    Unban: AuditLogEvent.MemberBanRemove,
    Kick: AuditLogEvent.MemberKick,
    Timeout: AuditLogEvent.MemberUpdate
  };
  const auditType = typeMap[actionLabel];
  if (auditType && target?.id) {
    executor = await findExecutor(guild, auditType, target.id);
  }

  const fields = [
    {
      name: 'Alvo',
      value: target ? `${target.tag || target.user?.tag || target.id} (\`${target.id}\`)` : 'desconhecido',
      inline: true
    },
    {
      name: 'Responsável',
      value: executor ? `${executor.tag} (\`${executor.id}\`)` : 'Não foi possível determinar',
      inline: true
    },
    ...extraFields
  ];

  const embed = logEmbed({
    title: `Moderação: ${actionLabel}`,
    color: Colors.DarkRed,
    fields
  });
  await sendLog(client, settings.logs.moderation.channelId, embed);
}

export async function logChannelChange(client, title, channel, details = []) {
  if (!settings.logs.server.enabled) return;
  const fields = [
    { name: 'Canal', value: `${channel.name || '?'} (\`${channel.id}\`)`, inline: true },
    ...details
  ];
  const embed = logEmbed({ title, color: Colors.Purple, fields });
  await sendLog(client, settings.logs.server.channelId, embed);
}

export async function logRoleChange(client, title, role, details = []) {
  if (!settings.logs.server.enabled) return;
  const fields = [
    { name: 'Cargo', value: `${role.name} (\`${role.id}\`)`, inline: true },
    ...details
  ];
  const embed = logEmbed({ title, color: Colors.Purple, fields });
  await sendLog(client, settings.logs.server.channelId, embed);
}

export async function logInvite(client, title, invite) {
  if (!settings.logs.server.enabled) return;
  const fields = [
    { name: 'Código', value: invite.code || '?', inline: true },
    {
      name: 'Criador',
      value: invite.inviter ? `${invite.inviter.tag}` : 'desconhecido',
      inline: true
    },
    { name: 'Canal', value: invite.channel ? `<#${invite.channelId}>` : '?', inline: true }
  ];
  const embed = logEmbed({ title, color: Colors.Aqua, fields });
  await sendLog(client, settings.logs.server.channelId, embed);
}

export async function logVoice(client, oldState, newState) {
  if (!settings.logs.voice.enabled) return;
  const member = newState.member || oldState.member;
  if (!member) return;

  let title = null;
  let desc = null;
  if (!oldState.channelId && newState.channelId) {
    title = 'Entrou em voz';
    desc = `<#${newState.channelId}>`;
  } else if (oldState.channelId && !newState.channelId) {
    title = 'Saiu de voz';
    desc = `<#${oldState.channelId}>`;
  } else if (oldState.channelId !== newState.channelId) {
    title = 'Moveu de canal de voz';
    desc = `<#${oldState.channelId}> → <#${newState.channelId}>`;
  }
  if (!title) return;

  const embed = logEmbed({
    title,
    color: Colors.DarkBlue,
    fields: [
      { name: 'Usuário', value: `${member.user.tag} (\`${member.id}\`)`, inline: true },
      { name: 'Detalhe', value: desc, inline: true }
    ]
  });
  await sendLog(client, settings.logs.voice.channelId, embed);
}

export function getLogsStatus() {
  const L = settings.logs;
  return {
    members: { enabled: L.members.enabled, channelId: L.members.channelId || null },
    messages: {
      enabled: L.messages.enabled,
      channelId: L.messages.channelId || null,
      includeContent: L.messages.includeContent
    },
    moderation: { enabled: L.moderation.enabled, channelId: L.moderation.channelId || null },
    server: { enabled: L.server.enabled, channelId: L.server.channelId || null },
    voice: { enabled: L.voice.enabled, channelId: L.voice.channelId || null }
  };
}
