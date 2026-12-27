/**
 * Helpers for Discord messages and text limits.
 */

export function truncate(text, max) {
  if (!text) return '';
  const s = String(text);
  if (s.length <= max) return s;
  return s.slice(0, Math.max(0, max - 1)) + '…';
}

export function splitMessage(text, max = 1900) {
  const s = String(text || '');
  if (s.length <= max) return [s];
  const parts = [];
  let remaining = s;
  while (remaining.length > max) {
    let cut = remaining.lastIndexOf('\n', max);
    if (cut < max * 0.5) cut = remaining.lastIndexOf(' ', max);
    if (cut < max * 0.5) cut = max;
    parts.push(remaining.slice(0, cut).trimEnd());
    remaining = remaining.slice(cut).trimStart();
  }
  if (remaining) parts.push(remaining);
  return parts;
}

export function stripMentionsForSafety(text) {
  // Keep user mentions as-is when intentional; this is a soft helper.
  return String(text || '');
}

export function isDuplicateContent(a, b) {
  if (!a || !b) return false;
  return String(a).trim().toLowerCase() === String(b).trim().toLowerCase();
}

/** Discord message link patterns */
export const MESSAGE_LINK_REGEX =
  /https?:\/\/(?:ptb\.|canary\.)?discord(?:app)?\.com\/channels\/(\d+)\/(\d+)\/(\d+)/gi;

export function extractMessageLinks(text) {
  const results = [];
  if (!text) return results;
  const re = new RegExp(MESSAGE_LINK_REGEX.source, 'gi');
  let m;
  while ((m = re.exec(text)) !== null) {
    results.push({
      guildId: m[1],
      channelId: m[2],
      messageId: m[3],
      raw: m[0]
    });
  }
  return results;
}
