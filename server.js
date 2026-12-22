
import http from "node:http";
import crypto from "node:crypto";

const PORT = Number(process.env.PORT || 3000);
const PAIR_CODE = process.env.DEVICE_PAIR_CODE;

const devices = new Map();

const server = http.createServer((req, res) => {
  res.setHeader("Content-Type", "application/json; charset=utf-8");

  if (req.method === "GET" && req.url === "/") {
    res.end(JSON.stringify({
      status: "running",
      service: "Device Manager"
    }));
    return;
  }

  if (req.method === "POST" && req.url === "/api/device/status") {
    let body = "";

    req.on("data", chunk => {
      body += chunk;
      if (body.length > 10000) req.destroy();
    });

    req.on("end", () => {
      try {
        const data = JSON.parse(body);

        if (!PAIR_CODE || data.pairCode !== PAIR_CODE) {
          res.writeHead(401);
          res.end(JSON.stringify({ error: "Invalid pairing code" }));
          return;
        }

        if (!data.deviceId || !data.name) {
          res.writeHead(400);
          res.end(JSON.stringify({ error: "Missing device information" }));
          return;
        }

        devices.set(data.deviceId, {
          id: data.deviceId,
          name: String(data.name).slice(0, 50),
          model: data.model || "Unknown",
          battery: data.battery ?? null,
          network: data.network || "Unknown",
          lastSeen: Date.now()
        });

        res.end(JSON.stringify({ success: true }));
      } catch {
        res.writeHead(400);
        res.end(JSON.stringify({ error: "Invalid JSON" }));
      }
    });

    return;
  }

  if (req.method === "GET" && req.url === "/api/device/list") {
    res.end(JSON.stringify({
      devices: [...devices.values()]
    }));
    return;
  }

  res.writeHead(404);
  res.end(JSON.stringify({ error: "Not found" }));
});

server.listen(PORT, () => {
  console.log(`Device Manager server running on ${PORT}`);
});
