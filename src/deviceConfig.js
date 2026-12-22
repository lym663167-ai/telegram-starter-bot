
export const DEVICE_CONFIG = {
  onlineTimeout: 90000,
  maxQueuedCommands: 20,
  maxDeviceNameLength: 50,
  allowedCommands: [
    "refresh_info",
    "request_location",
    "request_screen",
    "show_message"
  ]
};

export function isDeviceOnline(lastSeen) {
  return Date.now() - lastSeen < DEVICE_CONFIG.onlineTimeout;
}
