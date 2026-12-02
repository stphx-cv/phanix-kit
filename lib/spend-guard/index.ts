import "server-only";

export {
  buildDeviceKey,
  buildNetworkKey,
  buildSpendKey,
  DEFAULT_DAILY_BUDGET_USD,
  DEFAULT_DEVICE_DAILY_LIMIT,
  DEFAULT_IP_SALT,
  DEFAULT_NETWORK_DAILY_LIMIT,
  DEFAULT_RESERVE_USD,
  DEFAULT_TIMEZONE,
  getDayKey,
  getSpendGuardConfig,
  hasUpstashCredentials,
  KEY_PREFIX,
  KEY_TTL_SECONDS,
  KILL_SWITCH_KEY,
  MICROS_PER_USD,
  microsToUsd,
  usdToMicros,
} from "./config";
export {
  createUpstashStoreIfConfigured,
  getGuardHttpStatus,
  guardUnavailableResult,
  safeCheckAndReserve,
} from "./guard";
export {
  DEVICE_COOKIE_MAX_AGE_SECONDS,
  DEVICE_COOKIE_NAME,
  extractClientIp,
  getDeviceCookieOptions,
  getNetworkHash,
  getOrCreateDeviceId,
  hashNetworkIp,
} from "./identity";
export { MemoryGuardStore } from "./memory-store";
export { getGuardMessage, GUARD_MESSAGES } from "./messages";
export {
  CHECK_AND_RESERVE_SCRIPT,
  SETTLE_SCRIPT,
  UpstashGuardStore,
  type UpstashRedisClient,
} from "./upstash-store";
export type {
  CheckAndReserveParams,
  GuardCheckResult,
  GuardDenyReason,
  GuardStore,
  GuardUsage,
  SettleParams,
  SpendGuardConfig,
} from "./types";
