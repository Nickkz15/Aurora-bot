/**
 * Map legal punishment labels to Discord actions.
 * Exile variants → 24h timeout + role mention in announcement.
 */

export const EXILE_DURATION_MS = 24 * 60 * 60 * 1000;
export const DISCORD_MAX_TIMEOUT_MS = 28 * 24 * 60 * 60 * 1000;

/**
 * @param {{ punishment_type?: string|null, duration_minutes?: number|null, exile_kind?: string|null, reason_short?: string }} judgment
 * @returns {{ action: 'ban'|'kick'|'timeout'|'review', durationMs?: number, announceExile?: boolean, reason: string } | null}
 */
export function mapJudgmentToAction(judgment) {
  if (!judgment || judgment.decision !== 'infraction') return null;

  const reason = String(judgment.reason_short || 'Infração às leis do servidor').slice(0, 400);
  const type = String(judgment.punishment_type || '').toLowerCase();

  if (type === 'ban') {
    return { action: 'ban', reason };
  }
  if (type === 'kick') {
    return { action: 'kick', reason };
  }
  if (type === 'exile') {
    return {
      action: 'timeout',
      durationMs: EXILE_DURATION_MS,
      announceExile: true,
      exileKind: judgment.exile_kind || null,
      reason
    };
  }
  if (type === 'timeout') {
    let minutes = Number(judgment.duration_minutes);
    if (!Number.isFinite(minutes) || minutes <= 0) {
      return { action: 'review', reason: 'Duração de timeout ausente ou inválida na lei' };
    }
    let durationMs = Math.floor(minutes * 60 * 1000);
    if (durationMs > DISCORD_MAX_TIMEOUT_MS) {
      return {
        action: 'review',
        reason: 'Pena de timeout superior a 28 dias — decisão administrativa necessária'
      };
    }
    return { action: 'timeout', durationMs, reason };
  }

  return { action: 'review', reason: 'Pena não mapeável com segurança' };
}

export function formatDurationHuman(ms) {
  if (!ms || ms <= 0) return '';
  const min = Math.round(ms / 60000);
  if (min < 60) return `${min} minuto${min === 1 ? '' : 's'}`;
  const hours = Math.round(min / 60);
  if (hours < 24) return `${hours} hora${hours === 1 ? '' : 's'}`;
  const days = Math.round(hours / 24);
  return `${days} dia${days === 1 ? '' : 's'}`;
}

export function buildPunishmentMessage({ action, durationMs, announceExile, reason, exileRoleMention }) {
  const r = reason || 'Infração às leis';
  if (action === 'ban') {
    return `Foi identificada uma infração cuja penalidade prevista é o banimento. A medida foi aplicada conforme a legislação vigente. Motivo: ${r}`;
  }
  if (action === 'kick') {
    return `Você acaba de infringir uma das leis do Exército Brasileiro. A penalidade prevista para esta infração é a expulsão do servidor. Motivo: ${r}`;
  }
  if (action === 'timeout' && announceExile) {
    const mention = exileRoleMention || '';
    return `Foi identificado o descumprimento de uma das leis do Exército Brasileiro. Seu castigo será de 1 dia, conforme a classificação da penalidade. Motivo: ${r} ${mention}`.trim();
  }
  if (action === 'timeout') {
    const human = formatDurationHuman(durationMs) || 'o período previsto';
    return `Você acaba de infringir uma das leis do Exército Brasileiro. A punição aplicada será de ${human}. Motivo: ${r}`;
  }
  return null;
}

export default { mapJudgmentToAction, formatDurationHuman, buildPunishmentMessage };
