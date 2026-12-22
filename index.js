
import http from "node:http";
import { Bot } from "grammy";
import { registerCommands } from "./src/commands.js";

const token = process.env.TELEGRAM_BOT_TOKEN;
const ownerId = process.env.TELEGRAM_OWNER_ID;

if (!token || !ownerId) {
  console.error("Missing Telegram configuration.");
  process.exit(1);
}

const bot = new Bot(token);

bot.use(async (ctx, next) => {
  if (String(ctx.from?.id) !== ownerId) {
    return ctx.reply("غير مصرح لك باستخدام هذا البوت.");
  }
  await next();
});

registerCommands(bot);

const server = http.createServer((req, res) => {
  if (req.method === "GET" && req.url === "/") {
    res.writeHead(200, {
      "content-type": "text/plain; charset=utf-8"
    });
    return res.end("Device Manager Bot is running");
  }

  if (req.method === "POST" && req.url === "/api/device/status") {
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

        if (!data.deviceId || !data.name) {
          res.writeHead(400);
          return res.end("Invalid device data");
        }

        console.log("Device status received:", {
          deviceId: data.deviceId,
          name: data.name,
          model: data.model,
          battery: data.battery
        });

        res.writeHead(200, {
          "content-type": "application/json"
        });
        res.end(JSON.stringify({ success: true }));
      } catch {
        res.writeHead(400);
        res.end("Invalid JSON");
      }
    });

    return;
  }

  res.writeHead(404);
  res.end("Not found");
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
