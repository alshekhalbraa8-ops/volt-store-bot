/**
 * ⚡ VOLT STORE — معالج كل التفاعلات (أزرار / قوائم / مودالات / أوامر)
 * مع فحص أخطاء ونظافة صلاحيات كامل
 */

const {
  Events,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ActionRowBuilder,
  ChannelType,
  PermissionFlagsBits,
  EmbedBuilder,
} = require("discord.js");
const config = require("../config.json");
const store = require("../utils/data");
const {
  COLOR,
  DANGER,
  SUCCESS,
  TICKET_TYPES,
  errorEmbed,
  successEmbed,
  ticketComponents,
  isStaff,
} = require("../utils/embeds");
const { saveTranscript } = require("../utils/transcript");

module.exports = {
  name: Events.InteractionCreate,
  async execute(interaction, client) {
    try {
      if (interaction.isChatInputCommand()) return handleCommand(interaction, client);
      if (interaction.isStringSelectMenu()) return handleSelect(interaction, client);
      if (interaction.isButton()) return handleButton(interaction, client);
      if (interaction.isModalSubmit()) return handleModal(interaction, client);
    } catch (err) {
      console.error("❌ خطأ في التفاعل:", err);
      if (interaction.replied) {
        await interaction.followUp({
          embeds: [errorEmbed("حدث خطأ غير متوقع، أعد المحاولة لاحقًا.")],
          ephemeral: true,
        }).catch(() => {});
      } else {
        await interaction.reply({
          embeds: [errorEmbed("حدث خطأ غير متوقع، أعد المحاولة لاحقًا.")],
          ephemeral: true,
        }).catch(() => {});
      }
    }
  },
};

/* ════════════════════════════════════════════════════════
   الأوامر المائلة
   ════════════════════════════════════════════════════════ */
async function handleCommand(interaction, client) {
  const command = client.commands.get(interaction.commandName);
  if (!command) {
    return interaction.reply({
      embeds: [errorEmbed("هذا الأمر غير موجود.")],
      ephemeral: true,
    });
  }

  // فحص التبريد (cooldown)
  const now = Date.now();
  const cooldowns = client.cooldowns;
  if (!cooldowns.has(command.data.name)) cooldowns.set(command.data.name, new Map());
  const timestamps = cooldowns.get(command.data.name);
  const cooldownAmount = (command.cooldown ?? 3) * 1000;
  if (timestamps.has(interaction.user.id)) {
    const expire = timestamps.get(interaction.user.id) + cooldownAmount;
    if (now < expire) {
      const remaining = ((expire - now) / 1000).toFixed(1);
      return interaction.reply({
        embeds: [errorEmbed(`⏳ انتظر **${remaining} ثانية** قبل إعادة استخدام الأمر.`)],
        ephemeral: true,
      });
    }
  }
  timestamps.set(interaction.user.id, now);
  setTimeout(() => timestamps.delete(interaction.user.id), cooldownAmount);

  await command.execute(interaction, client);
}

/* ════════════════════════════════════════════════════════
   القائمة المنسدلة — اختيار نوع التذكرة
   ════════════════════════════════════════════════════════ */
