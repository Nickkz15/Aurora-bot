import { handleReportModal } from '../commands/reportar.js';
import { logger } from '../utils/logger.js';

export async function handleInteractionCreate(interaction, commands) {
  try {
    if (interaction.isModalSubmit() && interaction.customId === 'aurora_report_modal') {
      await handleReportModal(interaction);
      return;
    }

    if (!interaction.isChatInputCommand()) return;

    const command = commands.get(interaction.commandName);
    if (!command) return;

    await command.execute(interaction);
  } catch (err) {
    logger.error('interaction_error', {
      command: interaction.commandName,
      error: err.message
    });
    const payload = {
      content: 'Deu ruim ao executar esse comando. Tenta de novo em instantes.',
      ephemeral: true
    };
    try {
      if (interaction.replied || interaction.deferred) {
        await interaction.followUp(payload);
      } else {
        await interaction.reply(payload);
      }
    } catch {
      /* ignore */
    }
  }
}
