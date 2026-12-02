"use client";

import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import type {
  AnalyzeErrorResponse,
  AnalyzeResponse,
  DescriptionResult,
  QualityResult,
} from "@/lib/contracts";
import { resizeImage, type ResizeImageResult } from "@/lib/image-resize";

function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    const megabytes = bytes / (1024 * 1024);
    return `${megabytes.toFixed(1).replace(".", ",")} MB`;
  }
  const kilobytes = bytes / 1024;
  if (kilobytes < 1) {
    return `${kilobytes.toFixed(1).replace(".", ",")} KB`;
  }
  return `${Math.round(kilobytes)} KB`;
}

function formatUsd(costUsd: number): string {
  return `$${costUsd.toFixed(4)}`;
}

function formatBudgetUsd(amountUsd: number): string {
  if (amountUsd > 0 && amountUsd < 0.01) {
    return `$${amountUsd.toFixed(4)}`;
  }
  return `$${amountUsd.toFixed(2)}`;
}

function formatPercent(probability: number): string {
  const clamped = Math.max(0, Math.min(1, probability));
  return `${Math.round(clamped * 100)}%`;
}

function ResultMetadata({
  model,
  ms,
  costUsd,
}: {
  model: string;
  ms: number;
  costUsd: number;
}) {
  return (
    <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-slate-100 pt-3 text-xs text-slate-600">
      <div>
        <dt className="text-slate-400">Modelo</dt>
        <dd className="truncate font-mono font-medium text-slate-800">
          {model}
        </dd>
      </div>
      <div>
        <dt className="text-slate-400">Tiempo</dt>
        <dd className="font-mono font-medium text-slate-800">{ms} ms</dd>
      </div>
      <div>
        <dt className="text-slate-400">Costo</dt>
        <dd className="font-mono font-medium text-slate-800">
          {formatUsd(costUsd)}
        </dd>
      </div>
    </dl>
  );
}

function QualityCard({ result }: { result: QualityResult }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
      <h2 className="text-base font-semibold text-slate-900">
        Calidad de la foto
      </h2>
      <p className="mt-1 text-sm text-slate-600">
        ¿La foto está bien iluminada y enfocada?
      </p>

      {result.ok ? (
        <div className="mt-3">
          <div className="flex items-baseline justify-between">
            <span className="text-3xl font-bold tracking-tight text-slate-900">
              {formatPercent(result.probability)}
            </span>
          </div>
          <div
            className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100"
            aria-hidden="true"
          >
            <div
              className="h-full rounded-full bg-slate-900 transition-all"
              style={{ width: formatPercent(result.probability) }}
            />
          </div>
        </div>
      ) : (
        <p
          role="alert"
          className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {result.error}
        </p>
      )}

      <ResultMetadata
        model={result.model}
        ms={result.ms}
        costUsd={result.costUsd}
      />
    </section>
  );
}

function DescriptionCard({ result }: { result: DescriptionResult }) {
  const hasMultipleAttempts = result.attempts.length > 1;

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
      <h2 className="text-base font-semibold text-slate-900">Descripción</h2>

      {hasMultipleAttempts && result.ok && (
        <p
          role="status"
          className="mt-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-900"
        >
          Respondió el modelo de respaldo
        </p>
      )}

      {result.ok ? (
        <p className="mt-2 text-sm leading-relaxed text-slate-800">
          {result.text}
        </p>
      ) : (
        <p
          role="alert"
          className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {result.error}
        </p>
      )}

      {hasMultipleAttempts && (
        <ul className="mt-3 space-y-1 border-t border-slate-100 pt-3 text-xs text-slate-600">
          {result.attempts.map((attempt, index) => (
            <li
              key={`${attempt.model}-${index}`}
              className="flex items-center justify-between gap-2"
            >
              <span className="truncate font-mono text-slate-800">
                {attempt.model}
              </span>
              <span className="shrink-0 font-mono">
                {attempt.ok ? "ok" : attempt.error ?? "error"} · {attempt.ms} ms
              </span>
            </li>
          ))}
        </ul>
      )}

      <ResultMetadata
        model={result.model}
        ms={result.ms}
        costUsd={result.costUsd}
      />
    </section>
  );
}

