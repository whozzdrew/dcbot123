const {
  EmbedBuilder,
  AttachmentBuilder,
} = require('discord.js');
const { generateResultCard } = require('./cardGenerator');

const DREW_INVITE_URL = 'https://discord.gg/invite/UP5Njtc53z';

/**
 * Builds the Discord Embed and Image Attachment
 * matching the original SSTiers layout
 */
async function buildRankEvaluation({
  tester,
  player,
  skills,
  totalStars,
  maxPossibleStars,
  finalElo,
  eloDiff,
  oldRank = 'Unranked',
  customTier = null,
  evaluator = null,
}) {
  const cleanTesterName = (tester.name || 'Tester').replace(/^@/, '');
  const cleanPlayerName = (player.name || 'Player').replace(/^@/, '');
  const cleanTesterIgn = (tester.ign || cleanTesterName);
  const cleanPlayerIgn = (player.ign || cleanPlayerName);

  // Generate Card Buffer
  const cardBuffer = await generateResultCard({
    tester: {
      name: cleanTesterName,
      role: 'TESTER',
      ign: cleanTesterIgn,
      avatarUrl: tester.avatarUrl,
    },
    player: {
      name: cleanPlayerName,
      role: 'PLAYER',
      ign: cleanPlayerIgn,
      avatarUrl: player.avatarUrl,
    },
    elo: finalElo,
    eloDiff: eloDiff,
    oldRank: oldRank,
    tier: customTier,
    totalStars: totalStars,
    maxPossibleStars: maxPossibleStars,
  });

  const attachment = new AttachmentBuilder(cardBuffer, { name: 'result.png' });

  // Format skills section
  const skillLines = skills.map(s => `${s.emoji} **${s.name}** ${s.formattedStars}`);
  skillLines.push(`🏅 **Total** \`${totalStars}/${maxPossibleStars}\``);
  skillLines.push(`\`1 star = 1 ELO · ${totalStars} stars = +${totalStars} ELO\``);

  const playerDisplay = player.id ? `<@${player.id}>` : (player.mention || `**${cleanPlayerName}**`);
  const testerDisplay = tester.id ? `<@${tester.id}>` : (tester.mention || `**${cleanTesterName}**`);
  const evaluatorName = evaluator ? (evaluator.tag || evaluator.username || evaluator.name) : cleanTesterName;

  // Build description matching reference with clickable invite link
  const description = [
    `Player ${playerDisplay} • Tester ${testerDisplay}`,
    '',
    '**Skills**',
    ...skillLines,
    '',
    `Evaluated by ${evaluatorName}`,
    `**[RankBot made by Drew (whozdrew)](${DREW_INVITE_URL})**`,
  ].join('\n');

  // Dark embed color (0x2b2d31) so there is no bright distracting vertical bar
  const embed = new EmbedBuilder()
    .setColor(0x2b2d31)
    .setAuthor({
      name: 'GVG TIERS',
      url: DREW_INVITE_URL,
    })
    .setTitle(`⚗️ Evaluation • ${cleanPlayerIgn}`)
    .setDescription(description);

  if (evaluator?.displayAvatarURL) {
    embed.setFooter({
      text: `Evaluated by ${evaluatorName}`,
      iconURL: evaluator.displayAvatarURL({ extension: 'png' }),
    });
  }

  return {
    files: [attachment],
    embeds: [embed],
  };
}

module.exports = {
  buildRankEvaluation,
  DREW_INVITE_URL,
};
