import {
  SlashCommandBuilder,
  PermissionFlagsBits,
  ChannelType
} from 'discord.js';
import { settings } from '../../../../src/config/settings.js';
import { botCanModerate, logManualAction } from '../../systems/moderation/executor.js';
import { DISCORD_MAX_TIMEOUT_MS, formatDurationHuman } from '../../systems/moderation/punishmentMap.js';
import { logger } from '../../utils/logger.js';

function assertAdmin(interaction) {
  if (!interaction.guild || (settings.guildId && interaction.guildId !== settings.guildId)) {
    return { ok: false, message: 'Este comando só funciona no servidor configurado.' };
  }
  if (!interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) {
    logger.warn('unauthorized_mod_command', {
      user: interaction.user.id,
      command: interaction.commandName
    });
    return { ok: false, message: 'Apenas administradores podem usar este comando.' };
  }
  return { ok: true };
}

function parseDurationToMs(amount, unit) {
  const n = Number(amount);
  if (!Number.isFinite(n) || n <= 0) return null;
  const u = String(unit || 'minutes').toLowerCase();
  if (u.startsWith('min')) return Math.floor(n * 60 * 1000);
  if (u.startsWith('hour') || u === 'h' || u === 'hora' || u === 'horas') return Math.floor(n * 60 * 60 * 1000);
  if (u.startsWith('day') || u === 'd' || u === 'dia' || u === 'dias') return Math.floor(n * 24 * 60 * 60 * 1000);
  return Math.floor(n * 60 * 1000);
}

/** Shared permission default: Administrator only */
const adminDefault = { defaultMemberPermissions: PermissionFlagsBits.Administrator };

export const banCommand = {
  data: new SlashCommandBuilder()
    .setName('ban')
    .setDescription('Bane permanentemente um integrante')
    .addUserOption((o) => o.setName('usuario').setDescription('Usuário').setRequired(true))
    .addStringOption((o) => o.setName('motivo').setDescription('Motivo').setRequired(true))
    .setDefaultMemberPermissions(adminDefault.defaultMemberPermissions),
  async execute(interaction) {
    const gate = assertAdmin(interaction);
    if (!gate.ok) {
      return interaction.reply({ content: gate.message, ephemeral: true });
    }
    const user = interaction.options.getUser('usuario', true);
    const reason = interaction.options.getString('motivo', true).slice(0, 400);
    await interaction.deferReply({ ephemeral: true });
    try {
      const me = interaction.guild.members.me;
      const member = await interaction.guild.members.fetch(user.id).catch(() => null);
      if (member) {
        const h = botCanModerate(interaction.guild, member, me);
        if (!h.ok) {
          await logManualAction(interaction.client, {
            executor: interaction.user,
            target: user,
            action: 'ban',
            reason,
            success: false,
            error: h.reason
          });
          return interaction.editReply(`Não posso banir este alvo: ${h.reason}`);
        }
      }
      await interaction.guild.members.ban(user.id, {
        reason: `[${interaction.user.tag}] ${reason}`.slice(0, 500)
      });
      await logManualAction(interaction.client, {
        executor: interaction.user,
        target: user,
        action: 'ban',
        reason,
        success: true
      });
      return interaction.editReply(`Banimento aplicado a **${user.tag}**.`);
    } catch (err) {
      await logManualAction(interaction.client, {
        executor: interaction.user,
        target: user,
        action: 'ban',
        reason,
        success: false,
        error: err.message
      });
      return interaction.editReply(`Falha ao banir: ${err.message}`);
    }
  }
};

export const unbanCommand = {
  data: new SlashCommandBuilder()
    .setName('unban')
    .setDescription('Remove o banimento de um usuário')
    .addStringOption((o) =>
      o.setName('usuario_id').setDescription('ID do usuário').setRequired(true)
    )
    .addStringOption((o) => o.setName('motivo').setDescription('Motivo').setRequired(false))
    .setDefaultMemberPermissions(adminDefault.defaultMemberPermissions),
  async execute(interaction) {
    const gate = assertAdmin(interaction);
    if (!gate.ok) return interaction.reply({ content: gate.message, ephemeral: true });
    const id = interaction.options.getString('usuario_id', true).trim();
    const reason = (interaction.options.getString('motivo') || 'Unban administrativo').slice(0, 400);
    if (!/^\d{15,20}$/.test(id)) {
      return interaction.reply({ content: 'ID inválido.', ephemeral: true });
    }
    await interaction.deferReply({ ephemeral: true });
    try {
      const ban = await interaction.guild.bans.fetch(id).catch(() => null);
      if (!ban) {
        return interaction.editReply('Este usuário não está banido neste servidor.');
      }
      await interaction.guild.members.unban(id, `[${interaction.user.tag}] ${reason}`.slice(0, 500));
      await logManualAction(interaction.client, {
        executor: interaction.user,
        target: { id, tag: ban.user?.tag || id },
        action: 'unban',
        reason,
        success: true
      });
      return interaction.editReply(`Banimento removido de \`${id}\`.`);
    } catch (err) {
      await logManualAction(interaction.client, {
        executor: interaction.user,
        target: { id },
        action: 'unban',
        reason,
        success: false,
        error: err.message
      });
      return interaction.editReply(`Falha no unban: ${err.message}`);
    }
  }
};

