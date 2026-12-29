/**
 * Validates AI moderation decisions against the original law-channel message.
 * The model must quote a real source and a penalty that can be verified locally.
 */

function normalizeText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

const NUMBER_WORDS = {
  um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5,
  seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, doze: 12,
  quinze: 15, vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50,
  sessenta: 60, setenta: 70, oitenta: 80, noventa: 90, cem: 100
};

function extractDurationMinutes(text) {
  const normalized = normalizeText(text);
  const pattern = /\b(\d+(?:[.,]\d+)?|um|uma|dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez|doze|quinze|vinte|trinta|quarenta|cinquenta|sessenta|setenta|oitenta|noventa|cem)\s*(minutos?|mins?|min|m|horas?|hrs?|h|dias?|d)\b/g;
  const values = [];
  let match;

  while ((match = pattern.exec(normalized)) !== null) {
    const rawAmount = match[1];
    const amount = NUMBER_WORDS[rawAmount] ?? Number(rawAmount.replace(',', '.'));
    if (!Number.isFinite(amount) || amount <= 0) continue;

    const unit = match[2];
    const multiplier = unit.startsWith('min') || unit === 'm'
      ? 1
      : unit.startsWith('h')
        ? 60
        : 1440;
    values.push(Math.round(amount * multiplier));
  }

  return values;
}

/**
 * @param {object} judgment Normalized model judgment.
 * @param {Array<{id:string,content:string}>} laws Messages fetched from #leis.
 */
export function validateLawBackedJudgment(judgment, laws) {
  if (!judgment || judgment.decision !== 'infraction') {
    return { valid: false, reason: 'Não há decisão de infração para validar.' };
  }

  const law = (laws || []).find((item) => String(item.id) === String(judgment.law_message_id));
  if (!law) {
    return { valid: false, reason: 'A mensagem de lei indicada não existe no cache oficial.' };
  }

  const lawText = normalizeText(law.content);
  const excerpt = normalizeText(judgment.law_excerpt);
  if (excerpt.length < 12 || !lawText.includes(excerpt)) {
    return { valid: false, reason: 'O trecho citado não corresponde literalmente à mensagem oficial.' };
  }

  const type = normalizeText(judgment.punishment_type);
  if (type === 'ban') {
    if (!/\bbanimento\b|\bbanir\b|\bban\b/.test(excerpt)) {
      return { valid: false, reason: 'A citação não comprova uma penalidade de banimento.' };
    }
  } else if (type === 'kick') {
    if (!/expuls/.test(excerpt) && !/\bkick\b/.test(excerpt)) {
      return { valid: false, reason: 'A citação não comprova uma penalidade de expulsão.' };
    }
  } else if (type === 'exile') {
    if (!/exil/.test(excerpt)) {
      return { valid: false, reason: 'A citação não comprova uma classificação de exílio.' };
    }

    const kind = normalizeText(judgment.exile_kind);
    const kindIsPresent =
      (kind === 'permanente' && /\bpermanente\b/.test(excerpt)) ||
      (kind === 'convencional' && /\bconvencional\b/.test(excerpt)) ||
      ((kind === 'jjs' || kind === 'jj s') && /\bjjs?\b|\bjj s\b/.test(excerpt));

    if (!kindIsPresent) {
      return { valid: false, reason: 'A categoria de exílio não foi confirmada no trecho oficial.' };
    }
  } else if (type === 'timeout') {
    const reportedMinutes = Number(judgment.duration_minutes);
    const durationsInLaw = extractDurationMinutes(excerpt);
    if (
      !Number.isFinite(reportedMinutes) ||
      reportedMinutes <= 0 ||
      !durationsInLaw.includes(Math.round(reportedMinutes))
    ) {
      return { valid: false, reason: 'A duração indicada não aparece na penalidade citada.' };
    }
  } else {
    return { valid: false, reason: 'Tipo de penalidade desconhecido ou não automatizável.' };
  }

  return { valid: true, reason: 'Decisão e penalidade verificadas na mensagem oficial.', law };
}

export default { validateLawBackedJudgment };
