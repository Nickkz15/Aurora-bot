import { serverInfo } from '../config/serverInfo.js';
import { EmbedBuilder, Colors } from 'discord.js';

export function buildAboutEmbed() {
  return new EmbedBuilder()
    .setColor(Colors.Blurple)
    .setTitle('Aurora')
    .setDescription(
      'Oi! Eu sou a **Aurora**, 20 anos, irmã da Kaori — mas com meu próprio jeito.\n\n' +
        'Sou extrovertida, engraçada e adoro conversar, comida, refrigerante, jogos e viagens. ' +
        'Estou aqui pra fazer companhia, zoar (quando der) e ajudar com o básico do servidor.\n\n' +
        'Me chama com menção ou respondendo minhas mensagens. O resto a gente improvisar.'
    )
    .setFooter({ text: 'Personalidade > burocracia' })
    .setTimestamp();
}

export function buildHelpEmbed() {
  return new EmbedBuilder()
    .setColor(Colors.Green)
    .setTitle('Ajuda — Aurora')
    .setDescription(serverInfo.helpText)
    .addFields(
      {
        name: 'Servidor',
        value:
          `**${serverInfo.name}**\n${serverInfo.description}\n\n` +
          (serverInfo.rules?.length
            ? '**Regras (resumo):**\n' + serverInfo.rules.map((r, i) => `${i + 1}. ${r}`).join('\n')
            : 'Regras: edite `src/config/serverInfo.js`.')
      }
    )
    .setTimestamp();
}

export function buildServerInfoText() {
  const lines = [
    `**${serverInfo.name}**`,
    serverInfo.description,
    '',
    '**Regras:**',
    ...(serverInfo.rules || []).map((r, i) => `${i + 1}. ${r}`),
    '',
    serverInfo.entryInfo || ''
  ];
  if (serverInfo.orientations?.length) {
    lines.push('', '**Orientações:**', ...serverInfo.orientations.map((o) => `• ${o}`));
  }
  return lines.filter(Boolean).join('\n');
}