export const kickCommand = {
  data: new SlashCommandBuilder()
    .setName('kick')
    .setDescription('Expulsa um integrante do servidor')
    .addUserOption((o) => o.setName('usuario').setDescription('Usuário').setRequired(true))
    .addStringOption((o) => o.setName('motivo').setDescription('Motivo').setRequired(true))
    .setDefaultMemberPermissions(adminDefault.defaultMemberPermissions),
  async execute(interaction) {
    const gate = assertAdmin(interaction);
    if (!gate.ok) return interaction.reply({ content: gate.message, ephemeral: true });
    const user = interaction.options.getUser('usuario', true);
    const reason = interaction.options.getString('motivo', true).slice(0, 400);
    await interaction.deferReply({ ephemeral: true });
    try {
      const member = await interaction.guild.members.fetch(user.id);
      const h = botCanModerate(interaction.guild, member, interaction.guild.members.me);
      if (!h.ok) {
        await logManualAction(interaction.client, {
          executor: interaction.user,
          target: user,
          action: 'kick',
          reason,
          success: false,
          error: h.reason
        });
        return interaction.editReply(`Não posso expulsar: ${h.reason}`);
      }
      await member.kick(`[${interaction.user.tag}] ${reason}`.slice(0, 500));
      await logManualAction(interaction.client, {
        executor: interaction.user,
        target: user,
        action: 'kick',
        reason,
        success: true
      });
      return interaction.editReply(`**${user.tag}** foi expulso.`);
    } catch (err) {
      await logManualAction(interaction.client, {
        executor: interaction.user,
        target: user,
        action: 'kick',
        reason,
        success: false,
        error: err.message
      });
      return interaction.editReply(`Falha no kick: ${err.message}`);
    }
  }
};

export const unkickCommand = {
  data: new SlashCommandBuilder()
    .setName('unkick')
    .setDescription('Gera convite de readmissão para usuário expulso (não banido)')
    .addStringOption((o) =>
      o.setName('usuario_id').setDescription('ID do usuário').setRequired(true)
    )
    .setDefaultMemberPermissions(adminDefault.defaultMemberPermissions),
  async execute(interaction) {
    const gate = assertAdmin(interaction);
    if (!gate.ok) return interaction.reply({ content: gate.message, ephemeral: true });
    const id = interaction.options.getString('usuario_id', true).trim();
    if (!/^\d{15,20}$/.test(id)) {
      return interaction.reply({ content: 'ID inválido.', ephemeral: true });
    }
    await interaction.deferReply({ ephemeral: true });
    try {
      const member = await interaction.guild.members.fetch(id).catch(() => null);
      if (member) {
        return interaction.editReply('Este usuário já está no servidor.');
      }
      const ban = await interaction.guild.bans.fetch(id).catch(() => null);
      if (ban) {
        return interaction.editReply(
          'Este usuário está **banido**. Use `/unban` antes de gerar convite de readmissão.'
        );
      }

      const channelId = settings.moderation?.reinviteChannelId;
      if (!channelId) {
        return interaction.editReply(
          'REINVITE_CHANNEL_ID não configurado. Defina um canal para criar o convite.'
        );
      }
      const channel = await interaction.guild.channels.fetch(channelId).catch(() => null);
      if (!channel || channel.type !== ChannelType.GuildText) {
        return interaction.editReply('Canal de convite inválido ou inacessível.');
      }

      const invite = await channel.createInvite({
        maxUses: 1,
        maxAge: 24 * 60 * 60,
        unique: true,
        reason: `Readmissão (unkick) por ${interaction.user.tag} para ${id}`
      });

      await logManualAction(interaction.client, {
        executor: interaction.user,
        target: { id },
        action: 'unkick/reinvite',
        reason: 'Convite único 24h gerado',
        success: true
      });

      return interaction.editReply(
        `Convite de readmissão (1 uso, 24h):\n${invite.url}\n\nO usuário precisa aceitar o link para voltar. Se estiver banido, use \`/unban\` primeiro.`
      );
    } catch (err) {
      await logManualAction(interaction.client, {
        executor: interaction.user,
        target: { id },
        action: 'unkick/reinvite',
        reason: '',
        success: false,
        error: err.message
      });
      return interaction.editReply(`Falha ao gerar convite: ${err.message}`);
    }
  }
};

