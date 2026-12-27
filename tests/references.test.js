import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { extractMessageLinks } from '../src/utils/messageUtils.js';
import { buildReferencePromptBlock } from '../src/systems/messageReference.js';

describe('message links', () => {
  it('extracts discord message links', () => {
    const text =
      'olha https://discord.com/channels/111/222/333 e também https://ptb.discord.com/channels/111/222/444';
    const links = extractMessageLinks(text);
    assert.equal(links.length, 2);
    assert.equal(links[0].guildId, '111');
    assert.equal(links[0].channelId, '222');
    assert.equal(links[0].messageId, '333');
    assert.equal(links[1].messageId, '444');
  });

  it('returns empty for no links', () => {
    assert.deepEqual(extractMessageLinks('sem link aqui'), []);
  });
});

describe('reference prompt block', () => {
  it('formats available and unavailable refs', () => {
    const block = buildReferencePromptBlock([
      {
        unavailable: false,
        authorTag: 'user#1',
        authorId: '1',
        channelName: '#geral',
        createdAt: '2026-01-01T00:00:00.000Z',
        content: 'oi'
      },
      { unavailable: true, note: 'sumiu' }
    ]);
    assert.match(block, /CONTEXTO DE MENSAGENS REFERENCIADAS/);
    assert.match(block, /user#1/);
    assert.match(block, /sumiu/);
  });
});
