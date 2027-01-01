/**
 * ⚡ VOLT STORE — أمر /إضافة-نقاط
 * إضافة نقاط إلى رصيد عضو (طاقم فقط)
 */

const {
  SlashCommandBuilder,
  PermissionFlagsBits,
  EmbedBuilder,
} = require("discord.js");
const store = require("../utils/data");
const { successEmbed, errorEmbed } = require("../utils/embeds");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("إضافة-نقاط")
    .setDescription("💰 إضافة نقاط إلى رصيد عضو")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .addUserOption((opt) =>
      opt.setName("عضو").setDescription("العضو الذي سيتم إضافة النقاط له").setRequired(true)
    )
    .addIntegerOption((opt) =>
      opt
        .setName("مبلغ")
        .setDescription("عدد النقاط (رقم موجب)")
        .setRequired(true)
        .setMinValue(1)
        .setMaxValue(100000)
    )
    .addStringOption((opt) =>
      opt.setName("سبب").setDescription("سبب الإضافة (اختياري)").setRequired(false)
    ),

  cooldown: 3,

  async execute(interaction, client) {
    const member = interaction.member;
    const isAdmin = member.permissions.has(PermissionFlagsBits.Administrator);
    const isStaff =
      isAdmin ||
      (client.config?.staffRoleId && member.roles.cache.has(client.config.staffRoleId));

    // فحص إضافي: رتبة الطاقم من الإعدادات
    const config = require("../config.json");
    const hasStaffRole = config.staffRoleId && member.roles.cache.has(config.staffRoleId);
    if (!isAdmin && !hasStaffRole && !isStaff) {
      return interaction.reply({
        embeds: [errorEmbed("🚫 هذا الأمر مخصص لطاقم الدعم فقط.")],
        ephemeral: true,
      });
    }

    const target = interaction.options.getUser("عضو");
    const amount = interaction.options.getInteger("مبلغ");
    const reason = interaction.options.getString("سبب") || "بدون سبب محدد";

    if (amount <= 0) {
      return interaction.reply({
        embeds: [errorEmbed("❌ المبلغ يجب أن يكون رقمًا موجبًا.")],
        ephemeral: true,
      });
    }

    const newBalance = store.addPoints(target.id, amount);

    const embed = successEmbed(
      `💰 تم إضافة **${amount} نقطة** إلى رصيد ${target}.\n` +
        `▸ الرصيد الجديد: **${newBalance} نقطة**\n` +
        `▸ السبب: ${reason}\n` +
        `▸ بواسطة: ${interaction.user}`
    );

    await interaction.reply({ embeds: [embed], ephemeral: true });

    // إشعار العضو المستفيد
    try {
      const dmEmbed = new EmbedBuilder()
        .setColor(0x2ee6a8)
        .setTitle("💰 VOLT STORE — إضافة نقاط")
        .setDescription(
          `تمت إضافة **${amount} نقطة** إلى رصيدك!\n▸ الرصيد الحالي: **${newBalance} نقطة**\n▸ السبب: ${reason}`
        )
        .setFooter({ text: "⚡ VOLT STORE" });
      await target.send({ embeds: [dmEmbed] });
    } catch {
      /* الرسائل الخاصة مغلقة — تجاهل */
    }
  },
};
