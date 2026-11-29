const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');

const rankCommand = new SlashCommandBuilder()
  .setName('rank')
  .setDescription('Evaluate and rank a player with custom skills and test card (Admin only)')
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
  .addStringOption(option =>
    option
      .setName('query')
      .setDescription('Command input, e.g. @Drew vs @zxcv speed:2 iq:1 gamesense:3')
      .setRequired(true)
  )
  .addStringOption(option =>
    option
      .setName('ign')
      .setDescription('Player in-game name (optional, can also be put in query)')
      .setRequired(false)
  )
  .addStringOption(option =>
    option
      .setName('old_rank')
      .setDescription('Previous rank (default: Unranked)')
      .setRequired(false)
  )
  .addIntegerOption(option =>
    option
      .setName('base_elo')
      .setDescription('Base starting ELO (default: 100)')
      .setRequired(false)
  );

const helpCommand = new SlashCommandBuilder()
  .setName('rankhelp')
  .setDescription('Get help and examples on how to use the /rank command');

module.exports = {
  commands: [rankCommand, helpCommand],
  rankCommand,
  helpCommand,
};
