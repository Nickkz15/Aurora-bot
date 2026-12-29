import { PermissionFlagsBits, EmbedBuilder, Colors } from 'discord.js';
import { settings } from '../../config/settings.js';
import { logger } from '../../utils/logger.js';
import {
  mapJudgmentToAction,
  buildPunishmentMessage,
  formatDurationHuman
} from './punishmentMap.js';
import { markProcessed, unmarkProcessed, wasProcessed } from './processedGuard.js';


function botCanModerate(guild, targetMember, me) {
  if (!me || !targetMember) return { ok: false, reason: 'membro ou bot ausente' };
  if (targetMember.id === guild.ownerId) return { ok: false, reason: 'dono do servidor' };
  if (targetMember.permissions?.has(PermissionFlagsBits.Administrator)) {
    return { ok: false, reason: 'alvo com Administrator' };
  }
  if (targetMember.id === me.id) return { ok: false, reason: 'não pode moderar a si mesma' };
  const myPos = me.roles.highest?.position ?? 0;
  const theirPos = targetMember.roles.highest?.position ?? 0;
  if (theirPos >= myPos) return { ok: false, reason: 'hierarquia de cargos insuficiente' };
  return { ok: true };
}

async function sendModLog(client, fields) {
  const channelId =
    settings.moderation?.logChannelId || settings.logs?.moderation?.channelId || '';
  if (!channelId) return;
  try {
    const ch = await client.channels.fetch(channelId).catch(() => null);
    if (!ch?.isTextBased?.()) return;
    const embed = new EmbedBuilder()
      .setColor(fields.color || Colors.DarkRed)
      .setTitle(fields.title || 'Moderação')
      .addFields(...(fields.fields || []))
      .setTimestamp();
    await ch.send({ embeds: [embed] });
  } catch (err) {
    logger.warn('mod_log_failed', { error: err.message });
  }
}

async function announce(client, guild, content, allowedMentions) {
  const channelId = settings.moderation?.announcementChannelId;
  if (!channelId) return;
  try {
    const ch = await client.channels.fetch(channelId).catch(() => null);
    if (!ch?.isTextBased?.()) return;
    await ch.send({ content, allowedMentions });
  } catch (err) {
    logger.warn('mod_announce_failed', { error: err.message });
  }
}

/**
 * Apply automatic punishment from judgment.
 */
export async function applyAutomaticPunishment(client, message, judgment) {
  const mod = settings.moderation || {};
  if (!mod.enabled || !mod.autoActions) return { applied: false, reason: 'auto desativado' };
  if (!judgment || judgment.decision !== 'infraction') {
    return { applied: false, reason: 'não é infração' };
  }

  const threshold = mod.confidenceThreshold ?? 0.95;
  if ((judgment.confidence || 0) < threshold) {
    await sendModLog(client, {
      title: 'Revisão humana (confiança baixa)',
      fields: logFields(message, judgment, null, 'review')
    });
    return { applied: false, reason: 'confiança abaixo do limiar' };
  }

  if (!judgment.evidence || !judgment.punishment_type) {
    await sendModLog(client, {
      title: 'Revisão humana (evidência/pena incompleta)',
      fields: logFields(message, judgment, null, 'review')
    });
    return { applied: false, reason: 'evidência ou pena incompleta' };
  }

  if (wasProcessed(message.id)) {
    return { applied: false, reason: 'já processado' };
  }

  const mapped = mapJudgmentToAction(judgment);
  if (!mapped || mapped.action === 'review') {
    await sendModLog(client, {
      title: 'Revisão humana (pena ambígua)',
      fields: logFields(message, judgment, mapped, 'review')
    });
    return { applied: false, reason: mapped?.reason || 'review' };
  }

  const guild = message.guild;
  if (!guild) return { applied: false, reason: 'sem guild' };

  let member = message.member;
  if (!member) {
    member = await guild.members.fetch(message.author.id).catch(() => null);
  }
  const me = guild.members.me || (await guild.members.fetchMe().catch(() => null));
  const hierarchy = botCanModerate(guild, member, me);
  if (!hierarchy.ok) {
    await sendModLog(client, {
      title: 'Revisão humana (não moderável)',
      fields: logFields(message, judgment, mapped, hierarchy.reason)
    });
    return { applied: false, reason: hierarchy.reason };
  }

  const auditReason = `[Aurora auto] ${mapped.reason}`.slice(0, 500);
  let result = { applied: false };

  // Re-check and claim synchronously to prevent duplicate create/update handlers racing.
  if (wasProcessed(message.id)) {
    return { applied: false, reason: 'já processado' };
  }
  markProcessed(message.id);
  try {
    if (mapped.action === 'ban') {
      if (!me.permissions.has(PermissionFlagsBits.BanMembers)) {
        throw new Error('Bot sem permissão Ban Members');
      }
      await guild.members.ban(message.author.id, { reason: auditReason, deleteMessageSeconds: 0 });
      result = { applied: true, action: 'ban' };
    } else if (mapped.action === 'kick') {
      if (!me.permissions.has(PermissionFlagsBits.KickMembers)) {
        throw new Error('Bot sem permissão Kick Members');
      }
      await member.kick(auditReason);
      result = { applied: true, action: 'kick' };
    } else if (mapped.action === 'timeout') {
      if (!me.permissions.has(PermissionFlagsBits.ModerateMembers)) {
        throw new Error('Bot sem permissão Moderate Members');
      }
      await member.timeout(mapped.durationMs, auditReason);
      result = {
        applied: true,
        action: 'timeout',
        durationMs: mapped.durationMs,
        announceExile: mapped.announceExile
      };
    }
  } catch (err) {
    unmarkProcessed(message.id);
    logger.error('auto_punish_failed', { error: err.message });
    await sendModLog(client, {
      title: 'Falha ao aplicar punição automática',
      color: Colors.Orange,
      fields: [
        ...logFields(message, judgment, mapped, 'error'),
        { name: 'Erro', value: err.message.slice(0, 500) }
      ]
    });
    return { applied: false, reason: err.message };
  }

  const exileRole = settings.moderation?.exileNoticeRoleId
    ? `<@&${settings.moderation.exileNoticeRoleId}>`
    : '';
  const announceText = buildPunishmentMessage({
    action: mapped.action,
    durationMs: mapped.durationMs,
    announceExile: mapped.announceExile,
    reason: mapped.reason,
    exileRoleMention: mapped.announceExile ? exileRole : ''
  });

  if (announceText) {
    // A member removed by kick/ban may no longer be able to read the channel announcement.
    if (mapped.action === 'ban' || mapped.action === 'kick') {
      await message.author.send({ content: announceText }).catch(() => null);
    }

    const allowedMentions = {
      users: [message.author.id],
      roles: mapped.announceExile && settings.moderation?.exileNoticeRoleId
        ? [settings.moderation.exileNoticeRoleId]
        : []
    };
    // Prefer reply in channel if possible, else announcement channel
    try {
      if (message.channel?.isTextBased?.()) {
        await message.channel.send({
          content: `${message.author} ${announceText}`,
          allowedMentions
        });
      } else {
        await announce(client, guild, `${message.author} ${announceText}`, allowedMentions);
      }
    } catch {
      await announce(client, guild, `${message.author} ${announceText}`, allowedMentions);
    }
  }

  await sendModLog(client, {
    title: 'Punição automática aplicada',
    color: Colors.Red,
    fields: logFields(message, judgment, mapped, 'ok')
  });

  return result;
}

