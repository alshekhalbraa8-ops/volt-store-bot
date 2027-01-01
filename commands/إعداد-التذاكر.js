/**
 * ⚡ VOLT STORE — أمر /إعداد-التذاكر
 * إعداد قناة البانر، روم اللوجات، تصنيف التذاكر، رتبة الطاقم
 * ثم إرسال بانر التذاكر الكامل (قائمة منسدلة + أزرار روابط + بانر سفلي)
 */

const {
  SlashCommandBuilder,
  PermissionFlagsBits,
  ChannelType,
  EmbedBuilder,
} = require("discord.js");
const fs = require("node:fs");
const path = require("node:path");
const { panelEmbed, bannerEmbed, panelComponents, successEmbed, errorEmbed } = require("../utils/embeds");

const CONFIG_PATH = path.join(__dirname, "..", "config.json");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("إعداد-التذاكر")
    .setDescription("⚙️ إعداد نظام التذاكر وإرسال البانر")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addChannelOption((opt) =>
      opt
        .setName("قناة-البانر")
        .setDescription("القناة التي سيتم فيها إرسال بانر التذاكر")
        .addChannelTypes(ChannelType.GuildText)
        .setRequired(true)
    )
    .addChannelOption((opt) =>
      opt
        .setName("روم-اللوجات")
        .setDescription("القناة التي تُحفظ فيها سجلات التذاكر")
        .addChannelTypes(ChannelType.GuildText)
        .setRequired(false)
    )
    .addChannelOption((opt) =>
      opt
        .setName("تصنيف-التذاكر")
        .setDescription("التصنيف الذي تُنشأ تحته قنوات التذاكر")
        .addChannelTypes(ChannelType.GuildCategory)
        .setRequired(false)
    )
    .addRoleOption((opt) =>
      opt
        .setName("رتبة-الطاقم")
        .setDescription("الرتبة التي تملك صلاحية إدارة التذاكر")
        .setRequired(false)
    )
    .addRoleOption((opt) =>
      opt
        .setName("رتبة-الإدارة")
        .setDescription("أعلى رتبة إدارية (اختياري)")
        .setRequired(false)
    )
    .addStringOption((opt) =>
      opt.setName("رابط-القوانين").setDescription("رابط صفحة القوانين").setRequired(false)
    )
    .addStringOption((opt) =>
      opt.setName("رابط-من-نحن").setDescription("رابط صفحة من نحن").setRequired(false)
    ),

  cooldown: 5,

  async execute(interaction, client) {
    // فحص صلاحية الإدارة
    const member = interaction.member;
    if (!member.permissions.has(PermissionFlagsBits.Administrator)) {
      return interaction.reply({
        embeds: [errorEmbed("🚫 هذا الأمر مخصص للإدارة فقط.")],
        ephemeral: true,
      });
    }

    await interaction.deferReply({ ephemeral: true });

    const config = JSON.parse(fs.readFileSync(CONFIG_PATH, "utf8"));

    const panelChannel = interaction.options.getChannel("قناة-البانر");
    const logsChannel = interaction.options.getChannel("روم-اللوجات");
    const category = interaction.options.getChannel("تصنيف-التذاكر");
    const staffRole = interaction.options.getRole("رتبة-الطاقم");
    const adminRole = interaction.options.getRole("رتبة-الإدارة");
    const lawsUrl = interaction.options.getString("رابط-القوانين");
    const aboutUrl = interaction.options.getString("رابط-من-نحن");

    // تحديث الإعدادات
    config.panelChannelId = panelChannel.id;
    if (logsChannel) config.logsChannelId = logsChannel.id;
    if (category) config.ticketsCategoryId = category.id;
    if (staffRole) config.staffRoleId = staffRole.id;
    if (adminRole) config.adminRoleId = adminRole.id;
    if (lawsUrl) config.lawsUrl = lawsUrl;
    if (aboutUrl) config.aboutUrl = aboutUrl;

    fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2), "utf8");

    // إرسال البانر في القناة المحددة
    let panelMessageId = null;
    try {
      const msg = await panelChannel.send({
        embeds: [panelEmbed(), bannerEmbed()],
        components: panelComponents(),
      });
      panelMessageId = msg.id;
      config.panelMessageId = msg.id;
      fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2), "utf8");
    } catch (err) {
      console.error("فشل إرسال البانر:", err);
      return interaction.editReply({
        embeds: [
          errorEmbed(
            "❌ تم حفظ الإعدادات لكن فشل إرسال البانر.\n" +
              "تأكد أن البوت يملك صلاحية إرسال الرسائل والـ Embeds في القناة."
          ),
        ],
        ephemeral: true,
      });
    }

    const summary = new EmbedBuilder()
      .setColor(0x2ee6a8)
      .setTitle("✅ تم إعداد نظام التذاكر بنجاح!")
      .addFields(
        { name: "📢 قناة البانر", value: `<#${panelChannel.id}>`, inline: true },
        {
          name: "💾 روم اللوجات",
          value: logsChannel ? `<#${logsChannel.id}>` : "غير محدد",
          inline: true,
        },
        {
          name: "📂 تصنيف التذاكر",
          value: category ? `<#${category.id}>` : "غير محدد",
          inline: true,
        },
        {
          name: "🛡️ رتبة الطاقم",
          value: staffRole ? `<@&${staffRole.id}>` : "غير محدد",
          inline: true,
        },
        {
          name: "👑 رتبة الإدارة",
          value: adminRole ? `<@&${adminRole.id}>` : "غير محدد",
          inline: true,
        },
        {
          name: "📌 معرف رسالة البانر",
          value: `\`${panelMessageId}\``,
          inline: true,
        }
      )
      .setFooter({ text: "⚡ VOLT STORE — تم حفظ الإعدادات في config.json" });

    await interaction.editReply({ embeds: [summary], ephemeral: true });
  },
};
