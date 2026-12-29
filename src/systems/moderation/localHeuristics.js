/**
 * Cheap local checks before spending AI tokens.
 * Returns null if no clear local decision (pass to AI), or a structured judgment.
 */

const SPAM_REPEAT_RE = /(.{12,})\1{3,}/i;
const INVITE_RE = /(discord\.gg\/|discord(?:app)?\.com\/invite\/)[a-z0-9-]+/i;
const MASS_MENTION_RE = /@(?:everyone|here)/i;

export function localHeuristicCheck(content, opts = {}) {
  const text = String(content || '').trim();
  if (!text || text.length < 2) {
    return {
      decision: 'none',
      confidence: 1,
      evidence: '',
      law_message_id: null,
      law_excerpt: null,
      punishment_type: null,
      duration_minutes: null,
      exile_kind: null,
      reason_short: 'Mensagem vazia ou irrelevante',
      source: 'local'
    };
  }

  // Obvious invite spam (only if laws mention divulgacao — still prefer AI if ambiguous)
  // We only auto-flag extreme mechanical patterns here; AI still decides law match unless scan mode is local-only.

  if (SPAM_REPEAT_RE.test(text) && text.length > 80) {
    return {
      decision: 'review',
      confidence: 0.7,
      evidence: text.slice(0, 120),
      law_message_id: null,
      law_excerpt: null,
      punishment_type: null,
      duration_minutes: null,
      exile_kind: null,
      reason_short: 'Padrão de spam/repetição extrema — revisar',
      source: 'local'
    };
  }

  if (MASS_MENTION_RE.test(text) && (opts.memberMentionCount || 0) > 15) {
    return {
      decision: 'review',
      confidence: 0.75,
      evidence: '@everyone/@here com muitas menções',
      law_message_id: null,
      law_excerpt: null,
      punishment_type: null,
      duration_minutes: null,
      exile_kind: null,
      reason_short: 'Menção em massa — revisar',
      source: 'local'
    };
  }

  // Invite alone is not auto-infraction — needs law context via AI
  if (INVITE_RE.test(text)) {
    return null; // escalate to AI with laws
  }

  return null; // no local decision
}

export default { localHeuristicCheck };
