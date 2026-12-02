import { AiError, isAiError } from "./errors";

export interface FallbackStep {
  model: string;
  timeoutMs: number;
}

export interface FallbackAttempt {
  model: string;
  ok: boolean;
  ms: number;
  costUsd: number;
  error?: string;
}

export interface FallbackRunMetrics {
  ms: number;
  costUsd: number;
  model?: string;
}

export interface FallbackSuccess<T extends FallbackRunMetrics> {
  ok: true;
  result: T;
  attempts: FallbackAttempt[];
}

export interface FallbackFailure {
  ok: false;
  error: AiError;
  attempts: FallbackAttempt[];
}

export type FallbackOutcome<T extends FallbackRunMetrics> =
  | FallbackSuccess<T>
  | FallbackFailure;

export async function withFallback<
  TStep extends FallbackStep,
  TResult extends FallbackRunMetrics,
>(
  steps: readonly TStep[],
  run: (step: TStep, index: number) => Promise<TResult>
): Promise<FallbackOutcome<TResult>> {
  const attempts: FallbackAttempt[] = [];
  let lastError: AiError = new AiError(
    "invalid_response",
    "No hay modelos configurados para intentar."
  );

  for (let index = 0; index < steps.length; index++) {
    const step = steps[index];
    const startedAt = performance.now();

    try {
      const result = await run(step, index);
      attempts.push({
        model: result.model ?? step.model,
        ok: true,
        ms: result.ms,
        costUsd: result.costUsd,
      });

      return {
        ok: true,
        result,
        attempts,
      };
    } catch (error) {
      const ms = Math.max(0, Math.round(performance.now() - startedAt));
      const aiError = isAiError(error)
        ? error
        : new AiError("network", "Error inesperado al consultar el modelo.");

      lastError = aiError;
      attempts.push({
        model: step.model,
        ok: false,
        ms,
        costUsd: 0,
        error: aiError.message,
      });
    }
  }

  return {
    ok: false,
    error: lastError,
    attempts,
  };
}
