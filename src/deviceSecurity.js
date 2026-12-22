
import crypto from "node:crypto";

export function createPairingCode() {
  return crypto.randomBytes(4).toString("hex").toUpperCase();
}

export function safeCompare(a, b) {
  if (typeof a !== "string" || typeof b !== "string") {
    return false;
  }

  const first = Buffer.from(a);
  const second = Buffer.from(b);

  return first.length === second.length &&
    crypto.timingSafeEqual(first, second);
}

export function createRequestId() {
  return crypto.randomUUID();
}
