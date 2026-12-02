import "server-only";

import { AiError } from "./errors";
import { fetchWithTimeout } from "./timeout";

const GEMINI_DECISIONS_ENDPOINT =
  "https://generativelanguage.googleapis.com/v1beta/decisions";

// Precio de entrada para gemini-decision-1: 0.10 USD por millón de tokens (la salida no se cobra).
// Fuente: https://aistudio.google.com/docs/models/gemini-decision-1 (consultado 2026-12-01)
export const GEMINI_DECISION_INPUT_USD_PER_MILLION = 0.1;

export type GeminiDecisionImageResolution =
  | "low"
  | "medium"
  | "high"
  | "ultra_high";

export interface GeminiDecisionTextBlock {
  type: "text";
  text: string;
}

export interface GeminiDecisionImageBlock {
  type: "image";
  data: string;
  mime_type: string;
  resolution?: GeminiDecisionImageResolution;
}

export type GeminiDecisionInputBlock =
  | GeminiDecisionTextBlock
  | GeminiDecisionImageBlock;

export interface GeminiDecisionQuestion {
  type: "noul";
  instructions: string;
  criteria: {
    true_description: string;
    false_description: string;
  };
}

export interface GeminiDecisionAnswer {
  type: "noul";
  noul: number;
  confidence: number;
}

export interface AskDecisionsParams {
  apiKey: string;
  input: GeminiDecisionInputBlock[];
  questions: Record<string, GeminiDecisionQuestion>;
  timeoutMs: number;
  model?: string;
}

export interface AskDecisionsResult {
  answers: Record<string, GeminiDecisionAnswer>;
  inputTokens: number;
  costUsd: number;
  ms: number;
  model: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function askDecisions({
  apiKey,
  input,
  questions,
  timeoutMs,
  model = "gemini-decision-1",
}: AskDecisionsParams): Promise<AskDecisionsResult> {
  if (!apiKey || apiKey.trim() === "") {
    throw new AiError(
      "missing_key",
      "Falta configurar la clave de Gemini en el servidor."
    );
  }

  const startedAt = performance.now();

  const response = await fetchWithTimeout(
    GEMINI_DECISIONS_ENDPOINT,
    {
      method: "POST",
      headers: {
        "x-goog-api-key": apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        input,
        questions,
      }),
    },
    timeoutMs
  );

  if (!response.ok) {
    throw new AiError(
      "http",
      `El servicio de Gemini devolvió un error HTTP ${response.status}.`,
      { status: response.status }
    );
  }

  let data: unknown;
  try {
    data = await response.json();
  } catch {
    throw new AiError(
      "invalid_response",
      "La respuesta de Gemini no tiene formato JSON válido."
    );
  }

  if (!isRecord(data) || !isRecord(data.answers)) {
    throw new AiError(
      "invalid_response",
      "La respuesta de Gemini no contiene el campo answers."
    );
  }

  const parsedAnswers: Record<string, GeminiDecisionAnswer> = {};
  for (const key of Object.keys(questions)) {
    const rawAnswer = data.answers[key];
    if (
      !isRecord(rawAnswer) ||
      rawAnswer.type !== "noul" ||
      typeof rawAnswer.noul !== "number" ||
      !Number.isFinite(rawAnswer.noul) ||
      typeof rawAnswer.confidence !== "number" ||
      !Number.isFinite(rawAnswer.confidence)
    ) {
      throw new AiError(
        "invalid_response",
        "La respuesta de Gemini no contiene una decisión válida."
      );
    }

    parsedAnswers[key] = {
      type: "noul",
      noul: rawAnswer.noul,
      confidence: rawAnswer.confidence,
    };
  }

  const usage = isRecord(data.usage) ? data.usage : null;
  const rawInputTokens = usage?.total_input_tokens;
  const inputTokens =
    typeof rawInputTokens === "number" &&
    Number.isFinite(rawInputTokens) &&
    rawInputTokens >= 0
      ? rawInputTokens
      : 0;

  const costUsd = (inputTokens * GEMINI_DECISION_INPUT_USD_PER_MILLION) / 1_000_000;
  const ms = Math.max(0, Math.round(performance.now() - startedAt));

  return {
    answers: parsedAnswers,
    inputTokens,
    costUsd,
    ms,
    model,
  };
}
