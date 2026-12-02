import "server-only";

import { hasUpstashCredentials } from "./config";
import { UpstashGuardStore, type UpstashRedisClient } from "./upstash-store";
import type {
  CheckAndReserveParams,
  GuardCheckResult,
  GuardDenyReason,
  GuardStore,
  SpendGuardConfig,
} from "./types";

export function guardUnavailableResult(
  config: SpendGuardConfig
): GuardCheckResult {
  return {
    allowed: false,
    reason: "guard_unavailable",
    deviceUsed: 0,
    deviceLimit: config.deviceDailyLimit,
    networkUsed: 0,
    networkLimit: config.networkDailyLimit,
    spentUsd: 0,
    budgetUsd: config.dailyBudgetUsd,
  };
}

export function getGuardHttpStatus(reason: GuardDenyReason): 429 | 503 {
  if (reason === "device_limit" || reason === "network_limit") {
    return 429;
  }
  return 503;
}

export function createUpstashStoreIfConfigured(
  config: SpendGuardConfig,
  redisClient?: UpstashRedisClient
): GuardStore | null {
  if (!redisClient && !hasUpstashCredentials(config)) {
    return null;
  }
  return new UpstashGuardStore(config, redisClient);
}

export async function safeCheckAndReserve(
  store: GuardStore | null,
  config: SpendGuardConfig,
  params: CheckAndReserveParams
): Promise<GuardCheckResult> {
  if (!store) {
    return guardUnavailableResult(config);
  }
  try {
    return await store.checkAndReserve(params);
  } catch {
    return guardUnavailableResult(config);
  }
}
