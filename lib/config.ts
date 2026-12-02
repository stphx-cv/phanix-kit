import "server-only";

import type { OpenRouterReasoningEffort } from "@/lib/ai-client";

const VALID_REASONING_EFFORTS: readonly OpenRouterReasoningEffort[] = [
  "none",
  "low",
  "medium",
  "high",
  "xhigh",
  "max",
];

function parsePositiveInt(
  rawValue: string | undefined,
  fallback: number
): number {
  if (!rawValue) {
    return fallback;
  }
  const parsed = Number.parseInt(rawValue.trim(), 10);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return fallback;
  }
  return parsed;
}

function parseNonEmptyString(
  rawValue: string | undefined,
  fallback: string
): string {
  const trimmed = rawValue?.trim();
  return trimmed ? trimmed : fallback;
}

function parseReasoningEffort(
  rawValue: string | undefined
): OpenRouterReasoningEffort | undefined {
  const trimmed = rawValue?.trim();
  if (!trimmed) {
    return undefined;
  }
  if ((VALID_REASONING_EFFORTS as readonly string[]).includes(trimmed)) {
    return trimmed as OpenRouterReasoningEffort;
  }
  return undefined;
}

export interface AiConfig {
  qualityTimeoutMs: number;
  descriptionPrimaryModel: string;
  descriptionPrimaryTimeoutMs: number;
  descriptionFallbackModel: string;
  descriptionFallbackTimeoutMs: number;
  descriptionReasoningEffort?: OpenRouterReasoningEffort;
}

export function getAiConfig(): AiConfig {
  return {
    qualityTimeoutMs: parsePositiveInt(process.env.QUALITY_TIMEOUT_MS, 10000),
    descriptionPrimaryModel: parseNonEmptyString(
      process.env.DESCRIPTION_PRIMARY_MODEL,
      "anthropic/claude-haiku-5.5"
    ),
    descriptionPrimaryTimeoutMs: parsePositiveInt(
      process.env.DESCRIPTION_PRIMARY_TIMEOUT_MS,
      25000
    ),
    descriptionFallbackModel: parseNonEmptyString(
      process.env.DESCRIPTION_FALLBACK_MODEL,
      "nvidia/nemotron-3.5-super-vl"
    ),
    descriptionFallbackTimeoutMs: parsePositiveInt(
      process.env.DESCRIPTION_FALLBACK_TIMEOUT_MS,
      15000
    ),
    descriptionReasoningEffort: parseReasoningEffort(
      process.env.DESCRIPTION_REASONING_EFFORT
    ),
  };
}
