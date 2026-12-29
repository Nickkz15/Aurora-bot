/** Prevent duplicate auto-punish for same message id (RAM only). */

const processedMessages = new Map();
const PROCESSED_TTL = 60 * 60 * 1000;

export function markProcessed(messageId) {
  processedMessages.set(messageId, Date.now());
  if (processedMessages.size > 5000) {
    const cutoff = Date.now() - PROCESSED_TTL;
    for (const [k, t] of processedMessages) {
      if (t < cutoff) processedMessages.delete(k);
    }
  }
}

export function wasProcessed(messageId) {
  const t = processedMessages.get(messageId);
  if (!t) return false;
  if (Date.now() - t > PROCESSED_TTL) {
    processedMessages.delete(messageId);
    return false;
  }
  return true;
}
