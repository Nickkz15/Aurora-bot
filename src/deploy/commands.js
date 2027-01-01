import { syncGuildCommands } from '../systems/commandRegistration.js';

try {
  const sync = await syncGuildCommands();
  console.log(`Sincronizados ${sync.count} comandos no servidor ${sync.guildId}:`);
  console.log(sync.commandNames.map((name) => `/${name}`).join(', '));
} catch (err) {
  console.error('Falha ao sincronizar slash commands:', err.message);
  process.exitCode = 1;
}
