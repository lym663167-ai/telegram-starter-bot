
import {
  registerDevice,
  getDevices,
  getDevice,
  takeDeviceCommands
} from "./deviceStore.js";

export function registerDeviceApi(app) {
  app.use(async (req, res, next) => {
    if (!req.path.startsWith("/api/device/")) return next();

    const secret = process.env.DEVICE_API_SECRET;
    if (!secret || req.headers["x-device-secret"] !== secret) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    next();
  });

  app.post("/api/device/register", (req, res) => {
    try {
      const device = registerDevice(req.body);
      res.json({ success: true, device });
    } catch {
      res.status(400).json({ error: "Registration failed" });
    }
  });

  app.get("/api/device/:id/commands", (req, res) => {
    const device = getDevice(req.params.id);
    if (!device) {
      return res.status(404).json({ error: "Device not found" });
    }

    res.json({ commands: takeDeviceCommands(req.params.id) });
  });

  app.get("/api/device/list", (req, res) => {
    res.json({ devices: getDevices() });
  });
}
