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
}

export interface AnalysisFailure {
  ok: false;
  error: string;
  model: string;
  ms: number;
  costUsd: number;
}

export type QualityResult = QualitySuccess | AnalysisFailure;
export type DescriptionResult = DescriptionSuccess | AnalysisFailure;

export interface AnalyzeResponse {
  mock?: boolean;
  quality: QualityResult;
  description: DescriptionResult;
}

export interface AnalyzeErrorResponse {
  error: string;
}