export const muteCommand = {
  data: new SlashCommandBuilder()
    .setName('mute')
    .setDescription('Aplica timeout (castigo) a um integrante')
    .addUserOption((o) => o.setName('usuario').setDescription('Usuário').setRequired(true))
    .addIntegerOption((o) =>
      o.setName('quantidade').setDescription('Quantidade de tempo').setRequired(true).setMinValue(1)
    )
    .addStringOption((o) =>
      o
        .setName('unidade')
        .setDescription('Unidade')
        .setRequired(true)
        .addChoices(
          { name: 'minutos', value: 'minutes' },
          { name: 'horas', value: 'hours' },
          { name: 'dias', value: 'days' }
        )
    )
    .addStringOption((o) => o.setName('motivo').setDescription('Motivo').setRequired(true))
    .setDefaultMemberPermissions(adminDefault.defaultMemberPermissions),
  async execute(interaction) {
    const gate = assertAdmin(interaction);
    if (!gate.ok) return interaction.reply({ content: gate.message, ephemeral: true });
    const user = interaction.options.getUser('usuario', true);
    const amount = interaction.options.getInteger('quantidade', true);
    const unit = interaction.options.getString('unidade', true);
    const reason = interaction.options.getString('motivo', true).slice(0, 400);
    const durationMs = parseDurationToMs(amount, unit);
    if (!durationMs || durationMs > DISCORD_MAX_TIMEOUT_MS) {
      return interaction.reply({
        content: 'Duração inválida ou acima do limite do Discord (28 dias).',
        ephemeral: true
      });
    }
    await interaction.deferReply({ ephemeral: true });
    try {
      const member = await interaction.guild.members.fetch(user.id);
      const h = botCanModerate(interaction.guild, member, interaction.guild.members.me);
      if (!h.ok) {
        await logManualAction(interaction.client, {
          executor: interaction.user,
          target: user,
          action: 'mute',
          reason,
          durationMs,
          success: false,
          error: h.reason
        });
        return interaction.editReply(`Não posso aplicar timeout: ${h.reason}`);
      }
      await member.timeout(durationMs, `[${interaction.user.tag}] ${reason}`.slice(0, 500));
      await logManualAction(interaction.client, {
        executor: interaction.user,
        target: user,
        action: 'mute',
        reason,
        durationMs,
        success: true
      });
      return interaction.editReply(
        `Timeout de **${formatDurationHuman(durationMs)}** aplicado a **${user.tag}**.`
      );
    } catch (err) {
      await logManualAction(interaction.client, {
        executor: interaction.user,
        target: user,
        action: 'mute',
        reason,
        durationMs,
        success: false,
        error: err.message
      });
      return interaction.editReply(`Falha no mute: ${err.message}`);
    }
  }
};

export const unmuteCommand = {
  data: new SlashCommandBuilder()
    .setName('unmute')
    .setDescription('Remove o timeout de um integrante')
    .addUserOption((o) => o.setName('usuario').setDescription('Usuário').setRequired(true))
    .addStringOption((o) => o.setName('motivo').setDescription('Motivo').setRequired(false))
    .setDefaultMemberPermissions(adminDefault.defaultMemberPermissions),
  async execute(interaction) {
    const gate = assertAdmin(interaction);
    if (!gate.ok) return interaction.reply({ content: gate.message, ephemeral: true });
    const user = interaction.options.getUser('usuario', true);
    const reason = (interaction.options.getString('motivo') || 'Timeout removido').slice(0, 400);
    await interaction.deferReply({ ephemeral: true });
    try {
      const member = await interaction.guild.members.fetch(user.id);
      if (!member.communicationDisabledUntil || member.communicationDisabledUntil < new Date()) {
        return interaction.editReply('Este usuário não possui timeout ativo.');
      }
      await member.timeout(null, `[${interaction.user.tag}] ${reason}`.slice(0, 500));
      await logManualAction(interaction.client, {
        executor: interaction.user,
        target: user,
        action: 'unmute',
        reason,
        success: true
      });
      return interaction.editReply(`Timeout removido de **${user.tag}**.`);
    } catch (err) {
      await logManualAction(interaction.client, {
        executor: interaction.user,
        target: user,
        action: 'unmute',
        reason,
        success: false,
        error: err.message
      });
      return interaction.editReply(`Falha no unmute: ${err.message}`);
    }
  }
};

export const allModCommands = [
  banCommand,
  unbanCommand,
  kickCommand,
  unkickCommand,
  muteCommand,
  unmuteCommand
];
