# ai-client

Cliente genérico de IA solo para servidor (`server-only` + `fetch`). Permite llamar a modelos con tiempo máximo, encadenar respaldos sin lanzar excepciones y medir tiempo (`ms`) y costo (`costUsd`) de cada llamada.

## Qué incluye

- `askDecisions`: llamadas a Gemini Decisions API (`gemini-decision-1`).
- `chatCompletion`: llamadas a OpenRouter (`/api/v1/chat/completions`).
- `withFallback`: intenta una lista ordenada de modelos y devuelve el primer éxito junto con el historial de intentos (`attempts`).
- `fetchWithTimeout`: `fetch` con `AbortSignal.timeout(ms)`.
- `toBase64`, `toDataUrl`, `ACCEPTED_IMAGE_TYPES`: utilidades de imágenes (`jpeg`, `png`, `webp`).
- `AiError`: errores tipados sin exponer claves, cabeceras ni contenido base64.

## Ejemplo de uso

```ts
import {
  askDecisions,
  chatCompletion,
  toBase64,
  toDataUrl,
  withFallback,
} from "@/lib/ai-client";

const base64 = await toBase64(file);
const quality = await askDecisions({
  apiKey: process.env.GEMINI_API_KEY ?? "",
  input: [
    {
      type: "image",
      data: base64,
      mime_type: file.type,
      resolution: "medium",
    },
  ],
  questions: {
    photo_quality: {
      type: "noul",
      instructions: "¿La foto está bien iluminada y enfocada?",
      criteria: {
        true_description: "La foto está bien iluminada y enfocada",
        false_description: "La foto está oscura, borrosa o desenfocada",
      },
    },
  },
  timeoutMs: 10_000,
});

const dataUrl = await toDataUrl(file);
const description = await withFallback(
  [
    { model: "anthropic/claude-haiku-5.5", timeoutMs: 25_000 },
    { model: "nvidia/nemotron-3.5-super-vl", timeoutMs: 15_000 },
  ],
  (step) =>
    chatCompletion({
      apiKey: process.env.OPENROUTER_API_KEY ?? "",
      model: step.model,
      timeoutMs: step.timeoutMs,
      maxTokens: 1000,
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: "Describe esta foto en una sola frase." },
            { type: "image_url", image_url: { url: dataUrl } },
          ],
        },
      ],
    })
);
```

## Errores (`AiError.kind`)

- `missing_key`: la clave de API está vacía; no se hace ninguna petición HTTP.
- `timeout`: el tiempo máximo (`timeoutMs`) venció antes de recibir respuesta.
- `http`: el proveedor respondió con un código HTTP fuera de 2xx (incluye `status`).
- `network`: fallo de red o conexión antes de obtener respuesta HTTP.
- `invalid_response`: el JSON o la estructura de la respuesta no coincide con lo esperado.
- `empty_response`: el modelo devolvió texto vacío (por ejemplo, al agotar `max_tokens`).
