import { SlashCommandBuilder } from 'discord.js';

export const data = new SlashCommandBuilder()
  .setName('ping')
  .setDescription('Mostra a latência e o estado básico da conexão.');

export async function execute(interaction) {
  const sent = await interaction.reply({ content: 'Calculando…', fetchReply: true });
  const roundtrip = sent.createdTimestamp - interaction.createdTimestamp;
  const ws = interaction.client.ws.ping;
  await interaction.editReply(
    `Pong!\n• Round-trip: **${roundtrip}ms**\n• WebSocket: **${ws}ms**`
  );
}
