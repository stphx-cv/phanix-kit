export interface AnalysisAttempt {
  model: string;
  ok: boolean;
  ms: number;
  costUsd: number;
  error?: string;
}

export interface QualitySuccess {
  ok: true;
  probability: number;
  model: string;
  ms: number;
  costUsd: number;
}

export interface DescriptionSuccess {
  ok: true;
  text: string;
  model: string;
  ms: number;
  costUsd: number;
  attempts: AnalysisAttempt[];
}

export interface AnalysisFailure {
  ok: false;
  error: string;
  model: string;
  ms: number;
  costUsd: number;
}

export interface DescriptionFailure extends AnalysisFailure {
  attempts: AnalysisAttempt[];
}

export type QualityResult = QualitySuccess | AnalysisFailure;
export type DescriptionResult = DescriptionSuccess | DescriptionFailure;

export type GuardReason =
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

export interface AnalyzeResponse {
  mock?: boolean;
  quality: QualityResult;
  description: DescriptionResult;
  totalCostUsd: number;
  totalMs: number;
  guard?: GuardUsage;
}

export interface AnalyzeErrorResponse {
  error: string;
  reason?: GuardReason;
  guard?: GuardUsage;
}
