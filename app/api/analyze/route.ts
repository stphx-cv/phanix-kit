import { NextResponse } from "next/server";
import {
  AiError,
  askDecisions,
  chatCompletion,
  isAcceptedImageType,
  isAiError,
  toBase64,
  toDataUrl,
  withFallback,
  type AiErrorKind,
  type OpenRouterReasoningEffort,
} from "@/lib/ai-client";
import { getAiConfig } from "@/lib/config";
import type {
  AnalyzeErrorResponse,
  AnalyzeResponse,
  DescriptionResult,
  GuardUsage,
  QualityResult,
} from "@/lib/contracts";
import {
  createUpstashStoreIfConfigured,
  DEVICE_COOKIE_NAME,
  getDeviceCookieOptions,
  getGuardHttpStatus,
  getGuardMessage,
  getNetworkHash,
  getOrCreateDeviceId,
  getSpendGuardConfig,
  safeCheckAndReserve,
  type GuardDenyReason,
} from "@/lib/spend-guard";

export const maxDuration = 60;

const MAX_PHOTO_BYTES = 1_572_864; // 1.5 MB
const QUALITY_MODEL = "gemini-decision-1";
const DESCRIPTION_PROMPT =
  "Describe esta foto en una sola frase, en español, sin suponer nada que no se vea.";
const DESCRIPTION_MAX_TOKENS = 1000;

function badRequest(message: string): NextResponse<AnalyzeErrorResponse> {
  return NextResponse.json({ error: message }, { status: 400 });
}

function toUserError(kind?: AiErrorKind): string {
  switch (kind) {
    case "missing_key":
      return "Falta configurar la clave en el servidor.";
    case "timeout":
      return "El servicio tardó demasiado.";
    case "http":
      return "El servicio no está disponible en este momento.";
    case "network":
      return "No se pudo conectar con el servicio.";
    case "empty_response":
      return "El servicio devolvió una respuesta vacía.";
    case "invalid_response":
      return "No se pudo leer la respuesta del servicio.";
    default:
      return "No se pudo completar el análisis.";
  }
}

function logModelCall(entry: {
  parte: "quality" | "description";
  modelo: string;
  ok: boolean;
  ms: number;
  costUsd: number;
  errorKind: AiErrorKind | null;
}) {
  console.info(JSON.stringify(entry));
}

function logGuardDecision(entry: {
  guard: "allowed" | GuardDenyReason;
  spentUsd: number;
  budgetUsd: number;
}) {
  console.info(JSON.stringify(entry));
}

function attachDeviceCookie<T>(
  response: NextResponse<T>,
  deviceId: string,
  isNew: boolean
): NextResponse<T> {
  if (isNew) {
    response.cookies.set(
      DEVICE_COOKIE_NAME,
      deviceId,
      getDeviceCookieOptions()
    );
  }
  return response;
}

