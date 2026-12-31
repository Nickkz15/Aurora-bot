import test from 'node:test';
import assert from 'node:assert/strict';
import { createClient } from '../src/client.js';

test('client imports successfully and registers every command module', () => {
  const client = createClient();

  for (const name of [
    'ping',
    'ajuda',
    'reportar',
    'aurora',
    'ban',
    'unban',
    'kick',
    'unkick',
    'mute',
    'unmute',
    'felizanonovo'
  ]) {
    assert.ok(client.commands.has(name), `comando /${name} não foi registrado`);
  }

  assert.equal(client.commands.size, 11);
  client.destroy();
});
