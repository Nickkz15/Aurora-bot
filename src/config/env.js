import { createRequire } from 'module';
try { createRequire(import.meta.url)('dotenv').config(); } catch { /* optional */ }

function parseBool(value, defaultValue = false) {
  if (value === undefined || value === null || value === '') return defaultValue;
  const v = String(value).trim().toLowerCase();
  if (['1', 'true', 'yes', 'on'].includes(v)) return true;
  if (['0', 'false', 'no', 'off'].includes(v)) return false;
  return defaultValue;
}

function parseNumber(value, defaultValue) {
  const n = Number(value);
  return Number.isFinite(n) ? n : defaultValue;
}

function parseIdList(value) {
  if (!value) return [];
  return String(value)
    .split(/[,\s]+/)
    .map((s) => s.trim())
    .filter((s) => /^\d{15,20}$/.test(s));
}

export const env = {
  // Discord
  DISCORD_TOKEN: process.env.DISCORD_TOKEN || '',
  DISCORD_CLIENT_ID: process.env.DISCORD_CLIENT_ID || '',
  DISCORD_GUILD_ID: process.env.DISCORD_GUILD_ID || '',

  // AI
  AI_PROVIDER: (process.env.AI_PROVIDER || 'gemini').toLowerCase(),
  AI_FALLBACK_PROVIDER: (process.env.AI_FALLBACK_PROVIDER || 'xai').toLowerCase(),
  GEMINI_API_KEY: process.env.GEMINI_API_KEY || '',
  GEMINI_MODEL: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
  XAI_API_KEY: process.env.XAI_API_KEY || '',
  XAI_MODEL: process.env.XAI_MODEL || 'grok-3-mini',

  // Interaction
  AI_ALLOWED_CHANNEL_IDS: parseIdList(process.env.AI_ALLOWED_CHANNEL_IDS),
  AI_REPLY_MODE: (process.env.AI_REPLY_MODE || 'mention_or_reply').toLowerCase(),
  AI_ALLOW_SPONTANEOUS: parseBool(process.env.AI_ALLOW_SPONTANEOUS, false),

  AI_COOLDOWN_MS: parseNumber(process.env.AI_COOLDOWN_MS, 10000),
  AI_RATE_LIMIT_MAX: parseNumber(process.env.AI_RATE_LIMIT_MAX, 10),
  AI_RATE_LIMIT_WINDOW_MS: parseNumber(process.env.AI_RATE_LIMIT_WINDOW_MS, 300000),

  MAX_HISTORY_TURNS: parseNumber(process.env.MAX_HISTORY_TURNS, 2),
  MAX_HISTORY_TTL_MS: parseNumber(process.env.MAX_HISTORY_TTL_MS, 3600000),
  MAX_HISTORY_SESSIONS: parseNumber(process.env.MAX_HISTORY_SESSIONS, 5000),

  MAX_MESSAGE_LENGTH: parseNumber(process.env.MAX_MESSAGE_LENGTH, 1500),
  MAX_CONTEXT_CHARS: parseNumber(process.env.MAX_CONTEXT_CHARS, 6000),
  MAX_OUTPUT_TOKENS: parseNumber(process.env.MAX_OUTPUT_TOKENS, 350),
  MAX_CONCURRENT_REQUESTS: parseNumber(process.env.MAX_CONCURRENT_REQUESTS, 2),

  AI_REQUEST_TIMEOUT_MS: parseNumber(process.env.AI_REQUEST_TIMEOUT_MS, 45000),
  MAX_AI_RETRIES: parseNumber(process.env.MAX_AI_RETRIES, 1),

  // Logs
  LOG_MEMBERS_ENABLED: parseBool(process.env.LOG_MEMBERS_ENABLED, true),
  LOG_MEMBERS_CHANNEL_ID: process.env.LOG_MEMBERS_CHANNEL_ID || '',

  LOG_MESSAGES_ENABLED: parseBool(process.env.LOG_MESSAGES_ENABLED, true),
  LOG_MESSAGES_CHANNEL_ID: process.env.LOG_MESSAGES_CHANNEL_ID || '',
  LOG_MESSAGE_CONTENT: parseBool(process.env.LOG_MESSAGE_CONTENT, false),

  LOG_MODERATION_ENABLED: parseBool(process.env.LOG_MODERATION_ENABLED, true),
  LOG_MODERATION_CHANNEL_ID: process.env.LOG_MODERATION_CHANNEL_ID || '',

  LOG_SERVER_ENABLED: parseBool(process.env.LOG_SERVER_ENABLED, true),
  LOG_SERVER_CHANNEL_ID: process.env.LOG_SERVER_CHANNEL_ID || '',

  LOG_VOICE_ENABLED: parseBool(process.env.LOG_VOICE_ENABLED, false),
  LOG_VOICE_CHANNEL_ID: process.env.LOG_VOICE_CHANNEL_ID || '',

  // Welcome
  WELCOME_ENABLED: parseBool(process.env.WELCOME_ENABLED, true),
  WELCOME_CHANNEL_ID: process.env.WELCOME_CHANNEL_ID || '',


  // Moderation / Justice
  LAWS_CHANNEL_ID: process.env.LAWS_CHANNEL_ID || '1488332016553300101',
  EXILE_NOTICE_ROLE_ID: process.env.EXILE_NOTICE_ROLE_ID || '1574629452644614265',
  MODERATION_ENABLED: parseBool(process.env.MODERATION_ENABLED, true),
  MODERATION_AUTO_ACTIONS: parseBool(process.env.MODERATION_AUTO_ACTIONS, true),
  MODERATION_SCAN_MODE: (process.env.MODERATION_SCAN_MODE || 'hybrid').toLowerCase(),
  MODERATION_CONFIDENCE_THRESHOLD: parseNumber(process.env.MODERATION_CONFIDENCE_THRESHOLD, 0.95),
  MODERATION_LOG_CHANNEL_ID: process.env.MODERATION_LOG_CHANNEL_ID || '',
  MODERATION_ANNOUNCEMENT_CHANNEL_ID: process.env.MODERATION_ANNOUNCEMENT_CHANNEL_ID || '',
  MODERATION_MONITORED_CHANNEL_IDS: parseIdList(process.env.MODERATION_MONITORED_CHANNEL_IDS),
  REINVITE_CHANNEL_ID: process.env.REINVITE_CHANNEL_ID || '',
  MODERATION_CONTEXT_MESSAGES: parseNumber(process.env.MODERATION_CONTEXT_MESSAGES, 3),
  MODERATION_LAWS_CACHE_TTL_MS: parseNumber(process.env.MODERATION_LAWS_CACHE_TTL_MS, 300000),
  MODERATION_MAX_QUEUE: parseNumber(process.env.MODERATION_MAX_QUEUE, 10),

  // Reports
  REPORT_CHANNEL_ID: process.env.REPORT_CHANNEL_ID || '',

  // General
  NODE_ENV: process.env.NODE_ENV || 'production',
  LOG_LEVEL: (process.env.LOG_LEVEL || 'info').toLowerCase()
};