export async function POST(
  request: Request
): Promise<NextResponse<AnalyzeResponse | AnalyzeErrorResponse>> {
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return badRequest("No se pudo leer el formulario enviado.");
  }

  const photo = formData.get("photo");
  if (!(photo instanceof File) || photo.size === 0) {
    return badRequest('Falta el archivo en el campo "photo".');
  }

  if (!isAcceptedImageType(photo.type)) {
    return badRequest("Solo se aceptan imágenes JPEG, PNG o WebP.");
  }

  if (photo.size > MAX_PHOTO_BYTES) {
    return badRequest("La imagen supera el tamaño máximo permitido de 1,5 MB.");
  }

  let base64: string;
  let dataUrl: string;
  try {
    [base64, dataUrl] = await Promise.all([toBase64(photo), toDataUrl(photo)]);
  } catch {
    return badRequest("No se pudo procesar la imagen enviada.");
  }

  const guardConfig = getSpendGuardConfig();
  const guardStore = createUpstashStoreIfConfigured(guardConfig);
  const { deviceId, isNew: isNewDevice } = getOrCreateDeviceId(request);
  const networkHash = getNetworkHash(request, guardConfig.ipSalt);

  const guardCheck = await safeCheckAndReserve(guardStore, guardConfig, {
    deviceId,
    networkHash,
  });

  const guardUsage: GuardUsage = {
    deviceUsed: guardCheck.deviceUsed,
    deviceLimit: guardCheck.deviceLimit,
    networkUsed: guardCheck.networkUsed,
    networkLimit: guardCheck.networkLimit,
    spentUsd: guardCheck.spentUsd,
    budgetUsd: guardCheck.budgetUsd,
  };

  if (!guardCheck.allowed) {
    const reason: GuardDenyReason = guardCheck.reason ?? "guard_unavailable";
    logGuardDecision({
      guard: reason,
      spentUsd: guardUsage.spentUsd,
      budgetUsd: guardUsage.budgetUsd,
    });
    const deniedResponse = NextResponse.json<AnalyzeErrorResponse>(
      {
        error: getGuardMessage(reason),
        reason,
        guard: guardUsage,
      },
      { status: getGuardHttpStatus(reason) }
    );
    return attachDeviceCookie(deniedResponse, deviceId, isNewDevice);
  }

  const geminiApiKey = process.env.GEMINI_API_KEY ?? "";
  const openRouterApiKey = process.env.OPENROUTER_API_KEY ?? "";
  const config = getAiConfig();
  const requestStart = performance.now();
  let hadTimeout = false;

  const qualityTask = async (): Promise<QualityResult> => {
    const startedAt = performance.now();
    try {
      const result = await askDecisions({
        apiKey: geminiApiKey,
        model: QUALITY_MODEL,
        timeoutMs: config.qualityTimeoutMs,
        input: [
          {
            type: "image",
            data: base64,
            mime_type: photo.type,
            resolution: "medium",
          },
        ],
        questions: {
          photo_quality: {
            type: "noul",
            instructions:
              "¿La foto está bien iluminada y enfocada, de modo que se distinguen los detalles?",
            criteria: {
              true_description: "La foto está bien iluminada y enfocada",
              false_description:
                "La foto está oscura, borrosa, quemada o desenfocada",
            },
          },
        },
      });

      const answer = result.answers.photo_quality;
      logModelCall({
        parte: "quality",
        modelo: result.model,
        ok: true,
        ms: result.ms,
        costUsd: result.costUsd,
        errorKind: null,
      });

      return {
        ok: true,
        probability: answer.noul,
        model: result.model,
        ms: result.ms,
        costUsd: result.costUsd,
      };
    } catch (error) {
      const ms = Math.max(0, Math.round(performance.now() - startedAt));
      const kind: AiErrorKind = isAiError(error) ? error.kind : "network";
      if (kind === "timeout") {
        hadTimeout = true;
      }
      logModelCall({
        parte: "quality",
        modelo: QUALITY_MODEL,
        ok: false,
        ms,
        costUsd: 0,
        errorKind: kind,
      });

      return {
        ok: false,
        error: toUserError(kind),
        model: QUALITY_MODEL,
        ms,
        costUsd: 0,
      };
    }
  };

  const descriptionTask = async (): Promise<DescriptionResult> => {
    const steps: Array<{
      model: string;
      timeoutMs: number;
      reasoningEffort?: OpenRouterReasoningEffort;
    }> = [
      {
        model: config.descriptionPrimaryModel,
        timeoutMs: config.descriptionPrimaryTimeoutMs,
        reasoningEffort: config.descriptionReasoningEffort,
      },
      {
        model: config.descriptionFallbackModel,
        timeoutMs: config.descriptionFallbackTimeoutMs,
      },
    ];

    const outcome = await withFallback(steps, async (step, index) => {
      const startedAt = performance.now();
      try {
        const result = await chatCompletion({
          apiKey: openRouterApiKey,
          model: step.model,
          timeoutMs: step.timeoutMs,
          maxTokens: DESCRIPTION_MAX_TOKENS,
          reasoningEffort: index === 0 ? step.reasoningEffort : undefined,
          messages: [
            {
              role: "user",
              content: [
                { type: "text", text: DESCRIPTION_PROMPT },
                { type: "image_url", image_url: { url: dataUrl } },
              ],
            },
          ],
        });

        logModelCall({
          parte: "description",
          modelo: result.model,
          ok: true,
          ms: result.ms,
          costUsd: result.costUsd,
          errorKind: null,
        });

        return result;
      } catch (error) {
        const ms = Math.max(0, Math.round(performance.now() - startedAt));
        const kind: AiErrorKind = isAiError(error) ? error.kind : "network";
        if (kind === "timeout") {
          hadTimeout = true;
        }
        logModelCall({
          parte: "description",
          modelo: step.model,
          ok: false,
          ms,
          costUsd: 0,
          errorKind: kind,
        });

        throw new AiError(kind, toUserError(kind));
      }
    });

    const totalDescriptionMs = outcome.attempts.reduce(
      (sum, attempt) => sum + attempt.ms,
      0
    );
    const totalDescriptionCost = outcome.attempts.reduce(
      (sum, attempt) => sum + attempt.costUsd,
      0
    );

    if (outcome.ok) {
      return {
        ok: true,
        text: outcome.result.text,
        model: outcome.result.model,
        ms: totalDescriptionMs,
        costUsd: totalDescriptionCost,
        attempts: outcome.attempts,
      };
    }

    const lastModel =
      outcome.attempts[outcome.attempts.length - 1]?.model ??
      config.descriptionPrimaryModel;

    return {
      ok: false,
      error: toUserError(outcome.error.kind),
      model: lastModel,
      ms: totalDescriptionMs,
      costUsd: totalDescriptionCost,
      attempts: outcome.attempts,
    };
  };

  const [qualitySettled, descriptionSettled] = await Promise.allSettled([
    qualityTask(),
    descriptionTask(),
  ]);

  const quality: QualityResult =
    qualitySettled.status === "fulfilled"
      ? qualitySettled.value
      : {
          ok: false,
          error: toUserError(),
          model: QUALITY_MODEL,
          ms: 0,
          costUsd: 0,
        };

  const description: DescriptionResult =
    descriptionSettled.status === "fulfilled"
      ? descriptionSettled.value
      : {
          ok: false,
          error: toUserError(),
          model: config.descriptionPrimaryModel,
          ms: 0,
          costUsd: 0,
          attempts: [],
        };

  const totalCostUsd = quality.costUsd + description.costUsd;
  const totalMs = Math.max(0, Math.round(performance.now() - requestStart));

  let finalSpentUsd = guardUsage.spentUsd;
  if (guardStore) {
    try {
      finalSpentUsd = await guardStore.settle({
        reservedUsd: guardConfig.reserveUsd,
        actualUsd: totalCostUsd,
        keepReservation: hadTimeout,
      });
    } catch {
      console.info(JSON.stringify({ guard: "settle_error" }));
    }
  }

  const finalGuard: GuardUsage = {
    ...guardUsage,
    spentUsd: finalSpentUsd,
  };

  logGuardDecision({
    guard: "allowed",
    spentUsd: finalGuard.spentUsd,
    budgetUsd: finalGuard.budgetUsd,
  });

  const response: AnalyzeResponse = {
    quality,
    description,
    totalCostUsd,
    totalMs,
    guard: finalGuard,
  };

  return attachDeviceCookie(NextResponse.json(response), deviceId, isNewDevice);
}
