/**
 * Static server information for Aurora.
 * Edit this file to match your Discord server.
 * Do not invent rules or channels that do not exist.
 */

export const serverInfo = {
  name: 'Servidor',
  description:
    'Comunidade Discord. Edite este arquivo (src/config/serverInfo.js) com as informações reais do seu servidor.',

  rules: [
    'Respeite todos os membros.',
    'Não faça spam, flood ou divulgação não autorizada.',
    'Não compartilhe conteúdo ilegal, ofensivo ou NSFW fora dos canais apropriados.',
    'Siga as orientações da equipe de moderação.',
    'Use os canais de acordo com o propósito de cada um.'
  ],

  entryInfo:
    'Leia as regras, apresente-se se houver canal de apresentação e divirta-se. Em caso de dúvida, use /reportar ou fale com a equipe.',

  orientations: [
    'Novos membros: confira as regras e os canais de anúncios.',
    'Dúvidas sobre o servidor: use /aurora ajuda ou /reportar.',
    'Problemas técnicos ou denúncias: use /reportar para encaminhar à equipe.'
  ],

  officialLinks: [
    // { label: 'Site', url: 'https://exemplo.com' }
  ],

  importantChannels: [
    // { name: '#regras', description: 'Regras do servidor' },
    // { name: '#geral', description: 'Conversa principal' }
  ],

  helpText: `**Como a Aurora pode ajudar**
• Conversar de forma natural (menção ou resposta às mensagens dela)
• /aurora ajuda — lista de funcionalidades
• /aurora sobre — quem é a Aurora
• /aurora status — estado do bot (sem segredos)
• /ping — latência
• /reportar — enviar dúvida, problema ou denúncia à equipe

A Aurora não aplica punições. Moderação e registros administrativos são apenas observacionais.`
};

export default serverInfo;
