import http from "node:http";
import crypto from "node:crypto";
import { Bot } from "grammy";
import { registerCommands } from "./src/commands.js";

import {
  initializeApp,
  cert,
  getApps
} from "firebase-admin/app";

import { getMessaging } from "firebase-admin/messaging";

const token = process.env.TELEGRAM_BOT_TOKEN;

const ownerIds = (
  process.env.TELEGRAM_OWNER_ID ||
  process.env.OWNER_IDS ||
  ""
)
  .split(",")
  .map(id => id.trim())
  .filter(Boolean);

if (!token || ownerIds.length === 0) {
  console.error("Missing Telegram configuration.");
  process.exit(1);
}

// إعداد Firebase Admin
let firebaseReady = false;

try {
  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;

  const privateKey = (
    process.env.FIREBASE_PRIVATE_KEY || ""
  ).replace(/\\n/g, "\n").trim();

  if (!projectId || !clientEmail || !privateKey) {
    throw new Error("Missing Firebase environment variables");
  }

  if (!getApps().length) {
    initializeApp({
      credential: cert({
        projectId,
        clientEmail,
        privateKey
      })
    });
  }

  firebaseReady = true;
  console.log("Firebase Admin initialized");

} catch (error) {
  console.error("Firebase initialization failed:", error.message);
}

// إرسال تنبيه للجهاز
async function sendDevicePush(device) {
  if (!firebaseReady) {
    return {
      success: false,
      error: "Firebase is not ready"
    };
  }

  if (!device?.fcmToken) {
    return {
      success: false,
      error: "Device has no FCM token"
    };
  }

  try {
    const messageId = await getMessaging().send({
      token: device.fcmToken,
      data: {
        action: "refresh"
      },
      android: {
        priority: "high"
      }
    });

    console.log(
      "FCM notification sent:",
      device.deviceId,
      messageId
    );

    return {
      success: true,
      messageId
    };

  } catch (error) {
    console.error("FCM send failed:", error.message);

    return {
      success: false,
      error: error.message
    };
  }
}

const bot = new Bot(token);

const devices = new Map();
const pairingCodes = new Map();
const pendingCommands = new Map();

// حماية البوت: السماح للحسابين
bot.use(async (ctx, next) => {
  if (!ownerIds.includes(String(ctx.from?.id))) {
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

// تسجيل أوامر البوت
registerCommands(bot, {
  devices,
  pairingCodes,
  pendingCommands,
  sendDevicePush
});

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";

    req.on("data", chunk => {
      body += chunk;

      if (body.length > 10000) {
        reject(new Error("Request body too large"));
        req.destroy();
      }
    });

    req.on("end", () => {
      try {
        resolve(JSON.parse(body || "{}"));
      } catch {
        reject(new Error("Invalid JSON"));
      }
    });

    req.on("error", reject);
  });
}

function sendJson(res, status, data) {
  res.writeHead(status);
  res.end(JSON.stringify(data));
}

function authenticateDevice(req) {
  const auth = req.headers.authorization || "";

  if (!auth.startsWith("Bearer ")) {
    return null;
  }

  const deviceToken = auth.slice(7);

  return [...devices.values()].find(
    device => device.deviceToken === deviceToken
  ) || null;
}

const server = http.createServer(async (req, res) => {
  res.setHeader(
    "Content-Type",
    "application/json; charset=utf-8"
  );

  try {
    // حالة السيرفر
    if (req.method === "GET" && req.url === "/") {
      return sendJson(res, 200, {
        name: "Abu Saqr 715",
        status: "online"
      });
    }

    if (req.method === "GET" && req.url === "/api/status") {
      return sendJson(res, 200, {
        status: "online",
        firebase: firebaseReady,
        devices: devices.size,
        pendingCommands: [...pendingCommands.values()]
          .reduce((sum, queue) => sum + queue.length, 0)
      });
    }

    // ربط جهاز
    if (req.method === "POST" && req.url === "/api/pair") {
      const data = await readBody(req);

      const code = String(data.code || "")
        .trim()
        .toUpperCase();

      const pending = pairingCodes.get(code);

      if (
        !pending ||
        pending.expiresAt < Date.now() ||
        !ownerIds.includes(String(pending.ownerId))
      ) {
        return sendJson(res, 401, {
          error: "Invalid or expired pairing code"
        });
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
        deviceToken,
        fcmToken: null
      });

      pendingCommands.set(deviceId, []);

      return sendJson(res, 200, {
        success: true,
        deviceId,
        deviceToken
      });
    }

    // تسجيل رمز Firebase للجهاز
    if (
      req.method === "POST" &&
      req.url === "/api/device/fcm-token"
    ) {
      const device = authenticateDevice(req);

      if (!device) {
        return sendJson(res, 401, {
          error: "Unauthorized device"
        });
      }

      const data = await readBody(req);
      const fcmToken = String(data.fcmToken || "").trim();

      if (!fcmToken || fcmToken.length > 4096) {
        return sendJson(res, 400, {
          error: "Invalid FCM token"
        });
      }

      device.fcmToken = fcmToken;

      console.log(
        "Firebase token registered:",
        device.deviceId
      );

      return sendJson(res, 200, {
        success: true,
        message: "Firebase token saved"
      });
    }

    // تحديث معلومات الجهاز
    if (
      req.method === "POST" &&
      req.url === "/api/device/update"
    ) {
      const device = authenticateDevice(req);

      if (!device) {
        return sendJson(res, 401, {
          error: "Unauthorized device"
        });
      }

      const data = await readBody(req);

      device.battery = Number(
        data.battery ?? device.battery
      );

      device.internet = Boolean(data.internet);
      device.model = data.model || device.model;
      device.manufacturer =
        data.manufacturer || device.manufacturer;

      device.androidVersion =
        data.androidVersion || device.androidVersion;

      device.lastUpdate = new Date().toISOString();

      console.log("Device updated:", device.deviceId);

      return sendJson(res, 200, {
        success: true
      });
    }

    // جلب طلبات الجهاز
    if (
      req.method === "GET" &&
      req.url === "/api/device/next"
    ) {
      const device = authenticateDevice(req);

      if (!device) {
        return sendJson(res, 401, {
          error: "Unauthorized device"
        });
      }

      const queue =
        pendingCommands.get(device.deviceId) || [];

      const command = queue.shift();

      pendingCommands.set(device.deviceId, queue);

      return sendJson(res, 200, {
        success: true,
        command: command || null
      });
    }

    return sendJson(res, 404, {
      error: "Not found"
    });

  } catch (error) {
    console.error("Request error:", error.message);

    return sendJson(res, 400, {
      error: error.message
    });
  }
});

const port = Number(process.env.PORT || 3000);

server.listen(port, async () => {
  console.log(`API listening on ${port}`);

  try {
    await bot.start({
      onStart: () => {
        console.log("Telegram bot started");
      }
    });
  } catch (error) {
    console.error(
      "Telegram bot error:",
      error.message
    );
  }
});

process.once("SIGTERM", () => {
  bot.stop();
  server.close();
});
