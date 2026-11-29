require('dotenv').config();
const {
  Client,
  GatewayIntentBits,
  REST,
  Routes,
  EmbedBuilder,
  PermissionFlagsBits,
} = require('discord.js');
const { parseRankInput } = require('./src/parser');
const { buildRankEvaluation } = require('./src/embedBuilder');
const { commands } = require('./src/commands');
const { getPlayer, savePlayer, resetPlayer } = require('./src/db');
const { getTier } = require('./src/cardGenerator');

const token = process.env.DISCORD_TOKEN;
const clientId = process.env.CLIENT_ID;
const guildId = process.env.GUILD_ID;

/**
 * Resolves user object details (Avatar URL, displayName) for a parsed token
 */
async function resolveUserDetails(client, userToken, guild = null) {
  if (!userToken) return null;

  if (userToken.id) {
    try {
      if (guild) {
        const member = await guild.members.fetch(userToken.id).catch(() => null);
        if (member) {
          return {
            ...userToken,
            name: member.displayName || member.user.username,
            avatarUrl: member.displayAvatarURL({ extension: 'png', size: 256 }),
          };
        }
      }
      const user = await client.users.fetch(userToken.id).catch(() => null);
      if (user) {
        return {
          ...userToken,
          name: user.displayName || user.username,
          avatarUrl: user.displayAvatarURL({ extension: 'png', size: 256 }),
        };
      }
    } catch (err) {
      console.warn(`Could not fetch user ${userToken.id}:`, err.message);
    }
  }

  if (!userToken.id && guild && userToken.name) {
    try {
      const cleanName = userToken.name.replace(/^@/, '').trim().toLowerCase();
      let member = guild.members.cache.find(m =>
        m.displayName.toLowerCase() === cleanName ||
        m.user.username.toLowerCase() === cleanName ||
        m.user.tag.toLowerCase() === cleanName
      );
      if (!member) {
        const results = await guild.members.fetch({ query: userToken.name.replace(/^@/, '').trim(), limit: 1 }).catch(() => null);
        if (results && results.size > 0) {
          member = results.first();
        }
      }
      if (member) {
        return {
          ...userToken,
          id: member.id,
          mention: `<@${member.id}>`,
          name: member.displayName || member.user.username,
          avatarUrl: member.displayAvatarURL({ extension: 'png', size: 256 }),
        };
      }
    } catch (err) {
      console.warn(`Guild search failed for "${userToken.name}":`, err.message);
    }
  }

  return {
    ...userToken,
    name: (userToken.name || 'User').replace(/^@/, ''),
    avatarUrl: null,
  };
}

/**
 * Handles ranking evaluation logic for both slash & text commands
 * with full persistent database support across multiple runs
 */
async function handleRankExecution({
  client,
  inputQuery,
  author,
  guild,
  ignOption = null,
  oldRankOption = null,
  baseEloOption = null,
}) {
  const parsed = parseRankInput(inputQuery, author);

  // Resolve Discord avatars and display names first
  const resolvedTester = await resolveUserDetails(client, parsed.tester, guild);
  const resolvedPlayer = await resolveUserDetails(client, parsed.player, guild);

  if (resolvedTester && !resolvedTester.avatarUrl && author) {
    resolvedTester.avatarUrl = author.displayAvatarURL ? author.displayAvatarURL({ extension: 'png', size: 256 }) : null;
  }

  if (ignOption) resolvedPlayer.ign = ignOption;

  // Database key: player Discord ID if present, else normalized name/IGN
  const playerKey = resolvedPlayer.id || resolvedPlayer.name;
  const existingRecord = getPlayer(playerKey);

  let oldRank = 'Unranked';
  let previousElo = 100;

  if (existingRecord) {
    oldRank = existingRecord.rank || 'Unranked';
    previousElo = existingRecord.elo || 100;
  }

  // Calculate new ELO dynamically
  let finalElo;
  let eloDiff;

  if (baseEloOption) {
    finalElo = baseEloOption + parsed.totalStars;
    eloDiff = `+${finalElo}`;
  } else if (existingRecord) {
    // Player was evaluated previously: add stars to their previous ELO!
    finalElo = previousElo + parsed.totalStars;
    eloDiff = `+${parsed.totalStars}`;
  } else {
    // First evaluation: base 100 + stars
    finalElo = 100 + parsed.totalStars;
    eloDiff = `+${finalElo}`;
  }

  if (oldRankOption) oldRank = oldRankOption;

  // Determine current tier from ratio or explicit tier
  const ratio = parsed.maxPossibleStars > 0 ? (parsed.totalStars / parsed.maxPossibleStars) : 0.4;
  const tierObj = getTier(ratio, parsed.customTier);
  const currentTier = tierObj.label;

  // Persist updated player data
  savePlayer(playerKey, {
    id: resolvedPlayer.id || null,
    name: resolvedPlayer.name,
    ign: resolvedPlayer.ign || resolvedPlayer.name,
    elo: finalElo,
    rank: currentTier,
    evaluations: (existingRecord?.evaluations || 0) + 1,
    lastTestedBy: author.displayName || author.username,
  });

  return buildRankEvaluation({
    tester: resolvedTester,
    player: resolvedPlayer,
    skills: parsed.skills,
    totalStars: parsed.totalStars,
    maxPossibleStars: parsed.maxPossibleStars,
    finalElo: finalElo,
    eloDiff: eloDiff,
    oldRank: oldRank,
    customTier: currentTier,
    evaluator: author,
  });
}

