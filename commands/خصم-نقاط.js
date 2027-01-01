/**
 * ⚡ VOLT STORE — أمر /خصم-نقاط
 * خصم نقاط من رصيد عضو مع فحص الرصيد (طاقم فقط)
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
    .setName("خصم-نقاط")
    .setDescription("💸 خصم نقاط من رصيد عضو")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .addUserOption((opt) =>
      opt.setName("عضو").setDescription("العضو الذي سيتم الخصم من رصيده").setRequired(true)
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
      opt.setName("سبب").setDescription("سبب الخصم (اختياري)").setRequired(false)
    ),

  cooldown: 3,

  async execute(interaction, client) {
    const member = interaction.member;
    const config = require("../config.json");
    const isAdmin = member.permissions.has(PermissionFlagsBits.Administrator);
    const hasStaffRole = config.staffRoleId && member.roles.cache.has(config.staffRoleId);

    if (!isAdmin && !hasStaffRole) {
      return interaction.reply({
        embeds: [errorEmbed("🚫 هذا الأمر مخصص لطاقم الدعم فقط.")],
        ephemeral: true,
      });
    }

    const target = interaction.options.getUser("عضو");
    const amount = interaction.options.getInteger("مبلغ");
    const reason = interaction.options.getString("سبب") || "بدون سبب محدد";

    const current = store.getPoints(target.id);
    if (current < amount) {
      return interaction.reply({
        embeds: [
          errorEmbed(
            `❌ الرصيد غير كافٍ!\n▸ الرصيد الحالي: **${current} نقطة**\n▸ المطلوب خصمه: **${amount} نقطة**`
          ),
        ],
        ephemeral: true,
      });
    }

    const newBalance = store.deductPoints(target.id, amount);

    const embed = successEmbed(
      `💸 تم خصم **${amount} نقطة** من رصيد ${target}.\n` +
        `▸ الرصيد السابق: **${current} نقطة**\n` +
        `▸ الرصيد الجديد: **${newBalance} نقطة**\n` +
        `▸ السبب: ${reason}\n` +
        `▸ بواسطة: ${interaction.user}`
    );

    await interaction.reply({ embeds: [embed], ephemeral: true });

    try {
      const dmEmbed = new EmbedBuilder()
        .setColor(0xffb020)
        .setTitle("💸 VOLT STORE — خصم نقاط")
        .setDescription(
          `تم خصم **${amount} نقطة** من رصيدك.\n▸ الرصيد الحالي: **${newBalance} نقطة**\n▸ السبب: ${reason}`
        )
        .setFooter({ text: "⚡ VOLT STORE" });
      await target.send({ embeds: [dmEmbed] });
    } catch {
      /* تجاهل */
    }
  },
};
