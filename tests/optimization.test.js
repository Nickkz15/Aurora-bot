import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { localHeuristicCheck } from '../src/systems/moderation/localHeuristics.js';
import { compactConversationContext, resolveOutputTokenLimit } from '../src/systems/ai.js';

describe('local-first moderation filter', () => {
  it('skips ordinary conversation without an AI candidate', () => {
    const result = localHeuristicCheck('Boa noite, pessoal! Como foi o dia de vocês?');
    assert.equal(result.decision, 'none');
  });

  it('escalates links, likely advertising, profanity and personal questions', () => {
    for (const message of [
      'Entra no meu servidor: https://discord.gg/example',
      'Estou vendendo uma conta, chama no privado',
      'Você é um idiota',
      'Quantos anos você tem?'
    ]) {
      assert.equal(localHeuristicCheck(message).decision, 'candidate', message);
    }
  });

  it('escalates mentions of other members but not plain chat', () => {
    assert.equal(localHeuristicCheck('Oi!', { anyMention: false }).decision, 'none');
    assert.equal(localHeuristicCheck('Oi!', { anyMention: true }).decision, 'candidate');
  });

  it('detects restricted leadership tags in both word orders', () => {
    assert.equal(localHeuristicCheck('Marcação do presidente, por favor.').decision, 'candidate');
    assert.equal(localHeuristicCheck('Presidente, me marca.').decision, 'candidate');
  });

  it('never turns a local signal into a punishment', () => {
    const result = localHeuristicCheck('Você é um idiota');
    assert.equal(result.decision, 'candidate');
    assert.equal(result.punishment_type, null);
    assert.equal(result.law_message_id, null);
  });
});

describe('AI context and output budgets', () => {
  it('keeps reference and conversation history inside the configured character budget', () => {
    const history = Array.from({ length: 8 }, (_, index) => ({
      role: index % 2 ? 'assistant' : 'user',
      content: String(index).repeat(2000)
    }));
    const compact = compactConversationContext(history, 'R'.repeat(2000), 1200);
    const used = compact.referenceBlock.length + compact.history.reduce((sum, turn) => sum + turn.content.length, 0);
    assert.ok(used <= 1200);
    assert.ok(compact.history.length <= 4);
  });

  it('reserves more output tokens for explicitly detailed questions', () => {
    const casual = resolveOutputTokenLimit('Oi, tudo bem?');
    const detailed = resolveOutputTokenLimit('Explique detalhadamente, passo a passo, como funciona.');
    assert.ok(detailed > casual);
  });
});
