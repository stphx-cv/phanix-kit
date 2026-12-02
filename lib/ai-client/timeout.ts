import "server-only";

import { AiError } from "./errors";

export async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number
): Promise<Response> {
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    throw new AiError("timeout", "El servicio tardó demasiado en responder.");
  }

  const signal = AbortSignal.timeout(Math.floor(timeoutMs));

  try {
    return await fetch(url, {
      ...init,
      signal,
    });
  } catch (error) {
    const errorName =
      typeof error === "object" && error !== null && "name" in error
        ? String((error as { name?: unknown }).name)
        : "";

    if (
      signal.aborted ||
      errorName === "TimeoutError" ||
      errorName === "AbortError"
    ) {
      throw new AiError("timeout", "El servicio tardó demasiado en responder.");
    }

    throw new AiError("network", "No se pudo conectar con el servicio de IA.");
  }
}
