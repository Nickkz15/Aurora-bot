import { GoogleGenAI } from '@google/genai';
import { env } from '../config/env.js';
import { settings } from '../config/settings.js';
import { AURORA_PERSONALITY } from './personality.js';
import { logger } from '../utils/logger.js';
import { ConcurrentLimiter } from '../utils/rateLimit.js';
import { truncate } from '../utils/messageUtils.js';

const geminiClient = env.GEMINI_API_KEY
  ? new GoogleGenAI({ apiKey: env.GEMINI_API_KEY })
  : null;

const concurrent = new ConcurrentLimiter(settings.maxConcurrentRequests);

const CONTINGENCY = [
  'Aff, travei um segundo. Manda de novo?',
  'Deu uma pane aqui. Tenta outra vez?',
  'Me perdi no meio do caminho. Repete aí?',
  'Travou do nada. Chama de novo que eu respondo.'
];

function withTimeout(promise, ms, label = 'ai') {
  if (!ms || ms <= 0) return promise;
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => {
      const err = new Error(`${label}_timeout`);
      err.name = 'AbortError';
      err.status = 408;
      reject(err);
    }, ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function classifyError(error) {
  const status =
    error?.status ?? error?.statusCode ?? error?.response?.status ?? error?.code ?? null;
  const message = String(error?.message || error || '').toLowerCase();
  const name = String(error?.name || '');

  if (status === 401 || status === 403) return { category: 'auth', retryable: false, status };
  if (status === 400 || status === 404) return { category: 'invalid_request', retryable: false, status };
  if (status === 429) return { category: 'rate_limit', retryable: true, status };
  if (typeof status === 'number' && status >= 500) return { category: 'server', retryable: true, status };
  if (
    name === 'AbortError' ||
    message.includes('timeout') ||
    message.includes('etimedout') ||
    message.includes('econnreset') ||
    message.includes('fetch failed') ||
    message.includes('network')
  ) {
    return { category: 'network', retryable: true, status: status || 408 };
  }
  return { category: 'unknown', retryable: false, status };
}

function pickContingency() {
  return CONTINGENCY[Math.floor(Math.random() * CONTINGENCY.length)];
}

/**
 * Build contents array for chat-style providers.
 * history: [{role:'user'|'assistant', content}]
 */
function buildContents(history, userMessage, referenceBlock) {
  const contents = [];
  for (const turn of history || []) {
    contents.push({
      role: turn.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: turn.content }]
    });
  }
  let userText = userMessage;
  if (referenceBlock) {
    userText = `${referenceBlock}\n\n[Mensagem atual do membro]\n${userMessage}`;
  }
  contents.push({ role: 'user', parts: [{ text: userText }] });
  return contents;
}


export function compactConversationContext(history = [], referenceBlock = '', maxChars = 3000) {
  const budget = Math.max(600, Math.min(5000, Number(maxChars) || 3000));
  const compactReference = truncate(String(referenceBlock || ''), Math.min(1400, Math.floor(budget * 0.45)));
  let remaining = Math.max(0, budget - compactReference.length);
  const compactHistory = [];

  for (const turn of [...(history || []).slice(-4)].reverse()) {
    if (remaining <= 24) break;
    const content = truncate(String(turn.content || ''), Math.min(700, remaining - 24));
    if (!content) continue;
    compactHistory.unshift({
      role: turn.role === 'assistant' ? 'assistant' : 'user',
      content
    });
    remaining -= content.length + 24;
  }

  return { history: compactHistory, referenceBlock: compactReference };
}

const COMPLEX_REQUEST_RE = /(?:explica|explique|detalh|passo a passo|guia|analisa|an[aá]lise|compare|compara[cç][aã]o|resuma|resumo|lista|planej|como funciona|como fa[cç]o|por qu[eê]|qual a diferen[cç]a)/i;

export function resolveOutputTokenLimit(userMessage) {
  const configured = Number(settings.maxOutputTokens) || 240;
  const base = Math.max(100, Math.min(700, configured));
  return COMPLEX_REQUEST_RE.test(String(userMessage || ''))
    ? Math.min(700, Math.max(base, 520))
    : base;
}

