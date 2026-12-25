import http from "node:http";
import crypto from "node:crypto";
import { Bot } from "grammy";
import { registerCommands } from "./src/commands.js";

const token = process.env.TELEGRAM_BOT_TOKEN;
const ownerId = process.env.TELEGRAM_OWNER_ID;

if (!token || !ownerId) {
  console.error("Missing Telegram configuration.");
  process.exit(1);
}

const bot = new Bot(token);

// تخزين الأجهزة ورموز الربط
const devices = new Map();
const pairingCodes = new Map();

// حماية البوت
bot.use(async (ctx, next) => {
  if (String(ctx.from?.id) !== ownerId) {
    if (ctx.callbackQuery) {
      await ctx.answerCallbackQuery({
        text: "غير مصرح لك باستخدام هذا البوت.",
        show_alert: true
      });
    } else if (ctx.chat) {
      await ctx.reply("⛔ غير مصرح لك باستخدام هذا البوت.");
    }
    return;
  }

  await next();
});

// تسجيل الأوامر وتمرير بيانات الأجهزة
registerCommands(bot, { devices, pairingCodes });

// استقبال طلبات السيرفر
const server = http.createServer((req, res) => {
  res.setHeader("Content-Type", "application/json; charset=utf-8");

  if (req.method === "GET" && req.url === "/") {
    res.writeHead(200);
    return res.end(JSON.stringify({
      name: "Abu Saqr 715",
      status: "online"
    }));
  }

  if (req.method === "GET" && req.url === "/api/status") {
    res.writeHead(200);
    return res.end(JSON.stringify({
      status: "online",
      devices: devices.size
    }));
  }

  if (
    req.method !== "POST" ||
    !["/api/pair", "/api/device/update"].includes(req.url)
  ) {
    res.writeHead(404);
    return res.end(JSON.stringify({
      error: "Not found"
    }));
  }

  let body = "";

  req.on("data", chunk => {
    body += chunk;

    if (body.length > 10000) {
      req.destroy();
    }
  });

  req.on("end", () => {
    try {
      const data = JSON.parse(body);

      // ربط جهاز جديد
      if (req.url === "/api/pair") {
        const code = String(data.code || "").trim().toUpperCase();
        const pending = pairingCodes.get(code);

        if (
          !pending ||
          pending.expiresAt < Date.now() ||
          pending.ownerId !== ownerId
        ) {
          res.writeHead(401);
          return res.end(JSON.stringify({
            error: "Invalid or expired pairing code"
          }));
        }

        pairingCodes.delete(code);

        const deviceToken = crypto.randomBytes(32).toString("hex");
        const deviceId = crypto.randomUUID();

        devices.set(deviceId, {
          deviceId,
          name: data.deviceName || data.model || "جهاز جديد",
          model: data.model || "Unknown",
          manufacturer: data.manufacturer || "Unknown",
          androidVersion: data.androidVersion || "Unknown",
          battery: null,
          internet: null,
          lastUpdate: null,
          deviceToken
        });

        res.writeHead(200);

        return res.end(JSON.stringify({
          success: true,
          deviceId,
          deviceToken
        }));
      }

      // تحديث معلومات جهاز مرتبط
      if (req.url === "/api/device/update") {
        const auth = req.headers.authorization || "";

        const deviceToken = auth.startsWith("Bearer ")
          ? auth.slice(7)
          : "";

        const device = [...devices.values()].find(
          item => item.deviceToken === deviceToken
        );

        if (!device) {
          res.writeHead(401);
          return res.end(JSON.stringify({
            error: "Unauthorized device"
          }));
        }

        device.battery = Number(data.battery ?? device.battery);
        device.internet = Boolean(data.internet);
        device.model = data.model || device.model;
        device.manufacturer = data.manufacturer || device.manufacturer;
        device.androidVersion = data.androidVersion || device.androidVersion;
        device.lastUpdate = new Date().toISOString();

        console.log("Device updated:", device.deviceId);

        res.writeHead(200);

        return res.end(JSON.stringify({
          success: true
        }));
      }

    } catch (error) {
      console.error("Request error:", error.message);

      res.writeHead(400);

      res.end(JSON.stringify({
        error: "Invalid request"
      }));
    }
  });
});

const port = Number(process.env.PORT || 3000);

server.listen(port, async () => {
  console.log(`Server listening on port ${port}`);

  try {
    await bot.start({
      onStart: () => console.log("Telegram bot started")
    });
  } catch (error) {
    console.error("Telegram bot error:", error.message);
  }
});

process.once("SIGTERM", () => {
  bot.stop();
  server.close();
});
