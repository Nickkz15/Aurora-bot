import { settings } from '../config/settings.js';
import { logger } from '../utils/logger.js';

/**
 * In-RAM conversation memory.
 * Each session key: guildId:channelId:userId
 * Stores only the last N complete turns (user + assistant).
 * No disk, no DB, no permanent history.
 */

function sessionKey(guildId, channelId, userId) {
  return `${guildId}:${channelId}:${userId}`;
}

class ConversationMemory {
  constructor(options = {}) {
    this.maxTurns = options.maxTurns ?? settings.maxHistoryTurns ?? 2;
    this.ttlMs = options.ttlMs ?? settings.maxHistoryTtlMs ?? 3600000;
    this.maxSessions = options.maxSessions ?? settings.maxHistorySessions ?? 5000;
    /** @type {Map<string, { turns: Array<{role:string,content:string}>, updatedAt: number }>} */
    this.sessions = new Map();
  }

  getHistory(guildId, channelId, userId) {
    this._maybeCleanup();
    const key = sessionKey(guildId, channelId, userId);
    const entry = this.sessions.get(key);
    if (!entry) return [];
    if (Date.now() - entry.updatedAt > this.ttlMs) {
      this.sessions.delete(key);
      return [];
    }
    return entry.turns.slice();
  }

  /**
   * Append one complete interaction (user message + assistant reply).
   * Keeps only the last maxTurns interactions (2 messages each).
   */
  addTurn(guildId, channelId, userId, userContent, assistantContent) {
    const key = sessionKey(guildId, channelId, userId);
    let entry = this.sessions.get(key);
    if (!entry) {
      entry = { turns: [], updatedAt: Date.now() };
      this.sessions.set(key, entry);
    }
    entry.turns.push(
      { role: 'user', content: String(userContent || '').slice(0, 4000) },
      { role: 'assistant', content: String(assistantContent || '').slice(0, 4000) }
    );
    // maxTurns interactions => maxTurns * 2 messages
    const maxMessages = this.maxTurns * 2;
    if (entry.turns.length > maxMessages) {
      entry.turns = entry.turns.slice(-maxMessages);
    }
    entry.updatedAt = Date.now();
    this._enforceSessionLimit();
  }

  clearSession(guildId, channelId, userId) {
    this.sessions.delete(sessionKey(guildId, channelId, userId));
  }

  size() {
    return this.sessions.size;
  }

  _maybeCleanup() {
    const now = Date.now();
    for (const [key, entry] of this.sessions) {
      if (now - entry.updatedAt > this.ttlMs) {
        this.sessions.delete(key);
      }
    }
  }

  _enforceSessionLimit() {
    if (this.sessions.size <= this.maxSessions) return;
    // Remove oldest sessions
    const entries = [...this.sessions.entries()].sort(
      (a, b) => a[1].updatedAt - b[1].updatedAt
    );
    const toRemove = entries.length - this.maxSessions;
    for (let i = 0; i < toRemove; i++) {
      this.sessions.delete(entries[i][0]);
    }
    logger.debug('conversationMemory pruned sessions', {
      removed: toRemove,
      size: this.sessions.size
    });
  }
}

export const conversationMemory = new ConversationMemory();
export { ConversationMemory, sessionKey };
export default conversationMemory;
