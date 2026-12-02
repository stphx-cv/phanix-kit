import "server-only";

import { randomUUID } from "node:crypto";
import { Redis } from "@upstash/redis";
import {
  buildDeviceKey,
  buildNetworkKey,
  buildSpendKey,
  getDayKey,
  KEY_TTL_SECONDS,
  KILL_SWITCH_KEY,
  microsToUsd,
  usdToMicros,
} from "./config";
import type {
  CheckAndReserveParams,
  GuardCheckResult,
  GuardDenyReason,
  GuardStore,
  SettleParams,
  SpendGuardConfig,
} from "./types";

export interface UpstashRedisClient {
  eval<TData = unknown>(
    script: string,
    keys: string[],
    args: unknown[]
  ): Promise<TData>;
  get<TData = unknown>(key: string): Promise<TData | null>;
}

export const CHECK_AND_RESERVE_SCRIPT = `
local killSwitch = redis.call("GET", KEYS[1])
local deviceRaw = redis.call("GET", KEYS[2])
local networkRaw = redis.call("GET", KEYS[3])
local spendRaw = redis.call("GET", KEYS[4])

local deviceUsed = tonumber(deviceRaw) or 0
local networkUsed = tonumber(networkRaw) or 0
local spentMicros = tonumber(spendRaw) or 0

if killSwitch == "1" then
  return { "kill_switch", deviceUsed, networkUsed, spentMicros }
end

local deviceLimit = tonumber(ARGV[1])
local networkLimit = tonumber(ARGV[2])
local budgetMicros = tonumber(ARGV[3])
local reserveMicros = tonumber(ARGV[4])
local ttl = tonumber(ARGV[5])

if deviceUsed >= deviceLimit then
  return { "device_limit", deviceUsed, networkUsed, spentMicros }
end

if networkUsed >= networkLimit then
  return { "network_limit", deviceUsed, networkUsed, spentMicros }
end

if (spentMicros + reserveMicros) > budgetMicros then
  return { "budget", deviceUsed, networkUsed, spentMicros }
end

local nextDevice = redis.call("INCR", KEYS[2])
if not deviceRaw then
  redis.call("EXPIRE", KEYS[2], ttl)
end

local nextNetwork = redis.call("INCR", KEYS[3])
if not networkRaw then
  redis.call("EXPIRE", KEYS[3], ttl)
end

local nextSpent = redis.call("INCRBY", KEYS[4], reserveMicros)
if not spendRaw then
  redis.call("EXPIRE", KEYS[4], ttl)
end

return { "ok", nextDevice, nextNetwork, nextSpent }
`.trim();

export const SETTLE_SCRIPT = `
local current = tonumber(redis.call("GET", KEYS[1])) or 0
local nextSpent = current + tonumber(ARGV[1])
if nextSpent < 0 then
  nextSpent = 0
end
redis.call("SET", KEYS[1], nextSpent, "EX", tonumber(ARGV[2]))
return nextSpent
`.trim();

function parseEvalTuple(raw: unknown): {
  status: string;
  deviceUsed: number;
  networkUsed: number;
  spentMicros: number;
} {
  if (!Array.isArray(raw) || raw.length < 4) {
    throw new Error("Respuesta inesperada del script de spend-guard.");
  }
  const status = String(raw[0]);
  const deviceUsed = Number(raw[1]);
  const networkUsed = Number(raw[2]);
  const spentMicros = Number(raw[3]);

  if (
    !Number.isFinite(deviceUsed) ||
    !Number.isFinite(networkUsed) ||
    !Number.isFinite(spentMicros)
  ) {
    throw new Error("Valores numéricos inválidos en la respuesta de spend-guard.");
  }

  return { status, deviceUsed, networkUsed, spentMicros };
}

export class UpstashGuardStore implements GuardStore {
  private readonly config: SpendGuardConfig;
  private readonly redis: UpstashRedisClient;

  constructor(config: SpendGuardConfig, redisClient?: UpstashRedisClient) {
    this.config = config;
    this.redis =
      redisClient ??
      new Redis({
        url: config.redisUrl,
        token: config.redisToken,
      });
  }

  async isKillSwitchOn(): Promise<boolean> {
    const value = await this.redis.get<string | number>(KILL_SWITCH_KEY);
    return value === "1" || value === 1;
  }

  async checkAndReserve(
    params: CheckAndReserveParams
  ): Promise<GuardCheckResult> {
    const day = getDayKey(params.now, this.config.timezone);
    const keys = [
      KILL_SWITCH_KEY,
      buildDeviceKey(params.deviceId, day),
      buildNetworkKey(params.networkHash, day),
      buildSpendKey(day),
    ];
    const args = [
      this.config.deviceDailyLimit,
      this.config.networkDailyLimit,
      usdToMicros(this.config.dailyBudgetUsd),
      usdToMicros(this.config.reserveUsd),
      KEY_TTL_SECONDS,
    ];

    const raw = await this.redis.eval<unknown[]>(
      CHECK_AND_RESERVE_SCRIPT,
      keys,
      args
    );
    const { status, deviceUsed, networkUsed, spentMicros } =
      parseEvalTuple(raw);

    if (status === "ok") {
      return {
        allowed: true,
        deviceUsed,
        deviceLimit: this.config.deviceDailyLimit,
        networkUsed,
        networkLimit: this.config.networkDailyLimit,
        spentUsd: microsToUsd(spentMicros),
        budgetUsd: this.config.dailyBudgetUsd,
        reservationId: randomUUID(),
      };
    }

    const reason: GuardDenyReason =
      status === "kill_switch" ||
      status === "device_limit" ||
      status === "network_limit" ||
      status === "budget"
        ? status
        : "guard_unavailable";

    return {
      allowed: false,
      reason,
      deviceUsed,
      deviceLimit: this.config.deviceDailyLimit,
      networkUsed,
      networkLimit: this.config.networkDailyLimit,
      spentUsd: microsToUsd(spentMicros),
      budgetUsd: this.config.dailyBudgetUsd,
    };
  }

  async settle(params: SettleParams): Promise<number> {
    const reservedMicros = usdToMicros(params.reservedUsd);
    const actualMicros = usdToMicros(params.actualUsd);
    const rawDelta = actualMicros - reservedMicros;
    const deltaMicros = params.keepReservation
      ? Math.max(0, rawDelta)
      : rawDelta;

    const day = getDayKey(params.now, this.config.timezone);
    const spendKey = buildSpendKey(day);

    if (deltaMicros === 0) {
      const current = await this.redis.get<string | number>(spendKey);
      return microsToUsd(Number(current) || 0);
    }

    const nextSpent = await this.redis.eval<number | string>(
      SETTLE_SCRIPT,
      [spendKey],
      [deltaMicros, KEY_TTL_SECONDS]
    );
    return microsToUsd(Number(nextSpent) || 0);
  }
}