export function PhotoAnalyzer() {
  const [resizedPhoto, setResizedPhoto] = useState<ResizeImageResult | null>(
    null
  );
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isPreparing, setIsPreparing] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [requestError, setRequestError] = useState<string | null>(null);
  const [guardNotice, setGuardNotice] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<AnalyzeResponse | null>(null);
  const resizeRequestIdRef = useRef(0);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  useEffect(() => {
    return () => {
      resizeRequestIdRef.current += 1;
    };
  }, []);

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    const requestId = resizeRequestIdRef.current + 1;
    resizeRequestIdRef.current = requestId;

    setResizedPhoto(null);
    setPreviewUrl(null);
    setRequestError(null);
    setGuardNotice(null);
    setAnalysis(null);

    if (!file) {
      setIsPreparing(false);
      return;
    }

    setIsPreparing(true);
    try {
      const result = await resizeImage(file);
      if (resizeRequestIdRef.current !== requestId) {
        return;
      }
      setResizedPhoto(result);
      setPreviewUrl(URL.createObjectURL(result.file));
    } catch {
      if (resizeRequestIdRef.current !== requestId) {
        return;
      }
      setResizedPhoto(null);
      setPreviewUrl(null);
      setRequestError(
        "No se pudo preparar la foto. Prueba con otra foto en JPEG o PNG."
      );
    } finally {
      if (resizeRequestIdRef.current === requestId) {
        setIsPreparing(false);
      }
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!resizedPhoto || isPreparing || isAnalyzing) {
      return;
    }

    setIsAnalyzing(true);
    setRequestError(null);
    setGuardNotice(null);

    try {
      const formData = new FormData();
      formData.append("photo", resizedPhoto.file);

      const response = await fetch("/api/analyze", {
        method: "POST",
        body: formData,
      });

      const payload: unknown = await response.json();

      if (!response.ok) {
        const errorPayload =
          typeof payload === "object" && payload !== null
            ? (payload as AnalyzeErrorResponse)
            : null;
        const errorMessage =
          errorPayload && typeof errorPayload.error === "string"
            ? errorPayload.error
            : "No se pudo analizar la foto.";
        setAnalysis(null);
        if (errorPayload && typeof errorPayload.reason === "string") {
          setGuardNotice(errorMessage);
        } else {
          setRequestError(errorMessage);
        }
        return;
      }

      setAnalysis(payload as AnalyzeResponse);
    } catch {
      setAnalysis(null);
      setRequestError("Ocurrió un error de conexión al analizar la foto.");
    } finally {
      setIsAnalyzing(false);
    }
  }

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
      >
        <div>
          <label
            htmlFor="photo-input"
            className="block text-sm font-medium text-slate-800"
          >
            Elegir o tomar una foto
          </label>
          <input
            id="photo-input"
            name="photo"
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFileChange}
            disabled={isAnalyzing}
            className="mt-2 block w-full cursor-pointer rounded-xl border border-slate-300 bg-slate-50 text-sm text-slate-700 file:mr-3 file:cursor-pointer file:border-0 file:bg-slate-900 file:px-4 file:py-2.5 file:text-sm file:font-medium file:text-white hover:file:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
          />
        </div>

        {previewUrl && resizedPhoto && (
          <div className="space-y-2">
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewUrl}
                alt="Vista previa de la foto reducida"
                className="max-h-72 w-full object-contain"
              />
            </div>
            <p className="text-center font-mono text-xs text-slate-500">
              Original: {resizedPhoto.originalWidth} ×{" "}
              {resizedPhoto.originalHeight},{" "}
              {formatBytes(resizedPhoto.originalBytes)} · Enviada:{" "}
              {resizedPhoto.width} × {resizedPhoto.height},{" "}
              {formatBytes(resizedPhoto.bytes)} · {resizedPhoto.ms} ms
            </p>
          </div>
        )}

        <button
          type="submit"
          disabled={!resizedPhoto || isPreparing || isAnalyzing}
          className="w-full rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500"
        >
          {isPreparing
            ? "Preparando foto…"
            : isAnalyzing
              ? "Analizando…"
              : "Analizar"}
        </button>
      </form>

      {guardNotice && (
        <div
          role="status"
          className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
        >
          {guardNotice}
        </div>
      )}

      {requestError && (
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {requestError}
        </div>
      )}

      {analysis && (
        <div className="space-y-4">
          {analysis.mock === true && (
            <div
              role="status"
              className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900"
            >
              Respuesta de prueba: la IA todavía no está conectada
            </div>
          )}

          <div className="grid gap-4">
            <QualityCard result={analysis.quality} />
            <DescriptionCard result={analysis.description} />
          </div>

          <div className="space-y-1 text-center font-mono text-xs text-slate-500">
            <p>
              Costo total: {formatUsd(analysis.totalCostUsd)} · Tiempo total:{" "}
              {analysis.totalMs} ms
            </p>
            {analysis.guard && (
              <p>
                Hoy: {analysis.guard.deviceUsed} de {analysis.guard.deviceLimit}{" "}
                análisis en este dispositivo · presupuesto usado{" "}
                {formatBudgetUsd(analysis.guard.spentUsd)} de{" "}
                {formatBudgetUsd(analysis.guard.budgetUsd)}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
