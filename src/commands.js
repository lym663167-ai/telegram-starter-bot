
import { InlineKeyboard } from "grammy";

// ضع معرّفات الحسابات المصرح بها في OWNER_IDS
// وافصل بينها بفواصل من إعدادات الاستضافة.
const OWNER_IDS = new Set(
  (process.env.OWNER_IDS || "")
    .split(",")
    .map(id => id.trim())
    .filter(Boolean)
);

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
  devices: "📱 أجهزتي\n\nلا توجد أجهزة مرتبطة بعد.",
  add_device: "➕ إضافة جهاز\n\nسيتم تفعيل رمز الربط الآمن عند تجهيز الاتصال بالخادم.",
  device_info: "ℹ️ معلومات الجهاز\n\nاربط جهازًا أولًا.",
  battery: "🔋 البطارية\n\nاربط جهازًا أولًا.",
  internet: "🌐 حالة الإنترنت\n\nاربط جهازًا أولًا.",
  location: "📍 الموقع\n\nيتطلب موافقة صاحب الجهاز.",
  notifications: "🔔 الإشعارات\n\nستظهر بعد ربط الجهاز.",
  permissions: "🔐 الصلاحيات\n\nكل صلاحية تتطلب موافقة صاحب الجهاز.",
  logs: "🧾 سجل العمليات\n\nلا توجد عمليات مسجلة بعد.",
  settings: "⚙️ إعدادات الأجهزة\n\nستتوفر بعد ربط أول جهاز.",
  disconnect: "⛔ فصل جهاز\n\nلا توجد أجهزة مرتبطة.",
  stop_connection: "⏸️ إيقاف الاتصال\n\nلا يوجد اتصال نشط.",
  help: "❓ المساعدة\n\n/start لعرض القائمة\n/ping لفحص البوت\n/id لعرض معرّفك",
  about: "📦 Device Manager\nإدارة أجهزتك بموافقة أصحابها عبر بوت تيليجرام."
};

export function registerCommands(bot) {
  bot.use(async (ctx, next) => {
    const userId = String(ctx.from?.id || "");

    if (!OWNER_IDS.has(userId)) {
      if (ctx.callbackQuery) {
        await ctx.answerCallbackQuery({
          text: "غير مصرح لك باستخدام البوت.",
          show_alert: true
        });
      } else if (ctx.chat) {
        await ctx.reply("⛔ هذا البوت خاص بالحسابات المصرح بها.");
      }
      return;
    }

    await next();
  });

  bot.command("start", async ctx => {
    await ctx.reply(
      "🦅 أهلًا بك في لوحة تحكم Device Manager\nاختر من الأزرار تحت:",
      { reply_markup: mainMenu }
    );
  });

  bot.command("help", async ctx => {
    await ctx.reply(pages.help, { reply_markup: backMenu });
  });

  bot.command("ping", async ctx => {
    await ctx.reply("🏓 البوت شغال");
  });

  bot.command("id", async ctx => {
    await ctx.reply(`معرّف حسابك: ${ctx.from.id}`);
  });

  bot.callbackQuery("main_menu", async ctx => {
    await ctx.answerCallbackQuery();
    await ctx.editMessageText(
      "🦅 أهلًا بك في لوحة تحكم Device Manager\nاختر من الأزرار تحت:",
      { reply_markup: mainMenu }
    );
  });

  for (const [action, message] of Object.entries(pages)) {
    bot.callbackQuery(action, async ctx => {
      await ctx.answerCallbackQuery();
      await ctx.editMessageText(message, { reply_markup: backMenu });
    });
  }

  bot.callbackQuery("server_status", async ctx => {
    await ctx.answerCallbackQuery();
    const minutes = Math.floor(process.uptime() / 60);

    await ctx.editMessageText(
      `🟢 الخادم شغال.\nمدة التشغيل: ${minutes} دقيقة.`,
      { reply_markup: backMenu }
    );
  });

  bot.on("message:text", async ctx => {
    await ctx.reply("اختر من القائمة تحت 👇", {
      reply_markup: mainMenu
    });
  });
}
