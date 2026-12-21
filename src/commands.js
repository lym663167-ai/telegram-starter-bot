import { InlineKeyboard } from "grammy";

const OWNER_ID = process.env.OWNER_ID ? Number(process.env.OWNER_ID) : null;

const mainMenu = new InlineKeyboard()
  .text("📱 أجهزتي", "devices").text("➕ إضافة جهاز", "add_device").row()
  .text("ℹ️ معلومات الجهاز", "device_info").text("🔋 البطارية", "battery").row()
  .text("🌐 حالة الإنترنت", "internet").text("📍 الموقع", "location").row()
  .text("🔔 الإشعارات", "notifications").text("🔐 الصلاحيات", "permissions").row()
  .text("🧾 سجل العمليات", "logs").text("⚙️ إعدادات الأجهزة", "settings").row()
  .text("⛔ فصل جهاز", "disconnect").text("⏸️ إيقاف الاتصال", "stop_connection").row()
  .text("❓ المساعدة", "help").text("📦 معلومات التطبيق", "about").row()
  .text("🟢 حالة الخادم", "server_status");

const backMenu = new InlineKeyboard().text("⬅️ رجوع للقائمة", "main_menu");

const pages = {
  devices: "📱 أجهزتي\n\nلا توجد أجهزة مرتبطة بعد. بنضيف أول جهاز بعد ما نجهز تطبيق الأندرويد.",
  add_device: "➕ إضافة جهاز\n\nبنفعّل رمز الربط الآمن في مرحلة ربط التطبيق بالخادم.",
  device_info: "ℹ️ معلومات الجهاز\n\nاربط جهازًا أولًا عشان تظهر معلوماته هنا.",
  battery: "🔋 البطارية\n\nاربط جهازًا أولًا عشان تظهر نسبة البطارية وحالة الشحن.",
  internet: "🌐 حالة الإنترنت\n\nاربط جهازًا أولًا عشان تظهر حالة اتصاله.",
  location: "📍 الموقع\n\nالموقع يظهر فقط بعد موافقة صاحب الجهاز من داخل التطبيق.",
  notifications: "🔔 الإشعارات\n\nبنضبط إشعارات الاتصال والبطارية بعد ربط أول جهاز.",
  permissions: "🔐 الصلاحيات\n\nكل صلاحية تُطلب من صاحب الجهاز، ويقدر يرفضها أو يلغيها من إعدادات الأندرويد.",
  logs: "🧾 سجل العمليات\n\nلا توجد عمليات مسجلة بعد.",
  settings: "⚙️ إعدادات الأجهزة\n\nبنضيف تسمية الجهاز وإيقاف الاتصال وفصله بعد ربط أول جهاز.",
  disconnect: "⛔ فصل جهاز\n\nلا توجد أجهزة مرتبطة لفصلها.",
  stop_connection: "⏸️ إيقاف الاتصال\n\nلا يوجد اتصال جهاز نشط حاليًا.",
  help: "❓ المساعدة\n\n/start لعرض القائمة\n/ping لفحص البوت\n/id لعرض معرّفك",
  about: "📦 معلومات التطبيق\n\nDevice Manager\nإدارة أجهزتك بموافقة أصحابها عبر بوت تيليجرام.",
};

export function registerCommands(bot) {
  bot.use(async (ctx, next) => {
    if (OWNER_ID && ctx.from?.id !== OWNER_ID) {
      await ctx.reply("⛔ هذا البوت خاص بالمدير فقط.");
      return;
    }
    await next();
  });

  bot.command("start", async (ctx) => {
    await ctx.reply("🦅 أهلًا بك في لوحة تحكم Device Manager\nاختر من الأزرار تحت:", {
      reply_markup: mainMenu,
    });
  });

  bot.command("help", async (ctx) => {
    await ctx.reply(pages.help, { reply_markup: backMenu });
  });

  bot.command("ping", async (ctx) => {
    await ctx.reply("🏓 pong — البوت شغال");
  });

  bot.command("id", async (ctx) => {
    await ctx.reply(`معرّفك: ${ctx.from.id}\nمعرّف المحادثة: ${ctx.chat.id}`);
  });

  bot.callbackQuery("main_menu", async (ctx) => {
    await ctx.answerCallbackQuery();
    await ctx.editMessageText("🦅 أهلًا بك في لوحة تحكم Device Manager\nاختر من الأزرار تحت:", {
      reply_markup: mainMenu,
    });
  });

  for (const [action, text] of Object.entries(pages)) {
    bot.callbackQuery(action, async (ctx) => {
      await ctx.answerCallbackQuery();
      await ctx.editMessageText(text, { reply_markup: backMenu });
    });
  }

  bot.callbackQuery("server_status", async (ctx) => {
    await ctx.answerCallbackQuery();
    const minutes = Math.floor(process.uptime() / 60);
    await ctx.editMessageText(`🟢 حالة الخادم\n\nالخادم شغال.\nمدة التشغيل: ${minutes} دقيقة.`, {
      reply_markup: backMenu,
    });
  });

  bot.on("message:text", async (ctx) => {
    await ctx.reply("اختر من القائمة تحت 👇", { reply_markup: mainMenu });
  });
}
