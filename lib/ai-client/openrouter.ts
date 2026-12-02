import "server-only";

import { AiError } from "./errors";
import { fetchWithTimeout } from "./timeout";

const OPENROUTER_CHAT_ENDPOINT = "https://openrouter.ai/api/v1/chat/completions";

export type OpenRouterReasoningEffort =
  | "none"
  | "low"
  | "medium"
  | "high"
  | "xhigh"
  | "max";

export interface OpenRouterTextPart {
  type: "text";
  text: string;
}

export interface OpenRouterImageUrlPart {
  type: "image_url";
  image_url: {
    url: string;
  };
}

export type OpenRouterContentPart =
  | OpenRouterTextPart
  | OpenRouterImageUrlPart;

export interface OpenRouterMessage {
  role: "system" | "user" | "assistant";
  content: string | OpenRouterContentPart[];
}

export interface ChatCompletionParams {
  apiKey: string;
  model: string;
  messages: OpenRouterMessage[];
  maxTokens: number;
  timeoutMs: number;
  reasoningEffort?: OpenRouterReasoningEffort;
}

export interface ChatCompletionResult {
  text: string;
  costUsd: number;
  ms: number;
  model: string;
  finishReason: string | null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function chatCompletion({
  apiKey,
  model,
  messages,
  maxTokens,
  timeoutMs,
  reasoningEffort,
}: ChatCompletionParams): Promise<ChatCompletionResult> {
  if (!apiKey || apiKey.trim() === "") {
    throw new AiError(
      "missing_key",
      "Falta configurar la clave de OpenRouter en el servidor."
    );
  }

  const startedAt = performance.now();

  const body: Record<string, unknown> = {
    model,
    messages,
    max_tokens: maxTokens,
  };

  if (reasoningEffort) {
    body.reasoning = { effort: reasoningEffort };
  }

  const response = await fetchWithTimeout(
    OPENROUTER_CHAT_ENDPOINT,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "X-OpenRouter-Title": "phanix-kit",
      },
      body: JSON.stringify(body),
    },
    timeoutMs
  );

  if (!response.ok) {
    throw new AiError(
      "http",
      `El servicio de OpenRouter devolvió un error HTTP ${response.status}.`,
      { status: response.status }
    );
  }

  let data: unknown;
  try {
    data = await response.json();
  } catch {
    throw new AiError(
      "invalid_response",
      "La respuesta de OpenRouter no tiene formato JSON válido."
    );
  }

  if (
    !isRecord(data) ||
    !Array.isArray(data.choices) ||
    data.choices.length === 0
  ) {
    throw new AiError(
      "invalid_response",
      "La respuesta de OpenRouter no contiene opciones válidas."
    );
  }

  const firstChoice = data.choices[0];
  if (!isRecord(firstChoice) || !isRecord(firstChoice.message)) {
    throw new AiError(
      "invalid_response",
      "La respuesta de OpenRouter no contiene un mensaje válido."
    );
  }

  const rawContent = firstChoice.message.content;
  if (rawContent === null || rawContent === undefined) {
    throw new AiError("empty_response", "El modelo devolvió una respuesta vacía.");
  }

  if (typeof rawContent !== "string") {
    throw new AiError(
      "invalid_response",
      "El contenido devuelto por OpenRouter no es texto."
    );
  }

  const text = rawContent.trim();
  if (text === "") {
    throw new AiError("empty_response", "El modelo devolvió una respuesta vacía.");
  }

  const finishReason =
    typeof firstChoice.finish_reason === "string"
      ? firstChoice.finish_reason
      : null;

  const resolvedModel =
    typeof data.model === "string" && data.model.trim() !== ""
      ? data.model
      : model;

  const usage = isRecord(data.usage) ? data.usage : null;
  const rawCost = usage?.cost;
  // OpenRouter devuelve usage.cost en "créditos"; se asume 1 crédito = 1 USD (por confirmar).
  const costUsd =
    typeof rawCost === "number" && Number.isFinite(rawCost) && rawCost >= 0
      ? rawCost
      : 0;

  const ms = Math.max(0, Math.round(performance.now() - startedAt));

  return {
    text,
    costUsd,
    ms,
    model: resolvedModel,
    finishReason,
  };
}
