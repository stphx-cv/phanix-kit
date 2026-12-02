export type AiErrorKind =
  | "timeout"
  | "http"
  | "network"
  | "invalid_response"
  | "empty_response"
  | "missing_key";

export class AiError extends Error {
  readonly kind: AiErrorKind;
  readonly status?: number;

  constructor(
    kind: AiErrorKind,
    message: string,
    options?: { status?: number }
  ) {
    super(message);
    this.name = "AiError";
    this.kind = kind;
    if (options?.status !== undefined) {
      this.status = options.status;
    }
  }
}

export function isAiError(value: unknown): value is AiError {
  return value instanceof AiError;
}
