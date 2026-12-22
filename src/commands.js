
import { InlineKeyboard } from "grammy";
import {
  getDevices,
  sendDeviceCommand
} from "./deviceStore.js";

export function registerCommands(bot) {
  bot.command("start", (ctx) => {
    ctx.reply(
      "مرحباً بك في مدير أجهزتك.\n\n/help لعرض الأوامر"
    );
  });

  bot.command("help", (ctx) => {
    ctx.reply(
      "/devices - عرض الأجهزة\n" +
      "/refresh - تحديث معلومات الجهاز\n" +
      "/location - طلب الموقع\n" +
      "/message - إرسال رسالة للجهاز"
    );
  });

  bot.command("devices", async (ctx) => {
    const devices = getDevices();

    if (!devices.length) {
      return ctx.reply("لا توجد أجهزة مسجلة حتى الآن.");
    }

    for (const device of devices) {
      await ctx.reply(
        `الجهاز: ${device.name}\n` +
        `الموديل: ${device.model || "غير معروف"}\n` +
        `البطارية: ${device.battery ?? "؟"}\n` +
        `الحالة: ${device.online ? "متصل" : "غير متصل"}`
      );
    }
  });

  bot.command("refresh", (ctx) => {
    const device = getDevices()[0];
    if (!device) return ctx.reply("لا يوجد جهاز مسجل.");
    sendDeviceCommand(device.id, "refresh_info");
    ctx.reply("تم وضع طلب تحديث المعلومات في قائمة الانتظار.");
  });

  bot.command("location", (ctx) => {
    const device = getDevices()[0];
    if (!device) return ctx.reply("لا يوجد جهاز مسجل.");
    sendDeviceCommand(device.id, "request_location");
    ctx.reply("تم وضع طلب الموقع في قائمة الانتظار. يتطلب إذن الموقع من الجهاز.");
  });

  bot.command("message", (ctx) => {
    ctx.reply("هذه الخاصية تحتاج إضافة استقبال نص الرسالة وتأكيد عرضها على الجهاز في الخطوة القادمة.");
  });
}
