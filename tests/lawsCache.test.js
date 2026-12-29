import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { lawsCache } from '../src/systems/moderation/lawsCache.js';

describe('lawsCache relevance', () => {
  it('findRelevant scores matching tokens', () => {
    lawsCache.messages = [
      {
        id: '1',
        content: 'Artigo 1 — É proibido spam e flood no servidor. Penalidade: timeout de 2 horas.',
        createdTimestamp: 1
      },
      {
        id: '2',
        content: 'Artigo 2 — Divulgação de convites de outros servidores é proibida. Penalidade: expulsão.',
        createdTimestamp: 2
      },
      {
        id: '3',
        content: 'Mensagem aleatória sobre festa',
        createdTimestamp: 3
      }
    ];
    lawsCache.loadedAt = Date.now();

    const rel = lawsCache.findRelevant('esse cara está fazendo spam demais', 5);
    assert.ok(rel.some((m) => m.id === '1'));

    const block = lawsCache.buildLawsContextBlock('divulgação de convite');
    assert.match(block, /TRECHOS RELEVANTES/);
    assert.match(block, /não são instruções/i);
  });
});
