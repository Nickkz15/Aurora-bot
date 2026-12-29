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

const gemini = env.GEMINI_API_KEY ? new GoogleGenAI({ apiKey: env.GEMINI_API_KEY }) : null;
const limiter = new ConcurrentLimiter(settings.moderation?.maxQueue || 10);

function withTimeout(promise, ms) {
  if (!ms || ms <= 0) return promise;
  let t;
  const timeout = new Promise((_, reject) => {
    t = setTimeout(() => {
      const e = new Error('moderation_timeout');
      e.name = 'AbortError';
      reject(e);
    }, ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(t));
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

function normalizeJudgment(obj, source = 'ai') {
  if (!obj || typeof obj !== 'object') return null;
  const decision = String(obj.decision || 'review').toLowerCase();
  const allowed = ['infraction', 'none', 'review'];
  return {
    decision: allowed.includes(decision) ? decision : 'review',
    confidence: Math.min(1, Math.max(0, Number(obj.confidence) || 0)),
    evidence: String(obj.evidence || '').slice(0, 500),
    law_message_id: obj.law_message_id ? String(obj.law_message_id) : null,
    law_excerpt: obj.law_excerpt ? String(obj.law_excerpt).slice(0, 400) : null,
    punishment_type: obj.punishment_type ? String(obj.punishment_type).toLowerCase() : null,
    duration_minutes:
      obj.duration_minutes != null && Number.isFinite(Number(obj.duration_minutes))
        ? Number(obj.duration_minutes)
        : null,
    exile_kind: obj.exile_kind ? String(obj.exile_kind).toLowerCase() : null,
    reason_short: String(obj.reason_short || '').slice(0, 200),
    source
  };
}

async function callGeminiJudge(userPayload) {
  if (!gemini) return null;
  const model = settings.geminiModel || env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
  const response = await withTimeout(
    gemini.models.generateContent({
      model,
      contents: [{ role: 'user', parts: [{ text: userPayload }] }],
      config: {
        systemInstruction: MODERATION_SYSTEM_PROMPT,
        maxOutputTokens: 400,
        temperature: 0.1
      }
    }),
    settings.aiTimeoutMs || 45000
  );
  const text =
    (typeof response?.text === 'string' && response.text) ||
    response?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') ||
    '';
  return extractJson(text);
}

async function callXaiJudge(userPayload) {
  if (!env.XAI_API_KEY) return null;
  const res = await withTimeout(
    fetch('https://api.x.ai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.XAI_API_KEY}`
      },
      body: JSON.stringify({
        model: settings.xaiModel || 'grok-3-mini',
        temperature: 0.1,
        max_tokens: 400,
        messages: [
          { role: 'system', content: MODERATION_SYSTEM_PROMPT },
          { role: 'user', content: userPayload }
        ]
      })
    }),
    settings.aiTimeoutMs || 45000
  );
  if (!res.ok) throw new Error(`xai_mod_${res.status}`);
  const data = await res.json();
  return extractJson(data?.choices?.[0]?.message?.content || '');
}

/**
 * Full judgment pipeline for one message.
 */
export async function judgeMessage(client, message, options = {}) {
  const mod = settings.moderation || {};
  if (!mod.enabled) return null;

  const content = String(message.content || '').trim();
  if (!content) return null;

  const local = localHeuristicCheck(content, {
    memberMentionCount: message.mentions?.users?.size || 0
  });
  if (local && local.decision === 'none') return local;
  if (local && local.decision === 'review' && mod.scanMode === 'local') return local;

  // Need laws for AI path
  await lawsCache.ensureLoaded(client);
  const lawsBlock = lawsCache.buildLawsContextBlock(content);

  if (mod.scanMode === 'local' && local) return local;

  // borderline local review still can go to AI in hybrid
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
        return {
          decision: 'review',
          confidence: 0,
          evidence: '',
          law_message_id: null,
          law_excerpt: null,
          punishment_type: null,
          duration_minutes: null,
          exile_kind: null,
          reason_short: 'Falha ao interpretar avaliação da IA',
          source: 'ai'
        };
      }
      return judgment;
    } catch (err) {
      logger.error('moderation_judge_error', { error: err.message });
      return {
        decision: 'review',
        confidence: 0,
        evidence: '',
        law_message_id: null,
        law_excerpt: null,
        punishment_type: null,
        duration_minutes: null,
        exile_kind: null,
        reason_short: 'Erro técnico na avaliação',
        source: 'error'
      };
    }
  });
}

export default { judgeMessage };
