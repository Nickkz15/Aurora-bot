import {
  Client,
  GatewayIntentBits,
  Partials,
  Collection,
  Events
} from 'discord.js';
import { logger } from './utils/logger.js';

import * as pingCmd from './commands/ping.js';
import * as ajudaCmd from './commands/ajuda.js';
import * as reportarCmd from './commands/reportar.js';
import * as auroraCmd from './commands/aurora.js';
import * as banCmd from './commands/ban.js';
import * as unbanCmd from './commands/unban.js';
import * as kickCmd from './commands/kick.js';
import * as unkickCmd from './commands/unkick.js';
import * as muteCmd from './commands/mute.js';
import * as unmuteCmd from './commands/unmute.js';
import * as felizanonovoCmd from '../Aurora/src/commands/felizanonovo.js';

import { handleMessageCreate } from './events/messageCreate.js';
import { handleInteractionCreate } from './events/interactionCreate.js';
import { handleGuildMemberAdd } from './events/guildMemberAdd.js';
import { handleGuildMemberRemove } from './events/guildMemberRemove.js';
import { handleGuildMemberUpdate } from './events/guildMemberUpdate.js';
import { handleMessageDelete } from './events/messageDelete.js';
import { handleMessageUpdate } from './events/messageUpdate.js';
import { handleVoiceStateUpdate } from './events/voiceStateUpdate.js';
import { handleInviteCreate } from './events/inviteCreate.js';
import { handleInviteDelete } from './events/inviteDelete.js';
import {
  handleChannelCreate,
  handleChannelDelete,
  handleChannelUpdate,
  handleRoleCreate,
  handleRoleDelete,
  handleRoleUpdate
} from './events/channelEvents.js';
import { handleGuildBanAdd, handleGuildBanRemove } from './events/guildBan.js';

export function createClient() {
  const client = new Client({
    intents: [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildMembers,
      GatewayIntentBits.GuildMessages,
      GatewayIntentBits.MessageContent,
      GatewayIntentBits.GuildModeration,
      GatewayIntentBits.GuildVoiceStates,
      GatewayIntentBits.GuildInvites
    ],
    partials: [Partials.Message, Partials.Channel, Partials.GuildMember]
  });

  client.commands = new Collection();
  const commandModules = [pingCmd, ajudaCmd, reportarCmd, auroraCmd, banCmd, unbanCmd, kickCmd, unkickCmd, muteCmd, unmuteCmd, felizanonovoCmd];
  for (const mod of commandModules) {
    client.commands.set(mod.data.name, mod);
  }

  client.once(Events.ClientReady, (c) => {
    logger.info(`Aurora online as ${c.user.tag}`, { id: c.user.id });
  });

  client.on(Events.MessageCreate, (m) => handleMessageCreate(m, client));
  client.on(Events.InteractionCreate, (i) => handleInteractionCreate(i, client.commands));
  client.on(Events.GuildMemberAdd, handleGuildMemberAdd);
  client.on(Events.GuildMemberRemove, handleGuildMemberRemove);
  client.on(Events.GuildMemberUpdate, handleGuildMemberUpdate);
  client.on(Events.MessageDelete, handleMessageDelete);
  client.on(Events.MessageUpdate, handleMessageUpdate);
  client.on(Events.VoiceStateUpdate, handleVoiceStateUpdate);
  client.on(Events.InviteCreate, handleInviteCreate);
  client.on(Events.InviteDelete, handleInviteDelete);
  client.on(Events.ChannelCreate, handleChannelCreate);
  client.on(Events.ChannelDelete, handleChannelDelete);
  client.on(Events.ChannelUpdate, handleChannelUpdate);
  client.on(Events.GuildRoleCreate, handleRoleCreate);
  client.on(Events.GuildRoleDelete, handleRoleDelete);
  client.on(Events.GuildRoleUpdate, handleRoleUpdate);
  client.on(Events.GuildBanAdd, handleGuildBanAdd);
  client.on(Events.GuildBanRemove, handleGuildBanRemove);

  client.on(Events.Error, (err) => {
    logger.error('client_error', { error: err.message });
  });

  return client;
}