async function callGemini({ history, userMessage, referenceBlock, systemExtra, maxOutputTokens }) {
  if (!geminiClient) {
    const err = new Error('gemini_not_configured');
    err.status = 401;
    throw err;
  }

  const systemInstruction = systemExtra
    ? `${AURORA_PERSONALITY}\n\n${systemExtra}`
    : AURORA_PERSONALITY;

  const contents = buildContents(history, userMessage, referenceBlock);
  const maxAttempts = Math.max(1, (settings.maxAiRetries ?? 1) + 1);
  let lastError = null;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const started = Date.now();
    try {
      const response = await withTimeout(
        geminiClient.models.generateContent({
          model: settings.geminiModel,
          contents,
          config: {
            systemInstruction,
            maxOutputTokens: maxOutputTokens || settings.maxOutputTokens,
            temperature: 0.95
          }
        }),
        settings.aiTimeoutMs,
        'gemini'
      );

      const text = extractGeminiText(response);
      const durationMs = Date.now() - started;

      if (text) {
        logger.debug('gemini_ok', { durationMs, attempt, len: text.length });
        return { ok: true, text, provider: 'gemini' };
      }

      logger.warn('gemini_empty', { attempt, durationMs });
      lastError = { category: 'empty', retryable: attempt + 1 < maxAttempts };
      if (attempt + 1 < maxAttempts) {
        await sleep(200 + Math.random() * 200);
        continue;
      }
      return { ok: false, category: 'empty', text: null, provider: 'gemini' };
    } catch (error) {
      const classified = classifyError(error);
      lastError = classified;
      logger.error('gemini_error', {
        category: classified.category,
        status: classified.status,
        attempt,
        durationMs: Date.now() - started
      });
      if (!classified.retryable || attempt + 1 >= maxAttempts) {
        return {
          ok: false,
          category: classified.category,
          text: null,
          provider: 'gemini',
          status: classified.status
        };
      }
      await sleep(400 + attempt * 300);
    }
  }

  return {
    ok: false,
    category: lastError?.category || 'unknown',
    text: null,
    provider: 'gemini'
  };
}

function extractGeminiText(response) {
  if (!response) return null;
  if (typeof response.text === 'string' && response.text.trim()) {
    return response.text.trim();
  }
  const candidates = response.candidates;
  if (!Array.isArray(candidates) || !candidates.length) return null;
  const first = candidates[0];
  if (first?.finishReason && /SAFETY|BLOCK/i.test(String(first.finishReason))) {
    return null;
  }
  const parts = first?.content?.parts;
  if (Array.isArray(parts)) {
    const joined = parts.map((p) => (typeof p?.text === 'string' ? p.text : '')).join('').trim();
    return joined || null;
  }
  return null;
}

