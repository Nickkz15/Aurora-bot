import { settings } from '../../config/settings.js';
import { logger } from '../../utils/logger.js';
import { lawsCache } from './lawsCache.js';
import { judgeMessage } from './judge.js';
import { applyAutomaticPunishment, wasProcessed } from './executor.js';

const mod = settings.moderation || {};
const skippedChannels = new Set([
  mod.logChannelId, mod.announcementChannelId, settings.reportChannelId,
  settings.welcome?.channelId, settings.logs?.members?.channelId,
  settings.logs?.messages?.channelId, settings.logs?.moderation?.channelId,
  settings.logs?.server?.channelId, settings.logs?.voice?.channelId
].filter(Boolean));

function isMonitoredChannel(channelId) {
  if (channelId === mod.lawsChannelId || skippedChannels.has(channelId)) return false;
  const list = mod.monitoredChannelIds || [];
  return list.length === 0 || list.includes(channelId);
}

/** Local triage runs before the legal AI judge; normal chat uses no moderation tokens. */
export async function scanMessageForInfractions(client, message, isEdit = false) {
  try {
    if (!mod.enabled || !message.guild) return;
    if (settings.guildId && message.guildId !== settings.guildId) return;

    // Ingest official laws even when staff publish through a bot or webhook.
    if (message.channelId === mod.lawsChannelId) {
      await lawsCache.handleLawsChannelEvent(client, message);
      return;
    }

    if (message.author?.bot || message.author?.id === client.user?.id) return;
    if (!message.content?.trim() || !isMonitoredChannel(message.channelId)) return;
    if (wasProcessed(message.id) && !isEdit) return;

    const judgment = await judgeMessage(client, message);
    if (!judgment || judgment.decision === 'none') return;

    if (judgment.decision === 'review' || !mod.autoActions) {
      const { sendModLog } = await import('./executor.js');
      await sendModLog(client, {
        title: judgment.decision === 'review' ? 'Caso para revisão humana' : 'Infração (auto off)',
        fields: [
          { name: 'Alvo', value: (message.author.tag || message.author.username) + ' (' + message.author.id + ')', inline: true },
          { name: 'Canal', value: '<#' + message.channelId + '>', inline: true },
          { name: 'Decisão', value: judgment.decision, inline: true },
          { name: 'Confiança', value: String(judgment.confidence), inline: true },
          { name: 'Evidência', value: (judgment.evidence || '—').slice(0, 400) },
          { name: 'Motivo', value: (judgment.reason_short || '—').slice(0, 300) },
          { name: 'Mensagem', value: (message.content || '').slice(0, 400) }
        ]
      });
      return;
    }

    if (judgment.decision === 'infraction') {
      await applyAutomaticPunishment(client, message, judgment);
    }
  } catch (error) {
    logger.error('scan_message_error', { error: error.message });
  }
}

export default { scanMessageForInfractions };