function logFields(message, judgment, mapped, status) {
  return [
    {
      name: 'Alvo',
      value: `${message.author?.tag || '?'} (\`${message.author?.id}\`)`,
      inline: true
    },
    { name: 'Canal', value: `<#${message.channelId}>`, inline: true },
    { name: 'Origem', value: 'automática', inline: true },
    { name: 'Decisão', value: judgment?.decision || '—', inline: true },
    {
      name: 'Confiança',
      value: String(judgment?.confidence ?? '—'),
      inline: true
    },
    { name: 'Status', value: String(status), inline: true },
    {
      name: 'Evidência',
      value: (judgment?.evidence || '—').slice(0, 500)
    },
    {
      name: 'Lei',
      value: judgment?.law_excerpt
        ? `${judgment.law_excerpt.slice(0, 300)}${judgment.law_message_id ? ` (msg ${judgment.law_message_id})` : ''}`
        : '—'
    },
    {
      name: 'Pena',
      value: mapped
        ? `${mapped.action}${mapped.durationMs ? ` ${formatDurationHuman(mapped.durationMs)}` : ''}`
        : judgment?.punishment_type || '—'
    },
    { name: 'Motivo', value: (judgment?.reason_short || mapped?.reason || '—').slice(0, 300) }
  ];
}

export async function logManualAction(client, {
  executor,
  target,
  action,
  reason,
  durationMs,
  success,
  error
}) {
  await sendModLog(client, {
    title: success ? `Comando: ${action}` : `Falha comando: ${action}`,
    color: success ? Colors.DarkGreen : Colors.Orange,
    fields: [
      {
        name: 'Executor',
        value: executor ? `${executor.tag} (\`${executor.id}\`)` : '—',
        inline: true
      },
      {
        name: 'Alvo',
        value: target ? `${target.tag || target.id} (\`${target.id}\`)` : '—',
        inline: true
      },
      { name: 'Origem', value: 'comando administrativo', inline: true },
      {
        name: 'Duração',
        value: durationMs ? formatDurationHuman(durationMs) : '—',
        inline: true
      },
      { name: 'Motivo', value: (reason || '—').slice(0, 400) },
      ...(error ? [{ name: 'Erro', value: String(error).slice(0, 400) }] : [])
    ]
  });
}

export { botCanModerate, sendModLog, wasProcessed, markProcessed };
export default { applyAutomaticPunishment, wasProcessed, logManualAction };
