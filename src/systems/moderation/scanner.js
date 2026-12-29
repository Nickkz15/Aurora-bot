import { settings } from '../../config/settings.js';
import { logger } from '../../utils/logger.js';
import { lawsCache } from './lawsCache.js';
import { judgeMessage } from './judge.js';
import { applyAutomaticPunishment, wasProcessed } from './executor.js';

function isMonitoredChannel(channelId) {
  const mod = settings.moderation || {};
  if (channelId === mod.lawsChannelId) return false;
  // skip log / report / welcome channels
  const skip = new Set(
    [
      mod.logChannelId,
      mod.announcementChannelId,
      settings.reportChannelId,
      settings.welcome?.channelId,
      settings.logs?.members?.channelId,
      settings.logs?.messages?.channelId,
      settings.logs?.moderation?.channelId,
      settings.logs?.server?.channelId,
      settings.logs?.voice?.channelId
    ].filter(Boolean)
  );
  if (skip.has(channelId)) return false;

  const list = mod.monitoredChannelIds || [];
  if (list.length === 0) return true;
  return list.includes(channelId);
}

/**
 * Message create/update entry for auto-moderation.
 * Never throws into conversation flow.
 */
export async function scanMessageForInfractions(client, message, isEdit = false) {
  try {
    const mod = settings.moderation || {};
    if (!mod.enabled) return;

    if (!message.guild) return;
    if (settings.guildId && message.guildId !== settings.guildId) return;

    // Law-channel updates must be ingested even when staff publish them through a bot/webhook.
    if (message.channelId === mod.lawsChannelId) {
      await lawsCache.handleLawsChannelEvent(client, message);
      return;
    }

    if (message.author?.bot) return;
    if (message.author?.id === client.user?.id) return;
    if (!message.content?.trim()) return;
    if (wasProcessed(message.id) && !isEdit) return;

    if (!isMonitoredChannel(message.channelId)) return;

    // Light recent context (last N messages) — optional, best-effort
    let recentContext = '';
    const n = mod.contextMessages || 0;
    if (n > 0 && message.channel?.messages) {
      try {
        const recent = await message.channel.messages.fetch({ limit: Math.min(n + 1, 10) });
        recentContext = [...recent.values()]
          .filter((m) => m.id !== message.id)
          .reverse()
          .map((m) => `${m.author?.username}: ${(m.content || '').slice(0, 200)}`)
          .join('\n')
          .slice(0, 1200);
      } catch {
        /* ignore */
      }
    }

    const judgment = await judgeMessage(client, message, { recentContext });
    if (!judgment) return;

    if (judgment.decision === 'none') return;

    if (judgment.decision === 'review' || !mod.autoActions) {
      // Log review without punishing — executor handles incomplete cases too
      const { sendModLog } = await import('./executor.js');
      await sendModLog(client, {
        title: judgment.decision === 'review' ? 'Caso para revisão humana' : 'Infração (auto off)',
        fields: [
          {
            name: 'Alvo',
            value: `${message.author.tag} (\`${message.author.id}\`)`,
            inline: true
          },
          { name: 'Canal', value: `<#${message.channelId}>`, inline: true },
          { name: 'Decisão', value: judgment.decision, inline: true },
          { name: 'Confiança', value: String(judgment.confidence), inline: true },
          { name: 'Evidência', value: (judgment.evidence || '—').slice(0, 400) },
          { name: 'Motivo', value: (judgment.reason_short || '—').slice(0, 300) },
          {
            name: 'Mensagem',
            value: (message.content || '').slice(0, 400)
          }
        ]
      });
      return;
    }

    if (judgment.decision === 'infraction') {
      await applyAutomaticPunishment(client, message, judgment);
    }
  } catch (err) {
    logger.error('scan_message_error', { error: err.message });
  }
}

export default { scanMessageForInfractions };
