import { InlineKeyboard } from "grammy";
import crypto from "node:crypto";

export function registerCommands(
  bot,
  { devices, pairingCodes, pendingCommands }
) {
  const mainMenu = new InlineKeyboard()
    .text("📱 الأجهزة", "devices").row()
    .text("➕ ربط جهاز", "add_device")
    .text("📊 حالة السيرفر", "server_status").row()
    .text("📷 الكاميرا", "camera_menu")
    .text("🖥️ الشاشة", "screen_menu").row()
    .text("🎙️ الصوت", "audio_menu")
    .text("💬 الرسائل", "messages_menu").row()
    .text("📍 الموقع", "location_menu")
    .text("🔄 تحديث المعلومات", "refresh");

  const cameraMenu = new InlineKeyboard()
    .text("📸 طلب صورة أمامية", "camera_front").row()
    .text("📸 طلب صورة خلفية", "camera_back").row()
    .text("⬅️ القائمة الرئيسية", "home");

  const screenMenu = new InlineKeyboard()
    .text("🖥️ طلب مشاركة الشاشة", "screen_share").row()
    .text("📷 طلب لقطة شاشة", "screen_capture").row()
    .text("⏹️ إيقاف المشاركة", "screen_stop").row()
    .text("⬅️ القائمة الرئيسية", "home");

  const audioMenu = new InlineKeyboard()
    .text("🎙️ طلب تسجيل صوت", "audio_record").row()
    .text("⬅️ القائمة الرئيسية", "home");

  const messagesMenu = new InlineKeyboard()
    .text("✉️ إرسال رسالة للتطبيق", "send_message").row()
    .text("🔔 إرسال إشعار للجهاز", "send_notification").row()
    .text("⬅️ القائمة الرئيسية", "home");

  const waitingForText = new Map();

  function getDeviceList() {
    return [...devices.entries()];
  }

  function getFirstDevice() {
    const list = getDeviceList();
    return list.length ? list[0] : null;
  }

  function enqueue(deviceId, type, payload = {}) {
    const id = crypto.randomUUID();
    const queue = pendingCommands.get(deviceId) || [];

    queue.push({
      id,
      type,
      payload,
      createdAt: Date.now()
    });

    pendingCommands.set(deviceId, queue);
    return id;
  }

  async function requestDevice(ctx, type, payload = {}) {
    const entry = getFirstDevice();

    if (!entry) {
      await ctx.reply("⚠️ لا يوجد جهاز مرتبط. اربط جهازك أولاً.");
      return;
    }

    const [deviceId] = entry;
    const commandId = enqueue(deviceId, type, payload);

    await ctx.reply(
      `✅ تم إرسال الطلب إلى الجهاز.\n` +
      `رقم الطلب: ${commandId}\n\n` +
      `بانتظار استجابة التطبيق وموافقة صاحب الجهاز عند الحاجة.`
    );
  }

  bot.command("start", async (ctx) => {
    await ctx.reply(
      "🦅 أهلاً بك في لوحة تحكم أبو صقر 715\n\nاختر الخدمة:",
      { reply_markup: mainMenu }
    );
  });

  bot.command("menu", async (ctx) => {
    await ctx.reply("🦅 القائمة الرئيسية:", {
      reply_markup: mainMenu
    });
  });

  bot.command("devices", async (ctx) => {
    const list = getDeviceList();

    if (!list.length) {
      await ctx.reply("لا توجد أجهزة مرتبطة حالياً.");
      return;
    }

    for (const [id, device] of list) {
      await ctx.reply(
        `📱 الجهاز: ${device.model || id}\n` +
        `🔋 البطارية: ${device.battery ?? "غير معروف"}%\n` +
        `🌐 الإنترنت: ${device.internet ? "متصل" : "غير معروف"}\n` +
        `🕒 آخر تحديث: ${device.lastUpdate || "غير معروف"}`
      );
    }
  });

  bot.command("status", async (ctx) => {
    await ctx.reply(
      `🟢 السيرفر يعمل\n` +
      `📱 الأجهزة المرتبطة: ${devices.size}`
    );
  });

  bot.on("callback_query:data", async (ctx) => {
    const action = ctx.callbackQuery.data;

    await ctx.answerCallbackQuery();

    if (action === "home") {
      await ctx.reply("🦅 القائمة الرئيسية:", {
        reply_markup: mainMenu
      });
      return;
    }

    if (action === "devices") {
      const list = getDeviceList();

      if (!list.length) {
        await ctx.reply("لا توجد أجهزة مرتبطة.");
        return;
      }

      for (const [id, device] of list) {
        await ctx.reply(
          `📱 ${device.model || id}\n` +
          `🔋 البطارية: ${device.battery ?? "غير معروف"}%\n` +
          `🌐 الإنترنت: ${device.internet ? "متصل" : "غير معروف"}`
        );
      }
      return;
    }

    if (action === "add_device") {
      const code = crypto.randomBytes(3).toString("hex").toUpperCase();

      pairingCodes.set(code, {
        ownerId: String(ctx.from.id),
        expiresAt: Date.now() + 5 * 60 * 1000
      });

      await ctx.reply(
        `🔐 رمز ربط الجهاز:\n\n${code}\n\n` +
        `⏳ صالح لمدة 5 دقائق.\n` +
        `أدخله داخل تطبيق أبو صقر على الجهاز الذي تملكه.`
      );
      return;
    }

    if (action === "server_status") {
      await ctx.reply(
        `🟢 السيرفر يعمل\n📱 الأجهزة: ${devices.size}\n` +
        `📨 الطلبات المعلقة: ${
          [...pendingCommands.values()].reduce(
            (sum, queue) => sum + queue.length, 0
          )
        }`
      );
      return;
    }

    if (action === "refresh") {
      await ctx.reply("🔄 يتم تحديث المعلومات عند وصول تحديث جديد من الجهاز.");
      return;
    }

    if (action === "camera_menu") {
      await ctx.reply("📷 قائمة الكاميرا:", {
        reply_markup: cameraMenu
      });
      return;
    }

    if (action === "screen_menu") {
      await ctx.reply("🖥️ قائمة الشاشة:", {
        reply_markup: screenMenu
      });
      return;
    }

    if (action === "audio_menu") {
      await ctx.reply("🎙️ قائمة الصوت:", {
        reply_markup: audioMenu
      });
      return;
    }

    if (action === "messages_menu") {
      await ctx.reply("💬 قائمة الرسائل:", {
        reply_markup: messagesMenu
      });
      return;
    }

    const commands = {
      camera_front: "request_front_camera",
      camera_back: "request_back_camera",
      screen_share: "request_screen_share",
      screen_capture: "request_screen_capture",
      screen_stop: "stop_screen_share",
      audio_record: "request_audio_recording",
      location_menu: "request_location"
    };

    if (commands[action]) {
      await requestDevice(ctx, commands[action]);
      return;
    }

    if (action === "send_message" || action === "send_notification") {
      waitingForText.set(ctx.from.id, action);

      await ctx.reply(
        action === "send_message"
          ? "✉️ أرسل نص الرسالة التي تريد عرضها في التطبيق."
          : "🔔 أرسل نص الإشعار الذي تريد إظهاره على الجهاز."
      );
      return;
    }

    if (action === "location_menu") {
      await requestDevice(ctx, "request_location");
    }
  });

  bot.on("message:text", async (ctx, next) => {
    const action = waitingForText.get(ctx.from.id);

    if (!action || ctx.message.text.startsWith("/")) {
      return next();
    }

    waitingForText.delete(ctx.from.id);

    await requestDevice(
      ctx,
      action === "send_message" ? "display_message" : "display_notification",
      { text: ctx.message.text }
    );
  });
}
