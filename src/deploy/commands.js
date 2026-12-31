import { createRequire } from 'module';
try {
  createRequire(import.meta.url)('dotenv').config();
} catch {
  /* optional */
}
import { REST, Routes } from 'discord.js';
import { env, validateEnv } from '../config/env.js';

import * as pingCmd from '../commands/ping.js';
import * as ajudaCmd from '../commands/ajuda.js';
import * as reportarCmd from '../commands/reportar.js';
import * as auroraCmd from '../commands/aurora.js';
import * as banCmd from '../commands/ban.js';
import * as unbanCmd from '../commands/unban.js';
import * as kickCmd from '../commands/kick.js';
import * as unkickCmd from '../commands/unkick.js';
import * as muteCmd from '../commands/mute.js';
import * as unmuteCmd from '../commands/unmute.js';
import * as felizanonovoCmd from '../commands/felizanonovo.js';

async function deploy() {
  try {
    validateEnv();
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }

  const body = [pingCmd.data, ajudaCmd.data, reportarCmd.data, auroraCmd.data, banCmd.data, unbanCmd.data, kickCmd.data, unkickCmd.data, muteCmd.data, unmuteCmd.data, felizanonovoCmd.data].map((c) =>
    c.toJSON()
  );

  const rest = new REST({ version: '10' }).setToken(env.DISCORD_TOKEN);

  console.log(`Deploying ${body.length} commands to guild ${env.DISCORD_GUILD_ID}…`);

  await rest.put(Routes.applicationGuildCommands(env.DISCORD_CLIENT_ID, env.DISCORD_GUILD_ID), {
    body
  });

  console.log('Slash commands registered.');
}

deploy().catch((err) => {
  console.error('Deploy failed:', err.message);
  process.exit(1);
});

