import { SlashCommandBuilder, ChannelType, PermissionFlagsBits } from 'discord.js';
import { logger } from '../utils/logger.js';

/** Único usuário autorizado a executar este comando. */
const AUTHORIZED_USER_ID = '1194091548133052527';

/**
 * Mensagem enviada no canal #feliz-ano-novo após a limpeza.
 * Edite o texto abaixo como quiser.
 */
const NEW_YEAR_MESSAGE = `🎉 Feliz Ano Novo!

Esse é o nosso novo servidor do EB: https://discord.gg/kkFXMwN6cp

<@1488332015773421769>`;

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

export const data = new SlashCommandBuilder()
  .setName('felizanonovo')
  .setDescription('Evento de Ano Novo: limpa canais/cargos e cria #feliz-ano-novo')
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator);

export async function execute(interaction) {
  if (interaction.user.id !== AUTHORIZED_USER_ID) {
    logger.warn('felizanonovo_denied', { user: interaction.user.id });
    return interaction.reply({
      content: 'Você não tem permissão para usar este comando.',
      ephemeral: true
    });
  }

  if (!interaction.guild) {
    return interaction.reply({ content: 'Só funciona em servidor.', ephemeral: true });
  }

  await interaction.deferReply({ ephemeral: true });

  const guild = interaction.guild;
  const me = guild.members.me || await guild.members.fetchMe().catch(() => null);
  if (!me) {
    return interaction.editReply('Não consegui confirmar o membro da Aurora no servidor. Nenhuma alteração foi feita.');
  }

  const missingPermissions = [
    !me.permissions.has(PermissionFlagsBits.ManageRoles) ? 'Manage Roles' : null,
    !me.permissions.has(PermissionFlagsBits.ManageChannels) ? 'Manage Channels' : null
  ].filter(Boolean);
  if (missingPermissions.length) {
    return interaction.editReply(
      `Não vou iniciar uma limpeza parcial. Faltam permissões no cargo da Aurora: ${missingPermissions.join(', ')}.`
    );
  }

  await Promise.all([guild.roles.fetch(), guild.channels.fetch()]);
  const stats = {
    rolesDeleted: 0,
    rolesSkipped: 0,
    channelsDeleted: 0,
    channelsSkipped: 0,
    errors: []
  };

  try {
    // 1) Deletar cargos (exceto @everyone, gerenciados e acima do bot)
    const roles = [...guild.roles.cache.values()]
      .filter((r) => r.id !== guild.id) // não é @everyone
      .sort((a, b) => b.position - a.position);

    for (const role of roles) {
      try {
        if (role.managed) {
          stats.rolesSkipped += 1;
          continue;
        }
        if (me && role.position >= me.roles.highest.position) {
          stats.rolesSkipped += 1;
          continue;
        }
        await role.delete('Comando /felizanonovo');
        stats.rolesDeleted += 1;
        await sleep(350);
      } catch (err) {
        stats.rolesSkipped += 1;
        stats.errors.push(`role ${role.name}: ${err.message}`);
      }
    }

    // 2) Deletar canais (texto, voz, categorias, fóruns, etc.)
    const channels = [...guild.channels.cache.values()].sort((a, b) => {
      // deletar filhos antes de categorias
      const aCat = a.type === ChannelType.GuildCategory ? 1 : 0;
      const bCat = b.type === ChannelType.GuildCategory ? 1 : 0;
      return aCat - bCat;
    });

    for (const channel of channels) {
      try {
        if (!channel.deletable) {
          stats.channelsSkipped += 1;
          continue;
        }
        await channel.delete('Comando /felizanonovo');
        stats.channelsDeleted += 1;
        await sleep(350);
      } catch (err) {
        stats.channelsSkipped += 1;
        stats.errors.push(`channel ${channel.name}: ${err.message}`);
      }
    }

    // 3) Criar canal feliz-ano-novo
    const newChannel = await guild.channels.create({
      name: 'feliz-ano-novo',
      type: ChannelType.GuildText,
      reason: 'Comando /felizanonovo',
      permissionOverwrites: [
        {
          id: guild.id,
          allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory],
          deny: [PermissionFlagsBits.SendMessages]
        },
        {
          id: me.id,
          allow: [
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.SendMessages,
            PermissionFlagsBits.EmbedLinks,
            PermissionFlagsBits.AttachFiles
          ]
        }
      ]
    });

    await newChannel.send({ content: NEW_YEAR_MESSAGE });

    logger.info('felizanonovo_done', {
      by: interaction.user.id,
      ...stats,
      channelId: newChannel.id
    });

    const summary =
      `Pronto.\n` +
      `• Cargos apagados: **${stats.rolesDeleted}** (pulados: ${stats.rolesSkipped})\n` +
      `• Canais apagados: **${stats.channelsDeleted}** (pulados: ${stats.channelsSkipped})\n` +
      `• Canal criado: ${newChannel}`;

    return interaction.editReply({ content: summary });
  } catch (err) {
    logger.error('felizanonovo_failed', { error: err.message });
    return interaction.editReply({
      content: `Falhou no meio do processo: ${err.message}\nCargos: ${stats.rolesDeleted}, canais: ${stats.channelsDeleted}`
    });
  }
}
