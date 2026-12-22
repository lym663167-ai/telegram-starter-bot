
const devices = new Map();
const commandQueues = new Map();

const allowedCommands = new Set([
  "refresh_info",
  "request_location",
  "request_screen",
  "show_message"
]);

export function registerDevice(data) {
  if (!data.deviceId || !data.pairCode) {
    throw new Error("Missing device credentials");
  }

  const expected = process.env.DEVICE_PAIR_CODE;

  if (!expected || data.pairCode !== expected) {
    throw new Error("Invalid pairing code");
  }

  const device = {
    id: data.deviceId,
    name: String(data.name || "My Device").slice(0, 50),
    manufacturer: data.manufacturer,
    model: data.model,
    androidVersion: data.androidVersion,
    battery: data.battery,
    charging: data.charging,
    network: data.network,
    lastSeen: Date.now()
  };

  devices.set(device.id, device);
  return device;
}

export function getDevices() {
  return [...devices.values()].map(device => ({
    ...device,
    online: Date.now() - device.lastSeen < 90000
  }));
}

export function getDevice(id) {
  return devices.get(id) || null;
}

export function sendDeviceCommand(id, command, payload = {}) {
  if (!devices.has(id)) {
    throw new Error("Device not found");
  }

  if (!allowedCommands.has(command)) {
    throw new Error("Command not allowed");
  }

  const queue = commandQueues.get(id) || [];

  if (queue.length >= 20) {
    throw new Error("Command queue full");
  }

  queue.push({
    command,
    payload,
    createdAt: Date.now()
  });

  commandQueues.set(id, queue);
}

export function takeDeviceCommands(id) {
  const queue = commandQueues.get(id) || [];
  commandQueues.set(id, []);
  return queue;
}
