
export function logDeviceEvent(event, details = {}) {
  const safeDetails = {
    deviceId: details.deviceId || "unknown",
    action: event,
    time: new Date().toISOString(),
    status: details.status || "info"
  };

  console.log("[DEVICE EVENT]", safeDetails);
}

export function logSecurityEvent(event, deviceId) {
  console.warn("[SECURITY EVENT]", {
    event,
    deviceId,
    time: new Date().toISOString()
  });
}