function getHelpEmbed() {
  return new EmbedBuilder()
    .setColor(0x5970ff)
    .setTitle('🏆 GVG TIERS - Bot Guide')
    .setDescription('Easily evaluate and rank players with persistent ELO tracking and result cards!')
    .addFields(
      {
        name: '📌 Basic Usage (Admin only)',
        value: '`/rank query: Drew vs $ Cory speed:2 iq:1 game:5`\nor in chat:\n`!rank Drew vs $ Cory speed:2 iq:1 game:5`',
      },
      {
        name: '📈 Persistent ELO',
        value: 'Every time you evaluate a player, their previous rank and ELO are loaded automatically and updated with the new test points!',
      },
      {
        name: '🔄 Resetting a Player',
        value: '`/resetrank player: $ Cory` or `!resetrank $ Cory` to reset their ELO and rank back to Unranked.',
      },
      {
        name: '🏷️ Role Tagging & Custom Skills',
        value: '`@drew:tester vs $ Cory:player speed:3 gameplay:4`\nPut whatever skills you want with `:1` to `:5` stars.',
      }
    )
    .setFooter({ text: 'RankBot made by Drew (whozdrew)' });
}

function attachListeners(client) {
  // Bot Ready Event
  client.once('ready', async () => {
    console.log(`✅ Logged in as ${client.user.tag}!`);

    // Register slash commands
    if (token && clientId) {
      const rest = new REST({ version: '10' }).setToken(token);
      try {
        console.log('Registering slash commands...');
        const commandData = commands.map(c => c.toJSON());
        if (guildId) {
          await rest.put(Routes.applicationGuildCommands(clientId, guildId), { body: commandData });
          console.log(`✅ Successfully registered commands to test guild: ${guildId}`);
        } else {
          await rest.put(Routes.applicationCommands(clientId), { body: commandData });
          console.log('✅ Successfully registered global commands.');
        }
      } catch (err) {
        console.error('❌ Failed to register slash commands:', err);
      }
    }
  });

  // Slash Command Interaction Handler
  client.on('interactionCreate', async interaction => {
    if (!interaction.isChatInputCommand()) return;

    if (interaction.commandName === 'rankhelp') {
      return interaction.reply({ embeds: [getHelpEmbed()], flags: 64 });
    }

    if (interaction.commandName === 'resetrank') {
      const isAdmin =
        interaction.memberPermissions?.has(PermissionFlagsBits.Administrator) ||
        interaction.member?.permissions?.has(PermissionFlagsBits.Administrator);

      if (!isAdmin) {
        return interaction.reply({
          content: '❌ **Access Denied:** Only server administrators can use this command.',
          flags: 64,
        });
      }

      const playerInput = interaction.options.getString('player');
      const reset = resetPlayer(playerInput);
      if (reset) {
        return interaction.reply({ content: `✅ Successfully reset rank & ELO for **${playerInput}** to Unranked.` });
      } else {
        return interaction.reply({ content: `⚠️ Player **${playerInput}** had no saved rank data.`, flags: 64 });
      }
    }

    if (interaction.commandName === 'rank') {
      // Admin permission check
      const isAdmin =
        interaction.memberPermissions?.has(PermissionFlagsBits.Administrator) ||
        interaction.member?.permissions?.has(PermissionFlagsBits.Administrator);

      if (!isAdmin) {
        return interaction.reply({
          content: '❌ **Access Denied:** Only server administrators can use this command.',
          flags: 64,
        });
      }

      await interaction.deferReply();
      try {
        const query = interaction.options.getString('query');
        const ign = interaction.options.getString('ign');
        const oldRank = interaction.options.getString('old_rank');
        const baseElo = interaction.options.getInteger('base_elo');

        const response = await handleRankExecution({
          client,
          inputQuery: query,
          author: interaction.user,
          guild: interaction.guild,
          ignOption: ign,
          oldRankOption: oldRank,
          baseEloOption: baseElo,
        });

        await interaction.editReply(response);
      } catch (error) {
        console.error('Error executing /rank:', error);
        await interaction.editReply({
          content: `❌ **Error:** ${error.message || 'Something went wrong while evaluating the rank.'}`,
        });
      }
    }
  });

  // Text / Message Command Handler
  client.on('messageCreate', async message => {
    if (message.author.bot) return;

    const content = message.content.trim();
    const isRankCmd = /^(!|\/|\?|,)?rank\b/i.test(content);
    const isResetCmd = /^(!|\/|\?|,)?resetrank\b/i.test(content);
    const isHelpCmd = /^(!|\/|\?|,)?(rankhelp|help)\b/i.test(content);

    if (isHelpCmd && content.startsWith('!')) {
      return message.reply({ embeds: [getHelpEmbed()] });
    }

    if (isResetCmd) {
      const isAdmin = message.member?.permissions?.has(PermissionFlagsBits.Administrator);
      if (!isAdmin) {
        return message.reply('❌ **Access Denied:** Only server administrators can use this command.');
      }
      const playerInput = content.replace(/^(!|\/|\?|,)?resetrank\s*/i, '').trim();
      if (!playerInput) {
        return message.reply('⚠️ Please specify a player to reset! Example: `!resetrank $ Cory`');
      }
      const reset = resetPlayer(playerInput);
      if (reset) {
        return message.reply(`✅ Successfully reset rank & ELO for **${playerInput}** to Unranked.`);
      } else {
        return message.reply(`⚠️ Player **${playerInput}** had no saved rank data.`);
      }
    }

    if (isRankCmd) {
      const isAdmin = message.member?.permissions?.has(PermissionFlagsBits.Administrator);
      if (!isAdmin) {
        return message.reply('❌ **Access Denied:** Only server administrators can use this command.');
      }

      try {
        const query = content.replace(/^(!|\/|\?|,)?rank\s*/i, '');
        if (!query) {
          return message.reply({
            content: '⚠️ Please provide player info and skills!\nExample: `!rank Drew vs $ Cory speed:2 iq:1 game:5`\nOr type `!rankhelp` for full guide.',
          });
        }

        const loadingMsg = await message.reply('⏳ Generating evaluation card...');

        const response = await handleRankExecution({
          client,
          inputQuery: query,
          author: message.author,
          guild: message.guild,
        });

        await loadingMsg.delete().catch(() => {});
        await message.reply(response);
      } catch (error) {
        console.error('Error executing message rank command:', error);
        message.reply(`❌ **Error:** ${error.message}\nUse \`!rankhelp\` for syntax instructions.`);
      }
    }
  });
}

async function startBot() {
  if (!token) {
    console.log('ℹ️ DISCORD_TOKEN is not configured in .env yet.');
    return;
  }

  let client = new Client({
    intents: [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildMessages,
      GatewayIntentBits.MessageContent,
    ],
  });
  attachListeners(client);

  try {
    await client.login(token);
  } catch (err) {
    if (err.message && err.message.includes('disallowed intents')) {
      console.warn('⚠️ MessageContent intent not enabled in Discord Developer Portal. Falling back to Guilds intent for slash commands.');
      client = new Client({
        intents: [
          GatewayIntentBits.Guilds,
          GatewayIntentBits.GuildMessages,
        ],
      });
      attachListeners(client);
      await client.login(token);
    } else {
      console.error('❌ Failed to login to Discord:', err.message);
    }
  }
}

startBot();
