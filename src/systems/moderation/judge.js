import { GoogleGenAI } from '@google/genai';
import { env } from '../../config/env.js';
import { settings } from '../../config/settings.js';
import { logger } from '../../utils/logger.js';
import { ConcurrentLimiter } from '../../utils/rateLimit.js';
import {
  MODERATION_SYSTEM_PROMPT,
  buildModerationUserPayload
} from './moderationPrompt.js';
import { localHeuristicCheck } from './localHeuristics.js';
import { lawsCache } from './lawsCache.js';
import { validateLawBackedJudgment } from './lawValidation.js';

const gemini = env.GEMINI_API_KEY ? new GoogleGenAI({ apiKey: env.GEMINI_API_KEY }) : null;
const limiter = new ConcurrentLimiter(settings.moderation?.maxQueue || 10);

function withTimeout(promise, ms) {
  if (!ms || ms <= 0) return promise;
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => {
      const error = new Error('moderation_timeout');
      error.name = 'AbortError';
      reject(error);
    }, ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

function extractJson(text) {
  if (!text) return null;
  const raw = String(text).trim();
  const fence = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const body = fence ? fence[1].trim() : raw;
  const start = body.indexOf('{');
  const end = body.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(body.slice(start, end + 1));
  } catch {
    return null;
  }
}

function normalizeJudgment(object, source = 'ai') {
  if (!object || typeof object !== 'object') return null;
  const decision = String(object.decision || 'review').toLowerCase();
  const allowed = ['infraction', 'none', 'review'];
  return {
    decision: allowed.includes(decision) ? decision : 'review',
    confidence: Math.min(1, Math.max(0, Number(object.confidence) || 0)),
    evidence: String(object.evidence || '').slice(0, 500),
    law_message_id: object.law_message_id ? String(object.law_message_id) : null,
    law_excerpt: object.law_excerpt ? String(object.law_excerpt).slice(0, 400) : null,
    punishment_type: object.punishment_type ? String(object.punishment_type).toLowerCase() : null,
    duration_minutes:
      object.duration_minutes != null && Number.isFinite(Number(object.duration_minutes))
        ? Number(object.duration_minutes)
        : null,
    exile_kind: object.exile_kind ? String(object.exile_kind).toLowerCase() : null,
    reason_short: String(object.reason_short || '').slice(0, 200),
    source
  };
}

async function callGeminiJudge(userPayload) {
  if (!gemini) return null;
  const model = settings.geminiModel || env.GEMINI_MODEL || 'gemini-2.0-flash';
  const response = await withTimeout(
    gemini.models.generateContent({
      model,
      contents: [{ role: 'user', parts: [{ text: userPayload }] }],
      config: {
        systemInstruction: MODERATION_SYSTEM_PROMPT,
        maxOutputTokens: 500,
        temperature: 0.1
      }
    }),
    settings.aiTimeoutMs || 45000
  );

  const text =
    (typeof response?.text === 'string' && response.text) ||
    response?.candidates?.[0]?.content?.parts?.map((part) => part.text || '').join('') ||
    '';
  return extractJson(text);
}

async function callXaiJudge(userPayload) {
  if (!env.XAI_API_KEY) return null;
  const response = await withTimeout(
    fetch('https://api.x.ai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.XAI_API_KEY}`
      },
      body: JSON.stringify({
        model: settings.xaiModel || 'grok-3-mini',
        temperature: 0.1,
        max_tokens: 500,
        messages: [
          { role: 'system', content: MODERATION_SYSTEM_PROMPT },
          { role: 'user', content: userPayload }
        ]
      })
    }),
    settings.aiTimeoutMs || 45000
  );

  if (!response.ok) throw new Error(`xai_mod_${response.status}`);
  const data = await response.json();
  return extractJson(data?.choices?.[0]?.message?.content || '');
}

function reviewJudgment(reason, source = 'system') {
  return {
    decision: 'review',
    confidence: 0,
    evidence: '',
    law_message_id: null,
    law_excerpt: null,
    punishment_type: null,
    duration_minutes: null,
    exile_kind: null,
    reason_short: reason.slice(0, 200),
    source
  };
}

/**
 * Full judgment pipeline for one message.
 */
export async function judgeMessage(client, message, options = {}) {
  const moderation = settings.moderation || {};
  if (!moderation.enabled) return null;

  const content = String(message.content || '').trim();
  if (!content) return null;

  const local = localHeuristicCheck(content, {
    memberMentionCount: message.mentions?.users?.size || 0
  });
  if (local?.decision === 'none') return local;
  if (local?.decision === 'review' && moderation.scanMode === 'local') return local;

  // A current, readable copy of #leis is mandatory before automatic judgment.
  await lawsCache.ensureLoaded(client);
  if (!lawsCache.isAvailable()) {
    return reviewJudgment(
      'Canal #leis indisponível, vazio ou sem mensagens legíveis; punição automática bloqueada.',
      'laws_unavailable'
    );
  }

  const lawsBlock = lawsCache.buildLawsContextBlock(content);
  if (moderation.scanMode === 'local' && local) return local;

  const userPayload = buildModerationUserPayload({
    authorTag: message.author?.tag || message.author?.username || '?',
    authorId: message.author?.id,
    channelId: message.channelId,
    messageId: message.id,
    content: content.slice(0, 1500),
    lawsBlock,
    recentContext: options.recentContext || ''
  });

  return limiter.run(async () => {
    try {
      let raw = null;
      const primary = settings.aiProvider || 'gemini';
      if (primary === 'xai') {
        raw = (await callXaiJudge(userPayload)) || (await callGeminiJudge(userPayload));
      } else {
        raw = (await callGeminiJudge(userPayload)) || (await callXaiJudge(userPayload));
      }

      const judgment = normalizeJudgment(raw, 'ai');
      if (!judgment) {
        return reviewJudgment('Falha ao interpretar avaliação da IA.', 'ai');
      }

      if (judgment.decision === 'infraction') {
        const validation = validateLawBackedJudgment(judgment, lawsCache.getAll());
        if (!validation.valid) {
          logger.warn('moderation_law_validation_failed', {
            messageId: message.id,
            reason: validation.reason
          });
          return reviewJudgment(
            `Decisão encaminhada para revisão: ${validation.reason}`,
            'law_validation'
          );
        }
      }

      return judgment;
    } catch (error) {
      logger.error('moderation_judge_error', { error: error.message });
      return reviewJudgment('Erro técnico na avaliação; revisão humana necessária.', 'error');
    }
  });
}

export default { judgeMessage };
