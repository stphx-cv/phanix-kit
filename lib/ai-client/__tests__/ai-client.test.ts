import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  AiError,
  GEMINI_DECISION_INPUT_USD_PER_MILLION,
  askDecisions,
  chatCompletion,
  fetchWithTimeout,
  isAcceptedImageType,
  toBase64,
  toDataUrl,
  withFallback,
} from "../index";

const TEST_KEY = "test-key-123";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("askDecisions", () => {
  it("arma el cuerpo y las cabeceras, lee answers y calcula el costo", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({
        answers: {
          photo_quality: {
            type: "noul",
            noul: 0.87,
            confidence: 0.92,
          },
        },
        usage: {
          total_input_tokens: 2500,
          total_output_tokens: 0,
          total_tokens: 2500,
        },
      })
    );
    vi.stubGlobal("fetch", fetchMock);

    const input = [
      {
        type: "image" as const,
        data: "YWJj",
        mime_type: "image/jpeg",
        resolution: "medium" as const,
      },
    ];
    const questions = {
      photo_quality: {
        type: "noul" as const,
        instructions: "¿La foto está bien iluminada?",
        criteria: {
          true_description: "Bien iluminada",
          false_description: "Oscura o borrosa",
        },
      },
    };

    const result = await askDecisions({
      apiKey: TEST_KEY,
      input,
      questions,
      timeoutMs: 5000,
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(
      "https://generativelanguage.googleapis.com/v1beta/decisions"
    );
    expect(init.method).toBe("POST");
    expect(init.headers).toEqual({
      "x-goog-api-key": TEST_KEY,
      "Content-Type": "application/json",
    });
    expect(JSON.parse(String(init.body))).toEqual({
      model: "gemini-decision-1",
      input,
      questions,
    });

    expect(result.answers.photo_quality).toEqual({
      type: "noul",
      noul: 0.87,
      confidence: 0.92,
    });
    expect(result.inputTokens).toBe(2500);
    expect(result.costUsd).toBeCloseTo(
      (2500 * GEMINI_DECISION_INPUT_USD_PER_MILLION) / 1_000_000,
      12
    );
    expect(result.model).toBe("gemini-decision-1");
    expect(result.ms).toBeGreaterThanOrEqual(0);
  });

  it("sin clave lanza missing_key y no llama a fetch", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      askDecisions({
        apiKey: "",
        input: [{ type: "text", text: "hola" }],
        questions: {
          q1: {
            type: "noul",
            instructions: "¿Sí?",
            criteria: { true_description: "sí", false_description: "no" },
          },
        },
        timeoutMs: 5000,
      })
    ).rejects.toMatchObject({
      name: "AiError",
      kind: "missing_key",
    });

    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("chatCompletion", () => {
  it("lee text, model y usage.cost y envía reasoning solo si se pide", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({
        model: "anthropic/claude-haiku-5.5",
        choices: [
          {
            finish_reason: "stop",
            message: { content: "Una taza blanca sobre una mesa de madera." },
          },
        ],
        usage: { cost: 0.00125 },
      })
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await chatCompletion({
      apiKey: TEST_KEY,
      model: "anthropic/claude-haiku-5.5",
      maxTokens: 1000,
      timeoutMs: 5000,
      reasoningEffort: "low",
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: "Describe esta foto." },
            {
              type: "image_url",
              image_url: { url: "data:image/jpeg;base64,YWJj" },
            },
          ],
        },
      ],
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://openrouter.ai/api/v1/chat/completions");
    expect(init.headers).toEqual({
      Authorization: `Bearer ${TEST_KEY}`,
      "Content-Type": "application/json",
      "X-OpenRouter-Title": "phanix-kit",
    });

    const parsedBody = JSON.parse(String(init.body)) as Record<string, unknown>;
    expect(parsedBody.model).toBe("anthropic/claude-haiku-5.5");
    expect(parsedBody.max_tokens).toBe(1000);
    expect(parsedBody.reasoning).toEqual({ effort: "low" });
    expect(parsedBody).not.toHaveProperty("temperature");
    expect(parsedBody).not.toHaveProperty("top_p");
    expect(parsedBody).not.toHaveProperty("top_k");

    expect(result.text).toBe("Una taza blanca sobre una mesa de madera.");
    expect(result.model).toBe("anthropic/claude-haiku-5.5");
    expect(result.costUsd).toBe(0.00125);
    expect(result.finishReason).toBe("stop");
  });

  it("no envía reasoning cuando reasoningEffort no está definido", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({
        model: "nvidia/nemotron-3.5-super-vl",
        choices: [
          {
            finish_reason: "stop",
            message: { content: "Un paisaje soleado." },
          },
        ],
        usage: { cost: 0.0004 },
      })
    );
    vi.stubGlobal("fetch", fetchMock);

    await chatCompletion({
      apiKey: TEST_KEY,
      model: "nvidia/nemotron-3.5-super-vl",
      maxTokens: 1000,
      timeoutMs: 5000,
      messages: [{ role: "user", content: "Describe" }],
    });

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const parsedBody = JSON.parse(String(init.body)) as Record<string, unknown>;
    expect(parsedBody).not.toHaveProperty("reasoning");
  });

  it("contenido vacío lanza AiError empty_response", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({
        model: "anthropic/claude-haiku-5.5",
        choices: [
          {
            finish_reason: "length",
            message: { content: "   " },
          },
        ],
        usage: { cost: 0.001 },
      })
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      chatCompletion({
        apiKey: TEST_KEY,
        model: "anthropic/claude-haiku-5.5",
        maxTokens: 1000,
        timeoutMs: 5000,
        messages: [{ role: "user", content: "hola" }],
      })
    ).rejects.toMatchObject({
      name: "AiError",
      kind: "empty_response",
    });
  });

  it("sin clave lanza missing_key y no llama a fetch", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      chatCompletion({
        apiKey: "   ",
        model: "anthropic/claude-haiku-5.5",
        maxTokens: 1000,
        timeoutMs: 5000,
        messages: [{ role: "user", content: "hola" }],
      })
    ).rejects.toMatchObject({
      name: "AiError",
      kind: "missing_key",
    });

    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("errores HTTP, timeout y sanitización de claves", () => {
  it("tiempo máximo vencido da AiError timeout", async () => {
    const fetchMock = vi.fn().mockImplementation(
      (_url: string, init?: RequestInit) =>
        new Promise((_resolve, reject) => {
          const signal = init?.signal;
          if (signal?.aborted) {
            reject(signal.reason ?? new DOMException("Aborted", "TimeoutError"));
            return;
          }
          signal?.addEventListener("abort", () => {
            reject(signal.reason ?? new DOMException("Aborted", "TimeoutError"));
          });
        })
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      fetchWithTimeout(
        "https://openrouter.ai/api/v1/chat/completions",
        {
          method: "POST",
          headers: { Authorization: `Bearer ${TEST_KEY}` },
        },
        20
      )
    ).rejects.toMatchObject({
      name: "AiError",
      kind: "timeout",
    });
  });

  it.each([429, 502])(
    "respuesta HTTP %i da AiError http con su status y sin exponer la clave",
    async (status) => {
      const fetchMock = vi.fn().mockResolvedValue(
        jsonResponse(
          {
            error: {
              code: status,
              message: `Error con clave ${TEST_KEY}`,
            },
          },
          status
        )
      );
      vi.stubGlobal("fetch", fetchMock);

      let caught: unknown;
      try {
        await chatCompletion({
          apiKey: TEST_KEY,
          model: "anthropic/claude-haiku-5.5",
          maxTokens: 1000,
          timeoutMs: 5000,
          messages: [{ role: "user", content: "hola" }],
        });
      } catch (error) {
        caught = error;
      }

      expect(caught).toBeInstanceOf(AiError);
      const aiErr = caught as AiError;
      expect(aiErr.kind).toBe("http");
      expect(aiErr.status).toBe(status);
      expect(aiErr.message).not.toContain(TEST_KEY);
    }
  );

  it("ningún error de red o HTTP expone la clave de prueba", async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValue(new Error(`Fallo enviando ${TEST_KEY}`));
    vi.stubGlobal("fetch", fetchMock);

    let caught: unknown;
    try {
      await askDecisions({
        apiKey: TEST_KEY,
        input: [{ type: "text", text: "prueba" }],
        questions: {
          q1: {
            type: "noul",
            instructions: "¿Bien?",
            criteria: { true_description: "sí", false_description: "no" },
          },
        },
        timeoutMs: 5000,
      });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(AiError);
    const aiErr = caught as AiError;
    expect(aiErr.kind).toBe("network");
    expect(aiErr.message).not.toContain(TEST_KEY);
  });
});

