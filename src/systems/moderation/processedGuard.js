/** Prevent duplicate automatic punishments for the same message id (RAM only). */

const processedMessages = new Map();
const PROCESSED_TTL = 60 * 60 * 1000;

export function markProcessed(messageId) {
  processedMessages.set(messageId, Date.now());
  if (processedMessages.size > 5000) {
    const cutoff = Date.now() - PROCESSED_TTL;
    for (const [key, timestamp] of processedMessages) {
      if (timestamp < cutoff) processedMessages.delete(key);
    }
  }
}

export function unmarkProcessed(messageId) {
  processedMessages.delete(messageId);
}

export function wasProcessed(messageId) {
  const timestamp = processedMessages.get(messageId);
  if (!timestamp) return false;
  if (Date.now() - timestamp > PROCESSED_TTL) {
    processedMessages.delete(messageId);
    return false;
  }
  return true;
}
