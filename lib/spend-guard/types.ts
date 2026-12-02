import "server-only";

export type GuardDenyReason =
  | "kill_switch"
  | "device_limit"
  | "network_limit"
  | "budget"
  | "guard_unavailable";

export interface GuardUsage {
  deviceUsed: number;
  deviceLimit: number;
  networkUsed: number;
  networkLimit: number;
  spentUsd: number;
  budgetUsd: number;
}

export interface GuardCheckResult extends GuardUsage {
  allowed: boolean;
  reason?: GuardDenyReason;
  reservationId?: string;
}

export interface CheckAndReserveParams {
  deviceId: string;
  networkHash: string;
  now?: Date;
}

export interface SettleParams {
  reservedUsd: number;
  actualUsd: number;
  keepReservation: boolean;
  now?: Date;
}

export interface SpendGuardConfig {
  dailyBudgetUsd: number;
  reserveUsd: number;
  deviceDailyLimit: number;
  networkDailyLimit: number;
  ipSalt: string;
  timezone: string;
  redisUrl: string;
  redisToken: string;
}

export interface GuardStore {
  checkAndReserve(params: CheckAndReserveParams): Promise<GuardCheckResult>;
  settle(params: SettleParams): Promise<number>;
  isKillSwitchOn(): Promise<boolean>;
}