async function handleSelect(interaction, client) {
  if (interaction.customId !== "volt:select:type") return;

  const type = interaction.values[0];
  const typeInfo = TICKET_TYPES.find((t) => t.value === type);
  if (!typeInfo) {
    return interaction.reply({
      embeds: [errorEmbed("نوع التذكرة غير صالح.")],
      ephemeral: true,
    });
  }

  // منع تكرار التذكرة
  const existing = store.findTicketByUserId(interaction.user.id);
  if (existing) {
    return interaction.reply({
      embeds: [
        errorEmbed(
          `🚫 لديك تذكرة مفتوحة بالفعل (**${existing.code}**).\n` +
            `▸ انتقل إلى <#${existing.channelId}> لمتابعة طلبك.\n` +
            `▸ يمكنك فتح تذكرة جديدة بعد إغلاق الحالية.`
        ),
      ],
      ephemeral: true,
    });
  }

  // نموذج مختصر للتفاصيل
  const titleInput = new TextInputBuilder()
    .setCustomId("volt:input:title")
    .setLabel("عنوان الطلب")
    .setStyle(TextInputStyle.Short)
    .setPlaceholder("مثال: شراء حساب فالورانت")
    .setRequired(true)
    .setMaxLength(60);

  const detailsInput = new TextInputBuilder()
    .setCustomId("volt:input:details")
    .setLabel("تفاصيل إضافية (اختياري)")
    .setStyle(TextInputStyle.Paragraph)
    .setPlaceholder("اكتب تفاصيل طلبك هنا...")
    .setRequired(false)
    .setMaxLength(500);

  const modal = new ModalBuilder()
    .setCustomId(`volt:modal:ticket:${type}`)
    .setTitle(`⚡ تذكرة ${typeInfo.emoji} ${typeInfo.label}`)
    .addComponents(
      new ActionRowBuilder().addComponents(titleInput),
      new ActionRowBuilder().addComponents(detailsInput)
    );

  await interaction.showModal(modal);
}

/* ════════════════════════════════════════════════════════
   المودال — إنشاء التذكرة
   ════════════════════════════════════════════════════════ */
async function handleModal(interaction, client) {
  if (!interaction.customId.startsWith("volt:modal:ticket:")) return;

  const type = interaction.customId.split(":")[3];
  const typeInfo = TICKET_TYPES.find((t) => t.value === type);
  const title = interaction.fields.getTextInputValue("volt:input:title");
  const details = interaction.fields.getTextInputValue("volt:input:details") || "لا توجد تفاصيل إضافية.";

  // فحص مزدوج لمنع التكرار
  const existing = store.findTicketByUserId(interaction.user.id);
  if (existing) {
    return interaction.reply({
      embeds: [errorEmbed("🚫 لديك تذكرة مفتوحة بالفعل، لا يمكن فتح تذكرة جديدة.")],
      ephemeral: true,
    });
  }

  const guild = interaction.guild;
  if (!guild) {
    return interaction.reply({
      embeds: [errorEmbed("هذا الأمر يعمل داخل السيرفر فقط.")],
      ephemeral: true,
    });
  }

  const categoryId = config.ticketsCategoryId;
  if (!categoryId) {
    return interaction.reply({
      embeds: [errorEmbed("⚙️ لم يتم ضبط تصنيف التذاكر بعد. استخدم `/إعداد-التذاكر`.")],
      ephemeral: true,
    });
  }

  const code = `VLT-${Math.floor(1000 + Math.random() * 9000)}`;
  const everyoneRole = guild.roles.everyone;

  const overwrites = [
    { id: everyoneRole.id, deny: [PermissionFlagsBits.ViewChannel] },
    {
      id: interaction.user.id,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ReadMessageHistory,
        PermissionFlagsBits.AttachFiles,
        PermissionFlagsBits.EmbedLinks,
      ],
    },
  ];

  if (config.staffRoleId) {
    overwrites.push({
      id: config.staffRoleId,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ReadMessageHistory,
        PermissionFlagsBits.ManageMessages,
        PermissionFlagsBits.ManageChannels,
        PermissionFlagsBits.AttachFiles,
        PermissionFlagsBits.EmbedLinks,
      ],
    });
  }

  // صلاحية البوت نفسه
  overwrites.push({
    id: client.user.id,
    allow: [
      PermissionFlagsBits.ViewChannel,
      PermissionFlagsBits.SendMessages,
      PermissionFlagsBits.ReadMessageHistory,
      PermissionFlagsBits.ManageMessages,
      PermissionFlagsBits.ManageChannels,
      PermissionFlagsBits.EmbedLinks,
      PermissionFlagsBits.AttachFiles,
    ],
  });

  let channel;
  try {
    channel = await guild.channels.create({
      name: `تذكرة-${interaction.user.username}-${code}`,
      type: ChannelType.GuildText,
      parent: categoryId,
      topic: `تذكرة ${type} | العميل: ${interaction.user.id} | الرمز: ${code}`,
      permissionOverwrites: overwrites,
      reason: `فتح تذكرة ${type} بواسطة ${interaction.user.tag}`,
    });
  } catch (err) {
    console.error("فشل إنشاء القناة:", err);
    return interaction.reply({
      embeds: [errorEmbed("❌ فشل إنشاء قناة التذكرة. تأكد من صلاحيات البوت وضبط التصنيف.")],
      ephemeral: true,
    });
  }

  const ticketData = {
    code,
    type,
    title,
    details,
    userId: interaction.user.id,
    userTag: interaction.user.tag,
    status: "open",
    claimedBy: null,
    createdAt: new Date().toISOString(),
  };
  store.saveTicket(channel.id, ticketData);

  const ticketEmbed = new EmbedBuilder()
    .setColor(COLOR)
    .setTitle(`⚡ تذكرة ${typeInfo.emoji} ${typeInfo.label} — ${code}`)
    .setDescription(
      `**العميل:** ${interaction.user}\n` +
        `**العنوان:** ${title}\n` +
        `**التفاصيل:** ${details}\n` +
        `**الحالة:** 🟢 مفتوحة\n\n` +
        `▸ طاقم الدعم: اضغط **استلام** لتولي التذكرة\n` +
        `▸ بعد الحل: اضغط **إغلاق** ثم **حفظ السجل**`
    )
    .setFooter({ text: `⚡ VOLT STORE — ${new Date().toLocaleString("ar")}` });

  try {
    await channel.send({
      content: `${interaction.user} ${config.staffRoleId ? `<@&${config.staffRoleId}>` : ""}`,
      embeds: [ticketEmbed],
      components: ticketComponents(),
    });
  } catch (err) {
    console.error("فشل إرسال رسالة التذكرة:", err);
  }

  await interaction.reply({
    embeds: [
      successEmbed(
        `✅ تم إنشاء تذكرة **${typeInfo.label}** بنجاح!\n▸ الرمز: **${code}**\n▸ القناة: <#${channel.id}>`
      ),
    ],
    ephemeral: true,
  });
}

