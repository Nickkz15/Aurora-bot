import test from 'node:test';
import assert from 'node:assert/strict';
import { Routes } from 'discord.js';
import { buildCommandPayloads } from '../src/commands/registry.js';
import { syncGuildCommands } from '../src/systems/commandRegistration.js';

const expectedNames = [
  'ping', 'ajuda', 'reportar', 'aurora',
  'ban', 'unban', 'kick', 'unkick', 'mute', 'unmute', 'felizanonovo'
];

test('all runtime commands produce valid unique Discord payloads', () => {
  const payloads = buildCommandPayloads();
  assert.deepEqual(payloads.map((command) => command.name), expectedNames);
  assert.equal(new Set(payloads.map((command) => command.name)).size, payloads.length);
  for (const payload of payloads) assert.ok(payload.description);
});

test('startup sync publishes and verifies the same command set for the configured guild', async () => {
  const clientId = '123456789012345678';
  const guildId = '987654321098765432';
  let capturedRoute;
  let capturedBody;
  const result = await syncGuildCommands({
    token: 'test-token', clientId, guildId,
    restClient: {
      async put(route, options) {
        capturedRoute = route;
        capturedBody = options.body;
        return options.body.map((command, index) => ({ id: String(index), name: command.name }));
      }
    }
  });

  assert.equal(capturedRoute, Routes.applicationGuildCommands(clientId, guildId));
  assert.deepEqual(capturedBody.map((command) => command.name), expectedNames);
  assert.equal(result.guildId, guildId);
  assert.equal(result.count, expectedNames.length);
});

test('sync fails if Discord omits a command from its response', async () => {
  await assert.rejects(
    syncGuildCommands({
      token: 'test-token', clientId: '123456789012345678', guildId: '987654321098765432',
      restClient: { async put() { return [{ name: 'ping' }]; } }
    }),
    /Sincronização incompleta/
  );
});

test('sync validates Discord identifiers before making a request', async () => {
  await assert.rejects(
    syncGuildCommands({ token: 'test-token', clientId: 'wrong', guildId: '987654321098765432' }),
    /DISCORD_CLIENT_ID/
  );
});
