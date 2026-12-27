import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ensureSendableText } from '../src/systems/ai.js';
import { truncate, splitMessage } from '../src/utils/messageUtils.js';

describe('AI helpers', () => {
  it('ensureSendableText never returns empty', () => {
    const t = ensureSendableText('');
    assert.ok(t.length > 0);
  });

  it('truncate respects max', () => {
    assert.equal(truncate('abcdef', 4).length, 4);
  });

  it('splitMessage chunks long text', () => {
    const long = 'a'.repeat(2500);
    const parts = splitMessage(long, 1000);
    assert.ok(parts.length >= 2);
    assert.ok(parts.every((p) => p.length <= 1000));
  });
});
