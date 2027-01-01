import {
  SlashCommandBuilder,
  PermissionFlagsBits,
  EmbedBuilder,
  Colors
} from 'discord.js';
import { settings } from '../config/settings.js';
import { env } from '../config/env.js';
import { buildAboutEmbed, buildHelpEmbed } from '../systems/serverHelper.js';
import { getLogsStatus } from '../systems/moderationLogs.js';
import { conversationMemory } from '../systems/conversationMemory.js';
import { isGuildAdmin } from '../utils/permissions.js';

export const data = new SlashCommandBuilder()
  .setName('aurora')
  .setDescription('Comandos da Aurora')
  .addSubcommand((s) => s.setName('ajuda').setDescription('Apresenta as funcionalidades'))
  .addSubcommand((s) => s.setName('sobre').setDescription('Apresenta a personagem'))
  .addSubcommand((s) =>
    s.setName('status').setDescription('Estado de funcionamento (sem segredos)')
  )
  .addSubcommand((s) =>
    s
      .setName('configurar')
      .setDescription('Instruções de configuração (admin)')
  )
  .addSubcommand((s) =>
    s.setName('logs').setDescription('Estado das categorias de registro (admin)')
  )
  .addSubcommand((s) =>
    s
      .setName('logs-testar')
      .setDescription('Envia mensagem de teste ao canal de logs de membros (admin)')
  )
  .addSubcommand((s) =>
    s.setName('canais').setDescription('Canais de conversa autorizados (admin)')
  );

export async function execute(interaction) {
  const sub = interaction.options.getSubcommand();

  if (sub === 'ajuda') {
    await interaction.reply({ embeds: [buildHelpEmbed()], ephemeral: true });
    return;
  }

  if (sub === 'sobre') {
    await interaction.reply({ embeds: [buildAboutEmbed()] });
    return;
  }

  if (sub === 'status') {
    const provider = settings.aiProvider;
    const fallback = settings.aiFallbackProvider;
    const embed = new EmbedBuilder()
      .setColor(Colors.Blurple)
      .setTitle('Status — Aurora')
      .addFields(
        { name: 'Ambiente', value: env.NODE_ENV, inline: true },
        { name: 'Modo de resposta', value: settings.replyMode, inline: true },
        {
          name: 'Espontânea',
          value: settings.allowSpontaneous ? 'sim' : 'não',
          inline: true
        },
        { name: 'Provedor IA', value: provider, inline: true },
        { name: 'Fallback IA', value: fallback || '—', inline: true },
        {
          name: 'Canais autorizados',
          value: String(settings.allowedChannels.size || 'todos*'),
          inline: true
        },
        {
          name: 'Sessões em memória',
          value: String(conversationMemory.size()),
          inline: true
        },
        {
          name: 'Histórico por usuário',
          value: `${settings.maxHistoryTurns} interações`,
          inline: true
        },
        {
          name: 'Cooldown',
          value: `${settings.cooldownMs}ms`,
          inline: true
        }
      )
      .setFooter({ text: 'Nenhum token ou chave é exibido aqui.' })
      .setTimestamp();
    await interaction.reply({ embeds: [embed], ephemeral: true });
    return;
  }

  // Admin subcommands
  if (!isGuildAdmin(interaction.member)) {
    await interaction.reply({
      content: 'Esse subcomando é só pra quem tem permissão de gerenciar o servidor.',
      ephemeral: true
    });
    return;
  }

  if (sub === 'configurar') {
    const text =
      '**Configuração permanente**\n' +
      'Tudo é feito por variáveis de ambiente (Railway / `.env` local).\n\n' +
      '• Discord: `DISCORD_TOKEN`, `DISCORD_CLIENT_ID`, `DISCORD_GUILD_ID`\n' +
      '• IA: `AI_PROVIDER`, `GEMINI_API_KEY`, `XAI_API_KEY`, modelos\n' +
      '• Canais de conversa: `AI_ALLOWED_CHANNEL_IDS` (IDs separados por vírgula)\n' +
      '• Modo: `AI_REPLY_MODE=mention_or_reply` | `mention` | use `AI_ALLOW_SPONTANEOUS=true`\n' +
      '• Logs: `LOG_*_ENABLED`, `LOG_*_CHANNEL_ID`, `LOG_MESSAGE_CONTENT`\n' +
      '• Boas-vindas: `WELCOME_ENABLED`, `WELCOME_CHANNEL_ID`\n' +
      '• Denúncias: `REPORT_CHANNEL_ID`\n\n' +
      'Veja o arquivo `.env.example` e o README para a lista completa.\n' +
      'Depois de alterar variáveis no Railway, reinicie o serviço.';
    await interaction.reply({ content: text, ephemeral: true });
    return;
  }

  if (sub === 'logs') {
    const st = getLogsStatus();
    const lines = Object.entries(st).map(([k, v]) => {
      const extra =
        k === 'messages' ? ` | conteúdo: ${v.includeContent ? 'sim' : 'não'}` : '';
      return `• **${k}**: ${v.enabled ? 'ativo' : 'off'} | canal: \`${v.channelId || '—'}\`${extra}`;
    });
    await interaction.reply({
      content: '**Logs administrativos**\n' + lines.join('\n'),
      ephemeral: true
    });
    return;
  }

  if (sub === 'logs-testar') {
    const channelId = settings.logs.members.channelId;
    if (!channelId) {
      await interaction.reply({
        content: 'LOG_MEMBERS_CHANNEL_ID não configurado.',
        ephemeral: true
      });
      return;
    }
    try {
      const ch = await interaction.client.channels.fetch(channelId);
      await ch.send({
        embeds: [
          new EmbedBuilder()
            .setColor(Colors.Green)
            .setTitle('Teste de log — Aurora')
            .setDescription(`Solicitado por ${interaction.user.tag}`)
            .setTimestamp()
        ]
      });
      await interaction.reply({ content: 'Mensagem de teste enviada.', ephemeral: true });
    } catch (err) {
      await interaction.reply({
        content: `Falha ao enviar teste: ${err.message}`,
        ephemeral: true
      });
    }
    return;
  }

  if (sub === 'canais') {
    const ids = [...settings.allowedChannels];
    const text =
      ids.length === 0
        ? 'A lista `AI_ALLOWED_CHANNEL_IDS` está vazia. Isso significa que não há restrição por canal: a Aurora pode responder em qualquer canal do servidor configurado, respeitando o modo de resposta.'
        : ids.map((id) => `• <#${id}> (\`${id}\`)`).join('\n');
    await interaction.reply({
      content: `**Canais autorizados para conversa**\n${text}`,
      ephemeral: true
    });
  }
}
