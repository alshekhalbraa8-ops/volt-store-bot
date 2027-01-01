/**
 * ⚡ VOLT STORE — حدث الجاهزية
 */

const { Events, ActivityType } = require("discord.js");
const { panelEmbed, bannerEmbed, panelComponents } = require("../utils/embeds");
const config = require("../config.json");

module.exports = {
  name: Events.ClientReady,
  once: true,
  async execute(client) {
    console.log("");
    console.log("╔══════════════════════════════════════════╗");
    console.log("║   ⚡ VOLT STORE — البوت يعمل الآن ⚡      ║");
    console.log("╚══════════════════════════════════════════╝");
    console.log(`✅ متصل باسم: ${client.user.tag}`);
    console.log(`✅ عدد السيرفرات: ${client.guilds.cache.size}`);

    client.user.setActivity("⚡ VOLT STORE | التذاكر مفتوحة", {
      type: ActivityType.Watching,
    });

    // إرسال البانر تلقائيًا إذا تم ضبط قناة البانر ولم يُرسل بعد
    if (config.panelChannelId && !config.panelMessageId) {
      try {
        const guild = client.guilds.cache.get(config.guildId);
        if (guild) {
          const channel = await guild.channels.fetch(config.panelChannelId);
          if (channel?.isTextBased()) {
            const msg = await channel.send({
              embeds: [panelEmbed(), bannerEmbed()],
              components: panelComponents(),
            });
            console.log(`✅ تم إرسال بانر التذاكر في ${channel.name}`);
            // يمكن حفظ معرف الرسالة يدويًا في config.json كـ panelMessageId
            console.log(`📌 معرف رسالة البانر: ${msg.id}`);
          }
        }
      } catch (err) {
        console.error("⚠️ تعذر إرسال البانر التلقائي:", err.message);
      }
    }
  },
};
