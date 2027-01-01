import * as pingCmd from './ping.js';
import * as ajudaCmd from './ajuda.js';
import * as reportarCmd from './reportar.js';
import * as auroraCmd from './aurora.js';
import { allModCommands } from './modCommands.js';
import * as felizanonovoCmd from './felizanonovo.js';

// Single source of truth for the runtime dispatcher and Discord API payload.
export const commandModules = [
  pingCmd, ajudaCmd, reportarCmd, auroraCmd, ...allModCommands, felizanonovoCmd
];

export function validateCommandModules(modules = commandModules) {
  const names = new Set();
  for (const [index, command] of modules.entries()) {
    const name = command?.data?.name;
    if (!name || typeof command.execute !== 'function' || typeof command.data.toJSON !== 'function') {
      throw new TypeError(`Módulo de comando inválido na posição ${index}: esperado data.name, data.toJSON() e execute().`);
    }
    if (names.has(name)) throw new Error(`Nome de slash command duplicado: /${name}`);
    names.add(name);
  }
  return modules;
}

export function buildCommandPayloads() {
  return validateCommandModules().map((command) => command.data.toJSON());
}
