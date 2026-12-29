import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { validateLawBackedJudgment } from '../src/systems/moderation/lawValidation.js';

const laws = [
  { id: 'law-1', content: 'A divulgação não autorizada será punida com timeout de 2 horas.' },
  { id: 'law-2', content: 'O exílio permanente é uma penalidade disciplinar.' },
  { id: 'law-3', content: 'A infração gravíssima será punida com banimento.' }
];

describe('validateLawBackedJudgment', () => {
  it('accepts a literal law quote with the exact timeout duration', () => {
    const result = validateLawBackedJudgment({
      decision: 'infraction',
      law_message_id: 'law-1',
      law_excerpt: 'A divulgação não autorizada será punida com timeout de 2 horas.',
      punishment_type: 'timeout',
      duration_minutes: 120
    }, laws);
    assert.equal(result.valid, true);
  });

  it('rejects a paraphrased or invented law excerpt', () => {
    const result = validateLawBackedJudgment({
      decision: 'infraction',
      law_message_id: 'law-1',
      law_excerpt: 'Divulgação gera banimento imediato.',
      punishment_type: 'ban'
    }, laws);
    assert.equal(result.valid, false);
  });

  it('rejects a timeout duration not stated in the quote', () => {
    const result = validateLawBackedJudgment({
      decision: 'infraction',
      law_message_id: 'law-1',
      law_excerpt: 'A divulgação não autorizada será punida com timeout de 2 horas.',
      punishment_type: 'timeout',
      duration_minutes: 1440
    }, laws);
    assert.equal(result.valid, false);
  });

  it('requires an existing official message for a ban', () => {
    const valid = validateLawBackedJudgment({
      decision: 'infraction',
      law_message_id: 'law-3',
      law_excerpt: 'A infração gravíssima será punida com banimento.',
      punishment_type: 'ban'
    }, laws);
    assert.equal(valid.valid, true);

    const invalid = validateLawBackedJudgment({
      decision: 'infraction',
      law_message_id: 'missing-message',
      law_excerpt: 'A infração gravíssima será punida com banimento.',
      punishment_type: 'ban'
    }, laws);
    assert.equal(invalid.valid, false);
  });

  it('requires the exile category to exist in the same official quote', () => {
    const valid = validateLawBackedJudgment({
      decision: 'infraction',
      law_message_id: 'law-2',
      law_excerpt: 'O exílio permanente é uma penalidade disciplinar.',
      punishment_type: 'exile',
      exile_kind: 'permanente'
    }, laws);
    assert.equal(valid.valid, true);
  });
});
