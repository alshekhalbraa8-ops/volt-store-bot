/**
 * ═══════════════════════════════════════════════════════════
 *  ⚡ VOLT STORE — بوت التذاكر الرسمي
 *  discord.js v14 | واجهة عربية بالكامل
 * ═══════════════════════════════════════════════════════════
 */

const { Client, Collection, Events, GatewayIntentBits, Partials } = require("discord.js");
const fs = require("node:fs");
const path = require("node:path");
const config = require("./config.json");

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.DirectMessages,
  ],
  partials: [Partials.Channel, Partials.Message, Partials.User],
});

client.commands = new Collection();
client.cooldowns = new Collection();

/* ── تحميل الأوامر ─────────────────────────────────────── */
const commandsPath = path.join(__dirname, "commands");
const commandFiles = fs
  .readdirSync(commandsPath)
  .filter((file) => file.endsWith(".js"));

for (const file of commandFiles) {
  try {
    const command = require(path.join(commandsPath, file));
    if (!command.data?.name || !command.execute) {
      throw new Error("الأمر يفتقد data.name أو execute");
    }
    client.commands.set(command.data.name, command);
    console.log(`✅ تم تحميل الأمر: /${command.data.name}`);
  } catch (err) {
    console.error(`❌ فشل تحميل الأمر ${file}:`, err.message);
  }
}

/* ── تحميل الأحداث ─────────────────────────────────────── */
const eventsPath = path.join(__dirname, "events");
const eventFiles = fs
  .readdirSync(eventsPath)
  .filter((file) => file.endsWith(".js"));

for (const file of eventFiles) {
  try {
    const event = require(path.join(eventsPath, file));
    if (event.once) {
      client.once(event.name, (...args) => event.execute(...args, client));
    } else {
      client.on(event.name, (...args) => event.execute(...args, client));
    }
    console.log(`✅ تم تحميل الحدث: ${event.name}`);
  } catch (err) {
    console.error(`❌ فشل تحميل الحدث ${file}:`, err.message);
  }
}

/* ── معالجات أخطاء نظيفة ───────────────────────────────── */
process.on("unhandledRejection", (reason) => {
  console.error("⚠️ رفض غير معالج:", reason);
});

process.on("uncaughtException", (err) => {
  console.error("⚠️ استثناء غير مُمسك:", err);
});

client.on(Events.Error, (err) => {
  console.error("⚠️ خطأ من بوابة الديسكورد:", err);
});

client.on(Events.ShardError, (err) => {
  console.error("⚠️ خطأ في الشارد:", err);
});

/* ── فحص الإعدادات قبل التشغيل ─────────────────────────── */
if (!config.token || config.token.includes("ضع-")) {
  console.error("❌ لم يتم ضبط التوكن بعد. عدّل ملف config.json أولاً.");
  process.exit(1);
}

client.login(config.token).catch((err) => {
  console.error("❌ فشل تسجيل الدخول — تأكد من صحة التوكن:", err.message);
  process.exit(1);
});
