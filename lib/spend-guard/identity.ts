import "server-only";

import { createHash, randomUUID } from "node:crypto";

export const DEVICE_COOKIE_NAME = "phanix_device";
export const DEVICE_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365; // 1 año

const SAFE_DEVICE_ID_PATTERN = /^[A-Za-z0-9_-]{8,128}$/;

function parseCookieHeader(cookieHeader: string | null): Map<string, string> {
  const cookies = new Map<string, string>();
  if (!cookieHeader) {
    return cookies;
  }
  for (const part of cookieHeader.split(";")) {
    const separatorIndex = part.indexOf("=");
    if (separatorIndex === -1) {
      continue;
    }
    const name = part.slice(0, separatorIndex).trim();
    const value = part.slice(separatorIndex + 1).trim();
    if (name) {
      cookies.set(name, value);
    }
  }
  return cookies;
}

export function getOrCreateDeviceId(request: Request): {
  deviceId: string;
  isNew: boolean;
} {
  const cookies = parseCookieHeader(request.headers.get("cookie"));
  const existing = cookies.get(DEVICE_COOKIE_NAME);
  if (existing && SAFE_DEVICE_ID_PATTERN.test(existing)) {
    return { deviceId: existing, isNew: false };
  }
  return { deviceId: randomUUID(), isNew: true };
}

export function getDeviceCookieOptions() {
  return {
    httpOnly: true,
    secure: true,
    sameSite: "lax" as const,
    path: "/",
    maxAge: DEVICE_COOKIE_MAX_AGE_SECONDS,
  };
}

export function extractClientIp(headers: Headers): string {
  const forwardedFor = headers.get("x-forwarded-for");
  if (forwardedFor) {
    const firstIp = forwardedFor.split(",")[0]?.trim();
    if (firstIp) {
      return firstIp;
    }
  }

  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) {
    return realIp;
  }

  return "unknown";
}

export function hashNetworkIp(ip: string, salt: string): string {
  return createHash("sha256").update(`${salt}:${ip}`).digest("hex");
}

export function getNetworkHash(request: Request, salt: string): string {
  const ip = extractClientIp(request.headers);
  return hashNetworkIp(ip, salt);
}
