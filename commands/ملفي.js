/**
 * ⚡ VOLT STORE — أمر /ملفي
 * عرض رصيد النقاط ومعلومات التذاكر للعضو
 */

const { SlashCommandBuilder, EmbedBuilder } = require("discord.js");
const store = require("../utils/data");
const { COLOR, errorEmbed } = require("../utils/embeds");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("ملفي")
    .setDescription("👤 عرض رصيدك ومعلومات تذاكرك")
    .setDMPermission(true),

  cooldown: 3,

  async execute(interaction, client) {
    const user = interaction.user;
    const points = store.getPoints(user.id);
    const tickets = store.getTickets();
    const userTickets = Object.values(tickets).filter((t) => t.userId === user.id);
    const openTicket = userTickets.find((t) => t.status !== "closed");
    const closedCount = userTickets.filter((t) => t.status === "closed").length;

    const embed = new EmbedBuilder()
      .setColor(COLOR)
      .setAuthor({
        name: `⚡ VOLT STORE — ملف ${user.tag}`,
        iconURL: user.displayAvatarURL({ dynamic: true }),
      })
      .setThumbnail(user.displayAvatarURL({ dynamic: true }))
      .addFields(
        {
          name: "💰 رصيد النقاط",
          value: `**${points} نقطة**`,
          inline: true,
        },
        {
          name: "🎫 عدد التذاكر",
          value: `**${userTickets.length} تذكرة**`,
          inline: true,
        },
        {
          name: "🔒 تذاكر مغلقة",
          value: `**${closedCount} تذكرة**`,
          inline: true,
        },
        {
          name: "📂 التذكرة الحالية",
          value: openTicket
            ? `**${openTicket.code}** — ${openTicket.type}\n▸ <#${openTicket.channelId}>`
            : "لا توجد تذكرة مفتوحة",
          inline: false,
        }
      )
      .setFooter({
        text: "⚡ VOLT STORE — للاستفسار افتح تذكرة دعم وشكوى",
      })
      .setTimestamp();

    await interaction.reply({ embeds: [embed], ephemeral: true });
  },
};
