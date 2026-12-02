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

export interface AnalyzeResponse {
  mock?: boolean;
  quality: QualityResult;
  description: DescriptionResult;
  totalCostUsd: number;
  totalMs: number;
}

export interface AnalyzeErrorResponse {
  error: string;
}
