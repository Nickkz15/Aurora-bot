import { EmbedBuilder, Colors } from 'discord.js';

export function baseEmbed(title, description, color = Colors.Blurple) {
  return new EmbedBuilder()
    .setColor(color)
    .setTitle(title)
    .setDescription(description || null)
    .setTimestamp();
}

export function logEmbed({ title, description, fields = [], color = Colors.Grey }) {
  const embed = new EmbedBuilder().setColor(color).setTitle(title).setTimestamp();
  if (description) embed.setDescription(description);
  if (fields.length) embed.addFields(fields.filter((f) => f && f.name));
  return embed;
}

export function errorEmbed(message) {
  return baseEmbed('Erro', message, Colors.Red);
}

export function successEmbed(message) {
  return baseEmbed('Ok', message, Colors.Green);
}