/**
 * Validate critical configuration at startup.
 * Throws with clear messages when required values are missing/invalid.
 */
export function validateEnv() {
  const errors = [];

  if (!env.DISCORD_TOKEN) {
    errors.push('DISCORD_TOKEN is required.');
  }
  if (!env.DISCORD_CLIENT_ID) {
    errors.push('DISCORD_CLIENT_ID is required for slash command deployment.');
  }
  if (!env.DISCORD_GUILD_ID) {
    errors.push('DISCORD_GUILD_ID is required (bot is designed for a single guild).');
  }

  const hasGemini = Boolean(env.GEMINI_API_KEY);
  const hasXai = Boolean(env.XAI_API_KEY);

  if (!hasGemini && !hasXai) {
    errors.push('At least one AI provider key is required (GEMINI_API_KEY or XAI_API_KEY).');
  }

  if (env.AI_PROVIDER === 'gemini' && !hasGemini && hasXai) {
    // Will fall back at runtime; warn only.
  }
  if (env.AI_PROVIDER === 'xai' && !hasXai && hasGemini) {
    // Will fall back at runtime; warn only.
  }

  const validModes = ['mention', 'mention_or_reply', 'spontaneous'];
  if (!validModes.includes(env.AI_REPLY_MODE) && !env.AI_ALLOW_SPONTANEOUS) {
    // AI_REPLY_MODE=spontaneous is alternative to AI_ALLOW_SPONTANEOUS
  }

  if (errors.length) {
    const msg = `Configuration errors:\n- ${errors.join('\n- ')}`;
    throw new Error(msg);
  }
}

export default env;
