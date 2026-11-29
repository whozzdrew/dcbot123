require('dotenv').config();
const { REST, Routes } = require('discord.js');
const { commands } = require('./src/commands');

const token = process.env.DISCORD_TOKEN;
const clientId = process.env.CLIENT_ID;
const guildId = process.env.GUILD_ID;

if (!token || !clientId) {
  console.error('❌ Missing DISCORD_TOKEN or CLIENT_ID in .env file!');
  process.exit(1);
}

const rest = new REST({ version: '10' }).setToken(token);

(async () => {
  try {
    const commandData = commands.map(cmd => cmd.toJSON());
    console.log(`Started refreshing ${commandData.length} application (/) commands.`);

    if (guildId) {
      const data = await rest.put(
        Routes.applicationGuildCommands(clientId, guildId),
        { body: commandData }
      );
      console.log(`✅ Successfully reloaded ${data.length} guild application (/) commands for guild ${guildId}.`);
    } else {
      const data = await rest.put(
        Routes.applicationCommands(clientId),
        { body: commandData }
      );
      console.log(`✅ Successfully reloaded ${data.length} global application (/) commands.`);
    }
  } catch (error) {
    console.error('❌ Error deploying commands:', error);
  }
})();
