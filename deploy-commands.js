/**
 * ⚡ VOLT STORE — تسجيل الأوامر المائلة (/)
 * التشغيل: node deploy-commands.js
 */

const { REST, Routes } = require("discord.js");
const fs = require("node:fs");
const path = require("node:path");
const config = require("./config.json");

const commands = [];
const commandsPath = path.join(__dirname, "commands");

for (const file of fs.readdirSync(commandsPath).filter((f) => f.endsWith(".js"))) {
  const command = require(path.join(commandsPath, file));
  commands.push(command.data.toJSON());
}

const rest = new REST({ version: "10" }).setToken(config.token);

(async () => {
  try {
    console.log(`⚡ بدء تسجيل ${commands.length} أوامر...`);

    if (config.guildId && !config.guildId.includes("ضع-")) {
      // تسجيل فوري على سيرفر واحد (موصى به للتطوير)
      await rest.put(
        Routes.applicationGuildCommands(config.clientId, config.guildId),
        { body: commands }
      );
      console.log("✅ تم تسجيل الأوامر على السيرفر بنجاح!");
    } else {
      // تسجيل عام (قد يستغرق حتى ساعة)
      await rest.put(
        Routes.applicationCommands(config.clientId),
        { body: commands }
      );
      console.log("✅ تم تسجيل الأوامر عامًا بنجاح!");
    }
  } catch (err) {
    console.error("❌ فشل تسجيل الأوامر:", err.message);
    process.exit(1);
  }
})();