/* ════════════════════════════════════════════════════════
   الأزرار — استلام / إغلاق / حفظ السجل
   ════════════════════════════════════════════════════════ */
async function handleButton(interaction, client) {
  const { customId } = interaction;
  if (!customId.startsWith("volt:btn:")) return;

  const action = customId.split(":")[2];
  const channel = interaction.channel;
  const ticket = store.findTicketByChannel(channel?.id);

  if (!ticket) {
    return interaction.reply({
      embeds: [errorEmbed("لم يتم العثور على بيانات التذكرة.")],
      ephemeral: true,
    });
  }

  // فحص صلاحيات الطاقم لكل الأزرار
  const member = interaction.member;
  const isTicketOwner = interaction.user.id === ticket.userId;
  if (!isStaff(member) && !isTicketOwner) {
    return interaction.reply({
      embeds: [errorEmbed("🚫 ليس لديك صلاحية للتعامل مع هذه التذكرة.")],
      ephemeral: true,
    });
  }

  switch (action) {
    case "claim":
      return handleClaim(interaction, ticket);
    case "close":
      return handleClose(interaction, ticket, channel, client);
    case "transcript":
      return handleTranscript(interaction, ticket, channel, client);
    default:
      return interaction.reply({
        embeds: [errorEmbed("زر غير معروف.")],
        ephemeral: true,
      });
  }
}

