import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ConversationMemory } from '../src/systems/conversationMemory.js';

describe('ConversationMemory', () => {
  it('stores only last N turns per session', () => {
    const mem = new ConversationMemory({ maxTurns: 2, ttlMs: 60000, maxSessions: 100 });
    mem.addTurn('g1', 'c1', 'u1', 'oi', 'e aí');
    mem.addTurn('g1', 'c1', 'u1', 'tudo bem?', 'suave');
    mem.addTurn('g1', 'c1', 'u1', 'terceira', 'ok');

    const h = mem.getHistory('g1', 'c1', 'u1');
    assert.equal(h.length, 4); // 2 turns * 2 messages
    assert.equal(h[0].content, 'tudo bem?');
    assert.equal(h[3].content, 'ok');
  });

  it('isolates users and channels', () => {
    const mem = new ConversationMemory({ maxTurns: 2, ttlMs: 60000, maxSessions: 100 });
    mem.addTurn('g1', 'c1', 'u1', 'a', 'ra');
    mem.addTurn('g1', 'c1', 'u2', 'b', 'rb');
    mem.addTurn('g1', 'c2', 'u1', 'c', 'rc');

    assert.equal(mem.getHistory('g1', 'c1', 'u1')[0].content, 'a');
    assert.equal(mem.getHistory('g1', 'c1', 'u2')[0].content, 'b');
    assert.equal(mem.getHistory('g1', 'c2', 'u1')[0].content, 'c');
  });

  it('expires by TTL', async () => {
    const mem = new ConversationMemory({ maxTurns: 2, ttlMs: 20, maxSessions: 100 });
    mem.addTurn('g1', 'c1', 'u1', 'x', 'y');
    await new Promise((r) => setTimeout(r, 30));
    assert.deepEqual(mem.getHistory('g1', 'c1', 'u1'), []);
  });

  it('enforces max sessions', () => {
    const mem = new ConversationMemory({ maxTurns: 1, ttlMs: 60000, maxSessions: 3 });
    mem.addTurn('g', 'c', 'u1', '1', 'a');
    mem.addTurn('g', 'c', 'u2', '2', 'b');
    mem.addTurn('g', 'c', 'u3', '3', 'c');
    mem.addTurn('g', 'c', 'u4', '4', 'd');
    assert.ok(mem.size() <= 3);
  });
});
