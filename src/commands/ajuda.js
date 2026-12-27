import { SlashCommandBuilder } from 'discord.js';
import { buildHelpEmbed } from '../systems/serverHelper.js';

export const data = new SlashCommandBuilder()
  .setName('ajuda')
  .setDescription('Mostra ajuda rápida da Aurora.');

export async function execute(interaction) {
  await interaction.reply({ embeds: [buildHelpEmbed()], ephemeral: true });
}