async function callXai({ history, userMessage, referenceBlock, systemExtra, maxOutputTokens }) {
  if (!env.XAI_API_KEY) {
    const err = new Error('xai_not_configured');
    err.status = 401;
    throw err;
  }

  const systemContent = systemExtra
    ? `${AURORA_PERSONALITY}\n\n${systemExtra}`
    : AURORA_PERSONALITY;

  const messages = [{ role: 'system', content: systemContent }];
  for (const turn of history || []) {
    messages.push({
      role: turn.role === 'assistant' ? 'assistant' : 'user',
      content: turn.content
    });
  }
  let userText = userMessage;
  if (referenceBlock) {
    userText = `${referenceBlock}\n\n[Mensagem atual do membro]\n${userMessage}`;
  }
  messages.push({ role: 'user', content: userText });

  const maxAttempts = Math.max(1, (settings.maxAiRetries ?? 1) + 1);
  let lastError = null;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const started = Date.now();
    try {
      const response = await withTimeout(
        fetch('https://api.x.ai/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${env.XAI_API_KEY}`
          },
          body: JSON.stringify({
            model: settings.xaiModel,
            messages,
            temperature: 0.95,
            max_tokens: maxOutputTokens || settings.maxOutputTokens
          })
        }),
        settings.aiTimeoutMs,
        'xai'
      );

      if (!response.ok) {
        const err = new Error(`xai_http_${response.status}`);
        err.status = response.status;
        throw err;
      }

      const data = await response.json();
      const text = data?.choices?.[0]?.message?.content?.trim?.() || null;
      const durationMs = Date.now() - started;

      if (text) {
        logger.debug('xai_ok', { durationMs, attempt, len: text.length });
        return { ok: true, text, provider: 'xai' };
      }

      logger.warn('xai_empty', { attempt, durationMs });
      lastError = { category: 'empty', retryable: attempt + 1 < maxAttempts };
      if (attempt + 1 < maxAttempts) {
        await sleep(200 + Math.random() * 200);
        continue;
      }
      return { ok: false, category: 'empty', text: null, provider: 'xai' };
    } catch (error) {
      const classified = classifyError(error);
      lastError = classified;
      logger.error('xai_error', {
        category: classified.category,
        status: classified.status,
        attempt,
        durationMs: Date.now() - started
      });
      if (!classified.retryable || attempt + 1 >= maxAttempts) {
        return {
          ok: false,
          category: classified.category,
          text: null,
          provider: 'xai',
          status: classified.status
        };
      }
      await sleep(400 + attempt * 300);
    }
  }

  return {
    ok: false,
    category: lastError?.category || 'unknown',
    text: null,
    provider: 'xai'
  };
}

function providerAvailable(name) {
  if (name === 'gemini') return Boolean(geminiClient);
  if (name === 'xai') return Boolean(env.XAI_API_KEY);
  return false;
}

/**
 * Generate Aurora reply with primary + optional fallback provider.
 */
export async function generateAuroraReply({
  userMessage,
  history = [],
  referenceBlock = '',
  systemExtra = ''
}) {
  const primary = settings.aiProvider;
  const fallback = settings.aiFallbackProvider;

  const order = [];
  if (providerAvailable(primary)) order.push(primary);
  if (fallback && fallback !== primary && providerAvailable(fallback)) order.push(fallback);
  // If preferred not available, try the other
  if (!order.length) {
    if (providerAvailable('gemini')) order.push('gemini');
    if (providerAvailable('xai')) order.push('xai');
  }

  if (!order.length) {
    return { ok: false, text: pickContingency(), provider: null, category: 'not_configured' };
  }

  const trimmedUser = truncate(String(userMessage || ''), settings.maxMessageLength);
  const compactContext = compactConversationContext(history, referenceBlock, settings.maxContextChars);
  const outputTokenBudget = resolveOutputTokenLimit(trimmedUser);

  return concurrent.run(async () => {
    let lastFail = null;
    for (const provider of order) {
      const fn = provider === 'xai' ? callXai : callGemini;
      try {
        const result = await fn({
          history: compactContext.history,
          userMessage: trimmedUser,
          referenceBlock: compactContext.referenceBlock,
          systemExtra,
          maxOutputTokens: outputTokenBudget
        });
        if (result.ok && result.text) {
          return {
            ok: true,
            text: truncate(result.text, 1900),
            provider: result.provider
          };
        }
        lastFail = result;
        // Fallback on auth/empty/server/network/rate_limit
        const cat = result.category;
        if (cat === 'auth' || cat === 'invalid_request') {
          // try next provider
          continue;
        }
        if (cat === 'empty' || cat === 'server' || cat === 'network' || cat === 'rate_limit') {
          continue;
        }
      } catch (err) {
        logger.error('provider_throw', { provider, error: err.message });
        lastFail = { category: 'unknown' };
      }
    }

    return {
      ok: false,
      text: pickContingency(),
      provider: lastFail?.provider || null,
      category: lastFail?.category || 'unknown'
    };
  });
}

export function ensureSendableText(text) {
  const t = String(text || '').trim();
  if (!t) return pickContingency();
  return truncate(t, 1900);
}

export default { generateAuroraReply, ensureSendableText };
