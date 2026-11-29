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

  if (ignOption) parsed.player.ign = ignOption;
  if (oldRankOption) parsed.oldRank = oldRankOption;
  if (baseEloOption) {
    parsed.finalElo = baseEloOption + parsed.totalStars;
    parsed.eloDiff = `+${parsed.finalElo}`;
  }

  // Resolve Discord avatars and display names
  const resolvedTester = await resolveUserDetails(client, parsed.tester, guild);
  const resolvedPlayer = await resolveUserDetails(client, parsed.player, guild);

  // If author is tester and avatarUrl wasn't fetched, use author's avatar
  if (resolvedTester && !resolvedTester.avatarUrl && author) {
    resolvedTester.avatarUrl = author.displayAvatarURL ? author.displayAvatarURL({ extension: 'png', size: 256 }) : null;
  }

  return buildRankEvaluation({
    tester: resolvedTester,
    player: resolvedPlayer,
    skills: parsed.skills,
    totalStars: parsed.totalStars,
    maxPossibleStars: parsed.maxPossibleStars,
    finalElo: parsed.finalElo,
    eloDiff: parsed.eloDiff,
    oldRank: parsed.oldRank,
    customTier: parsed.customTier,
    evaluator: author,
  });
}

function getHelpEmbed() {
  return new EmbedBuilder()
    .setColor(0x5970ff)
    .setTitle('🏆 Player Rank Bot - Command Guide')
    .setDescription('Easily evaluate and generate sleek test result cards for players with custom skills and stars!')
    .addFields(
      {
        name: '📌 Basic Usage (Admin only)',
        value: '`/rank query: @Drew vs @zxcv speed:2 iq:1 gamesense:3`\nor in chat:\n`!rank @Drew vs @zxcv speed:2 iq:1 gamesense:3`',
      },
      {
        name: '🏷️ Role Tagging',
        value: 'You can explicitly specify who is the tester and who is the player in any order:\n`@drew:tester vs @zxcv:player speed:2 iq:1`\n`@zxcv:player vs @drew:tester speed:3 gameplay:4`',
      },
      {
        name: '🎮 In-Game Name (IGN)',
        value: 'Add an IGN to the player easily:\n`@drew:tester vs @zxcv:player:diquuuu speed:2 iq:2`\n`@drew vs @zxcv ign:diquuuu speed:2 iq:2`',
      },
      {
        name: '✨ Custom Skills',
        value: 'Put whatever skills you want! The number after the colon is the number of stars (0 to 5):\n`speed:2 iq:1 gameplay:4 aim:5 movement:3 clutch:4`\nMulti-word skills work too: `"time usage & decisions":2 tools_usage:3`',
      },
      {
        name: '⚙️ Extra Options',
        value: '`old:Unranked` or `old:C` - set previous rank\n`base:100` - set base starting ELO',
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

  // Text / Message Command Handler (Prefix support: !rank or /rank as message)
  client.on('messageCreate', async message => {
    if (message.author.bot) return;

    const content = message.content.trim();
    const isRankCmd = /^(!|\/|\?|,)?rank\b/i.test(content);
    const isHelpCmd = /^(!|\/|\?|,)?(rankhelp|help)\b/i.test(content);

    if (isHelpCmd && content.startsWith('!')) {
      return message.reply({ embeds: [getHelpEmbed()] });
    }

    if (isRankCmd) {
      // Admin permission check
      const isAdmin = message.member?.permissions?.has(PermissionFlagsBits.Administrator);
      if (!isAdmin) {
        return message.reply('❌ **Access Denied:** Only server administrators can use this command.');
      }

      try {
        const query = content.replace(/^(!|\/|\?|,)?rank\s*/i, '');
        if (!query) {
          return message.reply({
            content: '⚠️ Please provide player info and skills!\nExample: `!rank @Drew vs @zxcv speed:2 iq:1 gamesense:3`\nOr type `!rankhelp` for full guide.',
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
