
import crypto from "node:crypto";

const sessions = new Map();

export function createDeviceToken(deviceId) {
  const token = crypto.randomBytes(32).toString("hex");

  sessions.set(deviceId, {
    token,
    createdAt: Date.now()
  });

  return token;
}

export function verifyDeviceToken(deviceId, token) {
  const session = sessions.get(deviceId);

  if (!session || !token) return false;

  return crypto.timingSafeEqual(
    Buffer.from(session.token),
    Buffer.from(token)
  );
}

export function revokeDeviceToken(deviceId) {
  sessions.delete(deviceId);
}
