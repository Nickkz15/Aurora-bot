import {
  SlashCommandBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ActionRowBuilder,
  EmbedBuilder,
  Colors
} from 'discord.js';
import { settings } from '../config/settings.js';

export const data = new SlashCommandBuilder()
  .setName('reportar')
  .setDescription('Encaminha dúvida, problema ou denúncia à equipe administrativa.');

export async function execute(interaction) {
  const modal = new ModalBuilder().setCustomId('aurora_report_modal').setTitle('Reportar / Dúvida');

  const subject = new TextInputBuilder()
    .setCustomId('subject')
    .setLabel('Assunto')
    .setStyle(TextInputStyle.Short)
    .setRequired(true)
    .setMaxLength(100);

  const details = new TextInputBuilder()
    .setCustomId('details')
    .setLabel('Detalhes')
    .setStyle(TextInputStyle.Paragraph)
    .setRequired(true)
    .setMaxLength(1500);

  modal.addComponents(
    new ActionRowBuilder().addComponents(subject),
    new ActionRowBuilder().addComponents(details)
  );

  await interaction.showModal(modal);
}

export async function handleReportModal(interaction) {
  const subject = interaction.fields.getTextInputValue('subject');
  const details = interaction.fields.getTextInputValue('details');

  if (!settings.reportChannelId) {
    await interaction.reply({
      content:
        'O canal de denúncias ainda não foi configurado (REPORT_CHANNEL_ID). Avise a administração.',
      ephemeral: true
    });
    return;
  }

  try {
    const channel = await interaction.client.channels.fetch(settings.reportChannelId).catch(() => null);
    if (!channel?.isTextBased?.()) {
      await interaction.reply({
        content: 'Não consegui enviar ao canal de denúncias. Avise a administração.',
        ephemeral: true
      });
      return;
    }

    const embed = new EmbedBuilder()
      .setColor(Colors.Orange)
      .setTitle('Novo reporte')
      .addFields(
        { name: 'De', value: `${interaction.user.tag} (\`${interaction.user.id}\`)`, inline: true },
        { name: 'Assunto', value: subject },
        { name: 'Detalhes', value: details }
      )
      .setTimestamp();

    await channel.send({ embeds: [embed] });
    await interaction.reply({
      content: 'Pronto! Encaminhei pra equipe. Obrigada por avisar.',
      ephemeral: true
    });
  } catch {
    await interaction.reply({
      content: 'Falhou ao enviar o reporte. Tenta de novo ou fala com a staff.',
      ephemeral: true
    });
  }
}
