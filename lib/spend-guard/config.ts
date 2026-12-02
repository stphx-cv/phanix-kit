import "server-only";

import type { SpendGuardConfig } from "./types";

export const KEY_PREFIX = "phanix-kit:";
export const KILL_SWITCH_KEY = `${KEY_PREFIX}kill-switch`;
export const KEY_TTL_SECONDS = 172_800; // 48 horas
export const MICROS_PER_USD = 1_000_000;

// Si SPEND_GUARD_IP_SALT está vacío, se usa esta sal fija para que el hash funcione
// sin configuración adicional. En producción conviene definir una sal propia en el entorno.
export const DEFAULT_IP_SALT = "phanix-kit-default-ip-salt";

export const DEFAULT_DAILY_BUDGET_USD = 2;
export const DEFAULT_RESERVE_USD = 0.012;
export const DEFAULT_DEVICE_DAILY_LIMIT = 5;
export const DEFAULT_NETWORK_DAILY_LIMIT = 30;
export const DEFAULT_TIMEZONE = "America/Lima";

function parsePositiveFloat(
  rawValue: string | undefined,
  fallback: number
): number {
  if (!rawValue) {
    return fallback;
  }
  const parsed = Number.parseFloat(rawValue.trim());
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return fallback;
  }
  return parsed;
}

function parsePositiveInt(
  rawValue: string | undefined,
  fallback: number
): number {
  if (!rawValue) {
    return fallback;
  }
  const parsed = Number.parseInt(rawValue.trim(), 10);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return fallback;
  }
  return parsed;
}

function parseTrimmedString(rawValue: string | undefined): string {
  return rawValue?.trim() ?? "";
}

function parseTimezone(rawValue: string | undefined, fallback: string): string {
  const candidate = parseTrimmedString(rawValue);
  if (!candidate) {
    return fallback;
  }
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: candidate });
    return candidate;
  } catch {
    return fallback;
  }
}

export function getSpendGuardConfig(
  env: Record<string, string | undefined> = process.env
): SpendGuardConfig {
  const configuredSalt = parseTrimmedString(env.SPEND_GUARD_IP_SALT);
  const redisUrl =
    parseTrimmedString(env.UPSTASH_REDIS_REST_URL) ||
    parseTrimmedString(env.KV_REST_API_URL);
  const redisToken =
    parseTrimmedString(env.UPSTASH_REDIS_REST_TOKEN) ||
    parseTrimmedString(env.KV_REST_API_TOKEN);

  return {
    dailyBudgetUsd: parsePositiveFloat(
      env.SPEND_GUARD_DAILY_BUDGET_USD,
      DEFAULT_DAILY_BUDGET_USD
    ),
    reserveUsd: parsePositiveFloat(
      env.SPEND_GUARD_RESERVE_USD,
      DEFAULT_RESERVE_USD
    ),
    deviceDailyLimit: parsePositiveInt(
      env.SPEND_GUARD_DEVICE_DAILY_LIMIT,
      DEFAULT_DEVICE_DAILY_LIMIT
    ),
    networkDailyLimit: parsePositiveInt(
      env.SPEND_GUARD_NETWORK_DAILY_LIMIT,
      DEFAULT_NETWORK_DAILY_LIMIT
    ),
    ipSalt: configuredSalt || DEFAULT_IP_SALT,
    timezone: parseTimezone(env.SPEND_GUARD_TIMEZONE, DEFAULT_TIMEZONE),
    redisUrl,
    redisToken,
  };
}

export function hasUpstashCredentials(config: SpendGuardConfig): boolean {
  return Boolean(config.redisUrl && config.redisToken);
}

export function usdToMicros(usd: number): number {
  if (!Number.isFinite(usd)) {
    return 0;
  }
  return Math.round(usd * MICROS_PER_USD);
}

export function microsToUsd(micros: number): number {
  if (!Number.isFinite(micros)) {
    return 0;
  }
  return micros / MICROS_PER_USD;
}

export function getDayKey(
  date: Date = new Date(),
  timeZone: string = DEFAULT_TIMEZONE
): string {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const parts = formatter.formatToParts(date);
  const year = parts.find((part) => part.type === "year")?.value ?? "0000";
  const month = parts.find((part) => part.type === "month")?.value ?? "00";
  const day = parts.find((part) => part.type === "day")?.value ?? "00";
  return `${year}-${month}-${day}`;
}

export function buildSpendKey(day: string): string {
  return `${KEY_PREFIX}spend:${day}`;
}

export function buildDeviceKey(deviceId: string, day: string): string {
  return `${KEY_PREFIX}device:${deviceId}:${day}`;
}

export function buildNetworkKey(networkHash: string, day: string): string {
  return `${KEY_PREFIX}network:${networkHash}:${day}`;
}
