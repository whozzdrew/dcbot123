const { EmbedBuilder, AttachmentBuilder } = require('discord.js');
const { generateResultCard } = require('./cardGenerator');

/**
 * Builds the Discord Embed and Card Attachment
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
  branding = { name: 'SSTiers by MeowTools', link: 'sstiers.cc' }
}) {
  // Generate Card Buffer
  const cardBuffer = await generateResultCard({
    tester: {
      name: tester.name.replace(/^@/, ''),
      role: tester.role || 'TESTER',
      ign: (tester.ign || tester.name).replace(/^@/, ''),
      avatarUrl: tester.avatarUrl,
    },
    player: {
      name: player.name.replace(/^@/, ''),
      role: player.role || 'PLAYER',
      ign: (player.ign || player.name).replace(/^@/, ''),
      avatarUrl: player.avatarUrl,
    },
    elo: finalElo,
    eloDiff: eloDiff,
    oldRank: oldRank,
  });

  const attachment = new AttachmentBuilder(cardBuffer, { name: 'result.png' });

  // Format skills section
  const skillLines = skills.map(s => `${s.emoji} **${s.name}** ${s.formattedStars}`);
  skillLines.push(`🏅 **Total** \`${totalStars}/${maxPossibleStars}\``);
  skillLines.push(`\`1 star = 1 ELO · ${totalStars} stars = +${totalStars} ELO\``);

  const playerDisplay = player.id ? `<@${player.id}>` : (player.mention || `**${player.name}**`);
  const testerDisplay = tester.id ? `<@${tester.id}>` : (tester.mention || `**${tester.name}**`);
  const cleanPlayerIgn = (player.ign || player.name).replace(/^@/, '');

  const embed = new EmbedBuilder()
    .setColor(0x28db8b)
    .setTitle(`🧪 Evaluation • ${cleanPlayerIgn}`)
    .setDescription(`Player ${playerDisplay} • Tester ${testerDisplay}\n\n**Skills**\n${skillLines.join('\n')}`)
    .setImage('attachment://result.png');

  const evaluatorName = evaluator ? (evaluator.tag || evaluator.username || evaluator.name) : cleanPlayerIgn;
  const footerLines = [
    `Evaluated by ${evaluatorName}`,
    branding.name,
    `-> ${branding.link} <-`
  ].filter(Boolean);

  embed.setFooter({
    text: footerLines.join('\n'),
    iconURL: evaluator?.displayAvatarURL ? evaluator.displayAvatarURL({ extension: 'png' }) : undefined,
  });

  return {
    embeds: [embed],
    files: [attachment],
  };
}

module.exports = {
  buildRankEvaluation,
};
