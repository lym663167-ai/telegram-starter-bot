import { InlineKeyboard } from "grammy";
import crypto from "node:crypto";

export function registerCommands(
  bot,
  { devices, pairingCodes, pendingCommands, sendDevicePush }
) {
  const mainMenu = new InlineKeyboard()
    .text("📱 الأجهزة", "devices").row()
    .text("➕ ربط جهاز", "add_device")
    .text("📊 حالة السيرفر", "server_status").row()
    .text("📷 الكاميرا", "camera_menu")
    .text("🖼️ معرض الصور", "photos_menu").row()
    .text("🖥️ الشاشة", "screen_menu")
    .text("🎙️ الصوت", "audio_menu").row()
    .text("💬 الرسائل", "messages_menu").row()
    .text("📍 الموقع", "location_menu")
    .text("🔄 تحديث المعلومات", "refresh");

  const cameraMenu = new InlineKeyboard()
    .text("📸 صورة أمامية", "camera_front").row()
    .text("📸 صورة خلفية", "camera_back").row()
    .text("⬅️ القائمة الرئيسية", "home");

  const photosMenu = new InlineKeyboard()
    .text("🖼️ اختيار صور للمشاركة", "photos_select").row()
    .text("📤 مشاركة الصور المختارة", "photos_share").row()
    .text("⬅️ القائمة الرئيسية", "home");

  const screenMenu = new InlineKeyboard()
    .text("🖥️ مشاركة الشاشة", "screen_share").row()
    .text("📷 لقطة شاشة", "screen_capture").row()
    .text("⏹️ إيقاف المشاركة", "screen_stop").row()
    .text("⬅️ القائمة الرئيسية", "home");

  const audioMenu = new InlineKeyboard()
    .text("🎙️ تسجيل صوت", "audio_record").row()
    .text("⬅️ القائمة الرئيسية", "home");

  const messagesMenu = new InlineKeyboard()
    .text("✉️ إرسال رسالة للتطبيق", "send_message").row()
    .text("🔔 إرسال إشعار للجهاز", "send_notification").row()
    .text("📩 مشاركة الرسائل النصية", "sms_menu").row()
    .text("⬅️ القائمة الرئيسية", "home");

  const smsMenu = new InlineKeyboard()
    .text("✅ تفعيل مشاركة SMS", "sms_enable").row()
    .text("⛔ إيقاف مشاركة SMS", "sms_disable").row()
    .text("⬅️ قائمة الرسائل", "messages_menu");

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

  // إضافة الطلب ومحاولة تنبيه الجهاز
  async function requestDevice(ctx, type, payload = {}) {
    const entry = getFirstDevice();

    if (!entry) {
      await ctx.reply(
        "⚠️ لا يوجد جهاز مرتبط. اربط جهازك أولاً."
      );
      return;
    }

    const [deviceId, device] = entry;

    const commandId = enqueue(
      deviceId,
      type,
      payload
    );

    let pushResult = {
      success: false
    };

    if (typeof sendDevicePush === "function") {
      pushResult = await sendDevicePush(device);
    }

    if (pushResult.success) {
      await ctx.reply(
        `✅ أُضيف الطلب إلى قائمة الانتظار.\n` +
        `🔔 أُرسل تنبيه للجهاز.\n` +
        `رقم الطلب: ${commandId}\n\n` +
        `بانتظار استجابة التطبيق وموافقة صاحب الجهاز عند الحاجة.`
      );
    } else {
      await ctx.reply(
        `📨 أُضيف الطلب إلى قائمة الانتظار.\n` +
        `⚠️ تعذر إرسال تنبيه للجهاز حالياً.\n` +
        `رقم الطلب: ${commandId}\n\n` +
        `سيبقى الطلب محفوظاً حتى يحاول التطبيق جلبه.`
      );
    }
  }

  bot.command("start", async (ctx) => {
    await ctx.reply(
      "🦅 أهلاً بك في لوحة التحكم\n\nاختر الخدمة:",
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
      const code = crypto.randomBytes(3)
        .toString("hex")
        .toUpperCase();

      pairingCodes.set(code, {
        ownerId: String(ctx.from.id),
        expiresAt: Date.now() + 5 * 60 * 1000
      });

      await ctx.reply(
        `🔐 رمز ربط الجهاز:\n\n${code}\n\n` +
        `⏳ صالح لمدة 5 دقائق.\n` +
        `أدخله داخل التطبيق على الجهاز الذي تملكه.`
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
      await requestDevice(ctx, "refresh");
      return;
    }

    const menus = {
      camera_menu: ["📷 قائمة الكاميرا:", cameraMenu],
      photos_menu: ["🖼️ معرض الصور:", photosMenu],
      screen_menu: ["🖥️ قائمة الشاشة:", screenMenu],
      audio_menu: ["🎙️ قائمة الصوت:", audioMenu],
      messages_menu: ["💬 قائمة الرسائل:", messagesMenu],
      sms_menu: ["📩 إعداد مشاركة الرسائل النصية:", smsMenu]
    };

    if (menus[action]) {
      const [title, keyboard] = menus[action];
      await ctx.reply(title, {
        reply_markup: keyboard
      });
      return;
    }

    if (action === "sms_enable") {
      await requestDevice(ctx, "request_sms_consent");
      return;
    }

    if (action === "sms_disable") {
      await requestDevice(ctx, "stop_sms_sharing");
      return;
    }

    if (action === "photos_select") {
      await requestDevice(ctx, "request_photo_picker");
      return;
    }

    if (action === "photos_share") {
      await requestDevice(ctx, "share_selected_photos");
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

    if (
      action === "send_message" ||
      action === "send_notification"
    ) {
      waitingForText.set(ctx.from.id, action);

      await ctx.reply(
        action === "send_message"
          ? "✉️ أرسل نص الرسالة التي تريد عرضها في التطبيق."
          : "🔔 أرسل نص الإشعار الذي تريد إظهاره على الجهاز."
      );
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
      action === "send_message"
        ? "display_message"
        : "display_notification",
      {
        text: ctx.message.text
      }
    );
  });
}
