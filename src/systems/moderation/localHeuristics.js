/**
 * Local candidate filter. It never applies punishments.
 * "none" skips the AI; "candidate" is escalated to the law-backed judge.
 */
const SPAM_REPEAT_RE = /(.{8,})\1{2,}/iu;
const MASS_MENTION_RE = /@(?:everyone|here)/i;
const URL_RE = /https?:\/\/\S+|discord\.gg\/[a-z0-9-]+|discord(?:app)?\.com\/invite\/[a-z0-9-]+/i;
const PROFANITY_OR_INSULT_RE =
  /\b(?:porra|caralho|merda|bosta|puta|puto|foda-se|fodase|foder|pqp|vsf|fdp|filho da puta|arrombado|ot[aá]rio|idiota|imbecil|burro|retardado|desgra[cç]ado|lixo)\b/iu;
const ADVERTISING_RE =
  /\b(?:vendo|compro|compre|promo[cç][aã]o|cupom|desconto|meu canal|meu servidor|me segue|link na bio|divulga[cç][aã]o|publicidade|propaganda|an[uú]ncio|chama no privado|chama na dm)\b/i;
const PERSONAL_QUESTION_RE =
  /(?:quantos anos|onde (?:voc[eê]|você) (?:mora|vive|estuda|trabalha)|qual (?:seu|teu) (?:telefone|n[uú]mero|endere[cç]o|instagram|whatsapp|escola)|manda (?:uma )?foto|qual sua idade|com quem voc[eê] mora|voc[eê] namora|tem namorado|tem namorada)/i;
const RESTRICTED_TAG_RE =
  /(?:marc(?:ar|a[cç][aã]o)|tag(?:ue|ear|ando)?).{0,35}\\b(?:presidente|vice|oficial|alto comando)\\b|\\b(?:presidente|vice|oficial|alto comando)\\b.{0,35}(?:marc|tag)/i;
const RULE_DISCUSSION_RE =
  /\b(?:palavr[aã]o|spam|ofensa|ofender|cal[uú]nia|difama[cç][aã]o|inj[uú]ria|preconceito|desrespeito|ex[ií]lio|banimento|puni[cç][aã]o|infra[cç][aã]o|lei|artigo|proibido|proibida|divulga[cç][aã]o)\b/i;

function result(decision, reason, evidence = '') {
  return {
    decision,
    confidence: decision === 'none' ? 1 : 0,
    evidence: String(evidence).slice(0, 180),
    law_message_id: null,
    law_excerpt: null,
    punishment_type: null,
    duration_minutes: null,
    exile_kind: null,
    reason_short: reason,
    source: 'local_filter'
  };
}

export function localHeuristicCheck(content, opts = {}) {
  const text = String(content || '').trim();
  if (!text || text.length < 2) {
    return result('none', 'Mensagem vazia ou irrelevante');
  }

  const signals = [];
  if (SPAM_REPEAT_RE.test(text)) signals.push('repetição mecânica');
  if (MASS_MENTION_RE.test(text) || (opts.memberMentionCount || 0) >= 8 || opts.anyMention) {
    signals.push('menção em massa');
  }
  if (URL_RE.test(text)) signals.push('link ou convite');
  if (PROFANITY_OR_INSULT_RE.test(text)) signals.push('possível palavrão ou ofensa');
  if (ADVERTISING_RE.test(text)) signals.push('possível divulgação');
  if (PERSONAL_QUESTION_RE.test(text)) signals.push('possível pergunta pessoal');
  if (RESTRICTED_TAG_RE.test(text)) signals.push('possível marcação restrita');
  if (RULE_DISCUSSION_RE.test(text)) signals.push('termo relacionado às regras');

  if (!signals.length) {
    return result('none', 'Nenhum sinal local de possível infração');
  }

  return result('candidate', 'Sinais para avaliação por IA: ' + signals.join(', '), text);
}

export default { localHeuristicCheck };
