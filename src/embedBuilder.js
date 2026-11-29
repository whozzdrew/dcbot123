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
  });

  const attachment = new AttachmentBuilder(cardBuffer, { name: 'result.png' });

  // Format skills section
  const skillLines = skills.map(s => `${s.emoji} **${s.name}** ${s.formattedStars}`);
  skillLines.push(`🏅 **Total** \`${totalStars}/${maxPossibleStars}\``);
  skillLines.push(`\`1 star = 1 ELO · ${totalStars} stars = +${totalStars} ELO\``);

  const playerDisplay = player.id ? `<@${player.id}>` : (player.mention || `**${cleanPlayerName}**`);
  const testerDisplay = tester.id ? `<@${tester.id}>` : (tester.mention || `**${cleanTesterName}**`);

  const embed = new EmbedBuilder()
    .setColor(0x28db8b)
    .setTitle(`🧪 Evaluation • ${cleanPlayerIgn}`)
    .setDescription(`Player ${playerDisplay} • Tester ${testerDisplay}\n\n**Skills**\n${skillLines.join('\n')}`)
    .setImage('attachment://result.png');

  const evaluatorName = evaluator ? (evaluator.tag || evaluator.username || evaluator.name) : cleanTesterName;

  embed.setFooter({
    text: `Evaluated by ${evaluatorName}\nRankBot made by Drew (whozdrew)`,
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