/* ── استلام التذكرة ── */
async function handleClaim(interaction, ticket) {
  const member = interaction.member;
  if (!isStaff(member)) {
    return interaction.reply({
      embeds: [errorEmbed("🚫 فقط طاقم الدعم يمكنه استلام التذاكر.")],
      ephemeral: true,
    });
  }
  if (ticket.claimedBy) {
    return interaction.reply({
      embeds: [errorEmbed(`🚫 هذه التذكرة مستلمة بالفعل بواسطة <@${ticket.claimedBy}>.`)],
      ephemeral: true,
    });
  }

  store.updateTicket(interaction.channel.id, {
    claimedBy: interaction.user.id,
    status: "claimed",
  });

  await interaction.reply({
    embeds: [
      successEmbed(
        `📥 تم استلام التذكرة **${ticket.code}** بواسطة ${interaction.user}.\n▸ العميل: <@${ticket.userId}>`
      ),
    ],
  });

  // إشعار العميل
  const owner = await interaction.guild.members.fetch(ticket.userId).catch(() => null);
  if (owner) {
    owner.send(
      `⚡ **VOLT STORE**\nتم استلام تذكرتك **${ticket.code}** بواسطة عضو الطاقم ${interaction.user.tag}. سنرد عليك قريبًا.`
    ).catch(() => {});
  }
}

/* ── إغلاق التذكرة ── */
async function handleClose(interaction, ticket, channel, client) {
  const member = interaction.member;
  const isTicketOwner = interaction.user.id === ticket.userId;
  if (!isStaff(member) && !isTicketOwner) {
    return interaction.reply({
      embeds: [errorEmbed("🚫 ليس لديك صلاحية إغلاق هذه التذكرة.")],
      ephemeral: true,
    });
  }

  // حفظ السجل قبل الإغلاق
  try {
    await saveTranscript(channel, { ...ticket, status: "closed" }, client);
  } catch (err) {
    console.error("فشل حفظ السجل:", err);
  }

  store.updateTicket(channel.id, { status: "closed", closedAt: new Date().toISOString() });

  // إشعار العميل
  const owner = await interaction.guild.members.fetch(ticket.userId).catch(() => null);
  if (owner) {
    owner.send(
      `⚡ **VOLT STORE**\nتم إغلاق تذكرتك **${ticket.code}**. يمكنك فتح تذكرة جديدة في أي وقت من البانر الرئيسي.`
    ).catch(() => {});
  }

  await interaction.reply({
    embeds: [successEmbed(`🔒 تم إغلاق التذكرة **${ticket.code}** وحفظ السجل.`)],
  });

  // حذف القناة بعد 5 ثوانٍ
  setTimeout(async () => {
    try {
      await channel.delete({ reason: `إغلاق التذكرة ${ticket.code}` });
      store.deleteTicket(channel.id);
    } catch (err) {
      console.error("فشل حذف القناة:", err);
    }
  }, 5000);
}

/* ── حفظ السجل ── */
async function handleTranscript(interaction, ticket, channel, client) {
  const member = interaction.member;
  if (!isStaff(member) && interaction.user.id !== ticket.userId) {
    return interaction.reply({
      embeds: [errorEmbed("🚫 ليس لديك صلاحية حفظ سجل هذه التذكرة.")],
      ephemeral: true,
    });
  }

  await interaction.deferReply({ ephemeral: true });

  try {
    const result = await saveTranscript(channel, ticket, client);
    await interaction.editReply({
      embeds: [
        successEmbed(
          `💾 تم حفظ سجل التذكرة **${ticket.code}** بنجاح!\n▸ الملف: \`${result.fileName}\`\n▸ تم الإرسال إلى روم اللوجات.`
        ),
      ],
    });
  } catch (err) {
    console.error("فشل حفظ السجل:", err);
    await interaction.editReply({
      embeds: [errorEmbed("❌ فشل حفظ السجل. تأكد من ضبط روم اللوجات وصلاحيات البوت.")],
    });
  }
}