describe("withFallback", () => {
  it("el primero falla por timeout y responde el segundo", async () => {
    const steps = [
      { model: "anthropic/claude-haiku-5.5", timeoutMs: 100 },
      { model: "nvidia/nemotron-3.5-super-vl", timeoutMs: 5000 },
    ];

    const outcome = await withFallback(steps, async (step, index) => {
      if (index === 0) {
        throw new AiError("timeout", "El servicio tardó demasiado.");
      }
      return {
        text: "Descripción de respaldo.",
        model: step.model,
        ms: 120,
        costUsd: 0.0003,
      };
    });

    expect(outcome.ok).toBe(true);
    if (outcome.ok) {
      expect(outcome.result.text).toBe("Descripción de respaldo.");
      expect(outcome.result.model).toBe("nvidia/nemotron-3.5-super-vl");
    }
    expect(outcome.attempts).toHaveLength(2);
    expect(outcome.attempts[0]).toMatchObject({
      model: "anthropic/claude-haiku-5.5",
      ok: false,
      costUsd: 0,
      error: "El servicio tardó demasiado.",
    });
    expect(outcome.attempts[1]).toEqual({
      model: "nvidia/nemotron-3.5-super-vl",
      ok: true,
      ms: 120,
      costUsd: 0.0003,
    });
  });

  it("si los dos fallan devuelve ok: false con dos intentos y nunca lanza", async () => {
    const steps = [
      { model: "anthropic/claude-haiku-5.5", timeoutMs: 100 },
      { model: "nvidia/nemotron-3.5-super-vl", timeoutMs: 100 },
    ];

    const outcome = await withFallback(steps, async (_step, index) => {
      if (index === 0) {
        throw new AiError("timeout", "Tiempo agotado.");
      }
      throw new Error(`Error inesperado con ${TEST_KEY}`);
    });

    expect(outcome.ok).toBe(false);
    expect(outcome.attempts).toHaveLength(2);
    expect(outcome.attempts[0].ok).toBe(false);
    expect(outcome.attempts[1].ok).toBe(false);
    expect(outcome.attempts[1].error).not.toContain(TEST_KEY);
    if (!outcome.ok) {
      expect(outcome.error).toBeInstanceOf(AiError);
      expect(outcome.error.message).not.toContain(TEST_KEY);
    }
  });
});

describe("images", () => {
  it("convierte archivos a base64 y data URL y valida tipos aceptados", async () => {
    const file = new File(["hola"], "foto.png", { type: "image/png" });
    expect(await toBase64(file)).toBe("aG9sYQ==");
    expect(await toDataUrl(file)).toBe("data:image/png;base64,aG9sYQ==");
    expect(isAcceptedImageType("image/jpeg")).toBe(true);
    expect(isAcceptedImageType("image/png")).toBe(true);
    expect(isAcceptedImageType("image/webp")).toBe(true);
    expect(isAcceptedImageType("image/gif")).toBe(false);
  });
});
