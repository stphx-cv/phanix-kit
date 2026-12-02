import "server-only";

export { AiError, isAiError, type AiErrorKind } from "./errors";
export { fetchWithTimeout } from "./timeout";
export {
  askDecisions,
  GEMINI_DECISION_INPUT_USD_PER_MILLION,
  type AskDecisionsParams,
  type AskDecisionsResult,
  type GeminiDecisionAnswer,
  type GeminiDecisionImageBlock,
  type GeminiDecisionImageResolution,
  type GeminiDecisionInputBlock,
  type GeminiDecisionQuestion,
  type GeminiDecisionTextBlock,
} from "./gemini-decisions";
export {
  chatCompletion,
  type ChatCompletionParams,
  type ChatCompletionResult,
  type OpenRouterContentPart,
  type OpenRouterImageUrlPart,
  type OpenRouterMessage,
  type OpenRouterReasoningEffort,
  type OpenRouterTextPart,
} from "./openrouter";
export {
  withFallback,
  type FallbackAttempt,
  type FallbackFailure,
  type FallbackOutcome,
  type FallbackRunMetrics,
  type FallbackStep,
  type FallbackSuccess,
} from "./fallback";
export {
  ACCEPTED_IMAGE_TYPES,
  isAcceptedImageType,
  toBase64,
  toDataUrl,
  type AcceptedImageType,
} from "./images";
