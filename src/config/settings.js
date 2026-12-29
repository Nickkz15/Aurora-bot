import { env } from './env.js';

export const settings = {
  replyMode: env.AI_REPLY_MODE,
  allowSpontaneous: env.AI_ALLOW_SPONTANEOUS || env.AI_REPLY_MODE === 'spontaneous',
  allowedChannels: new Set(env.AI_ALLOWED_CHANNEL_IDS),

  cooldownMs: env.AI_COOLDOWN_MS,
  rateLimitMax: env.AI_RATE_LIMIT_MAX,
  rateLimitWindowMs: env.AI_RATE_LIMIT_WINDOW_MS,

  maxHistoryTurns: env.MAX_HISTORY_TURNS,
  maxHistoryTtlMs: env.MAX_HISTORY_TTL_MS,
  maxHistorySessions: env.MAX_HISTORY_SESSIONS,

  maxMessageLength: env.MAX_MESSAGE_LENGTH,
  maxContextChars: env.MAX_CONTEXT_CHARS,
  maxOutputTokens: env.MAX_OUTPUT_TOKENS,
  maxConcurrentRequests: env.MAX_CONCURRENT_REQUESTS,

  aiTimeoutMs: env.AI_REQUEST_TIMEOUT_MS,
  maxAiRetries: env.MAX_AI_RETRIES,

  aiProvider: env.AI_PROVIDER,
  aiFallbackProvider: env.AI_FALLBACK_PROVIDER,
  geminiModel: env.GEMINI_MODEL,
  xaiModel: env.XAI_MODEL,

  logs: {
    members: {
      enabled: env.LOG_MEMBERS_ENABLED,
      channelId: env.LOG_MEMBERS_CHANNEL_ID
    },
    messages: {
      enabled: env.LOG_MESSAGES_ENABLED,
      channelId: env.LOG_MESSAGES_CHANNEL_ID,
      includeContent: env.LOG_MESSAGE_CONTENT
    },
    moderation: {
      enabled: env.LOG_MODERATION_ENABLED,
      channelId: env.LOG_MODERATION_CHANNEL_ID
    },
    server: {
      enabled: env.LOG_SERVER_ENABLED,
      channelId: env.LOG_SERVER_CHANNEL_ID
    },
    voice: {
      enabled: env.LOG_VOICE_ENABLED,
      channelId: env.LOG_VOICE_CHANNEL_ID
    }
  },

  moderation: {
    enabled: env.MODERATION_ENABLED,
    autoActions: env.MODERATION_AUTO_ACTIONS,
    scanMode: env.MODERATION_SCAN_MODE,
    confidenceThreshold: env.MODERATION_CONFIDENCE_THRESHOLD,
    lawsChannelId: env.LAWS_CHANNEL_ID,
    exileNoticeRoleId: env.EXILE_NOTICE_ROLE_ID,
    logChannelId: env.MODERATION_LOG_CHANNEL_ID,
    announcementChannelId: env.MODERATION_ANNOUNCEMENT_CHANNEL_ID,
    monitoredChannelIds: env.MODERATION_MONITORED_CHANNEL_IDS,
    reinviteChannelId: env.REINVITE_CHANNEL_ID,
    contextMessages: env.MODERATION_CONTEXT_MESSAGES,
    lawsCacheTtlMs: env.MODERATION_LAWS_CACHE_TTL_MS,
    maxQueue: env.MODERATION_MAX_QUEUE
  },

  welcome: {
    enabled: env.WELCOME_ENABLED,
    channelId: env.WELCOME_CHANNEL_ID
  },

  reportChannelId: env.REPORT_CHANNEL_ID,
  guildId: env.DISCORD_GUILD_ID
};

export default settings;
