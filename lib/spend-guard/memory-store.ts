import "server-only";

import { randomUUID } from "node:crypto";
import {
  buildDeviceKey,
  buildNetworkKey,
  buildSpendKey,
  getDayKey,
  microsToUsd,
  usdToMicros,
} from "./config";
import type {
  CheckAndReserveParams,
  GuardCheckResult,
  GuardStore,
  SettleParams,
  SpendGuardConfig,
} from "./types";

export class MemoryGuardStore implements GuardStore {
  private readonly config: SpendGuardConfig;
  private killSwitch = false;
  private readonly deviceCounts = new Map<string, number>();
  private readonly networkCounts = new Map<string, number>();
  private readonly spendMicros = new Map<string, number>();

  constructor(config: SpendGuardConfig) {
    this.config = config;
  }

  setKillSwitch(enabled: boolean): void {
    this.killSwitch = enabled;
  }

  getSpentUsd(now: Date = new Date()): number {
    const day = getDayKey(now, this.config.timezone);
    return microsToUsd(this.spendMicros.get(buildSpendKey(day)) ?? 0);
  }

  async isKillSwitchOn(): Promise<boolean> {
    return this.killSwitch;
  }

  async checkAndReserve(
    params: CheckAndReserveParams
  ): Promise<GuardCheckResult> {
    const day = getDayKey(params.now, this.config.timezone);
    const deviceKey = buildDeviceKey(params.deviceId, day);
    const networkKey = buildNetworkKey(params.networkHash, day);
    const spendKey = buildSpendKey(day);

    const deviceUsed = this.deviceCounts.get(deviceKey) ?? 0;
    const networkUsed = this.networkCounts.get(networkKey) ?? 0;
    const spentMicros = this.spendMicros.get(spendKey) ?? 0;

    const budgetMicros = usdToMicros(this.config.dailyBudgetUsd);
    const reserveMicros = usdToMicros(this.config.reserveUsd);

    if (this.killSwitch) {
      return {
        allowed: false,
        reason: "kill_switch",
        deviceUsed,
        deviceLimit: this.config.deviceDailyLimit,
        networkUsed,
        networkLimit: this.config.networkDailyLimit,
        spentUsd: microsToUsd(spentMicros),
        budgetUsd: this.config.dailyBudgetUsd,
      };
    }

    if (deviceUsed >= this.config.deviceDailyLimit) {
      return {
        allowed: false,
        reason: "device_limit",
        deviceUsed,
        deviceLimit: this.config.deviceDailyLimit,
        networkUsed,
        networkLimit: this.config.networkDailyLimit,
        spentUsd: microsToUsd(spentMicros),
        budgetUsd: this.config.dailyBudgetUsd,
      };
    }

    if (networkUsed >= this.config.networkDailyLimit) {
      return {
        allowed: false,
        reason: "network_limit",
        deviceUsed,
        deviceLimit: this.config.deviceDailyLimit,
        networkUsed,
        networkLimit: this.config.networkDailyLimit,
        spentUsd: microsToUsd(spentMicros),
        budgetUsd: this.config.dailyBudgetUsd,
      };
    }

    if (spentMicros + reserveMicros > budgetMicros) {
      return {
        allowed: false,
        reason: "budget",
        deviceUsed,
        deviceLimit: this.config.deviceDailyLimit,
        networkUsed,
        networkLimit: this.config.networkDailyLimit,
        spentUsd: microsToUsd(spentMicros),
        budgetUsd: this.config.dailyBudgetUsd,
      };
    }

    const nextDevice = deviceUsed + 1;
    const nextNetwork = networkUsed + 1;
    const nextSpent = spentMicros + reserveMicros;

    this.deviceCounts.set(deviceKey, nextDevice);
    this.networkCounts.set(networkKey, nextNetwork);
    this.spendMicros.set(spendKey, nextSpent);

    return {
      allowed: true,
      deviceUsed: nextDevice,
      deviceLimit: this.config.deviceDailyLimit,
      networkUsed: nextNetwork,
      networkLimit: this.config.networkDailyLimit,
      spentUsd: microsToUsd(nextSpent),
      budgetUsd: this.config.dailyBudgetUsd,
      reservationId: randomUUID(),
    };
  }

  async settle(params: SettleParams): Promise<number> {
    const day = getDayKey(params.now, this.config.timezone);
    const spendKey = buildSpendKey(day);
    const current = this.spendMicros.get(spendKey) ?? 0;

    const reservedMicros = usdToMicros(params.reservedUsd);
    const actualMicros = usdToMicros(params.actualUsd);
    const rawDelta = actualMicros - reservedMicros;
    const deltaMicros = params.keepReservation
      ? Math.max(0, rawDelta)
      : rawDelta;

    const nextSpent = Math.max(0, current + deltaMicros);
    this.spendMicros.set(spendKey, nextSpent);
    return microsToUsd(nextSpent);
  }
}
