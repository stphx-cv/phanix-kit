import { NextResponse } from "next/server";
import type { AnalyzeErrorResponse, AnalyzeResponse } from "@/lib/contracts";

export const maxDuration = 60;

const MAX_PHOTO_BYTES = 1_572_864; // 1.5 MB

function badRequest(message: string): NextResponse<AnalyzeErrorResponse> {
  return NextResponse.json({ error: message }, { status: 400 });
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

  if (!photo.type.startsWith("image/")) {
    return badRequest("El archivo debe ser una imagen válida.");
  }

  if (photo.size > MAX_PHOTO_BYTES) {
    return badRequest("La imagen supera el tamaño máximo permitido de 1,5 MB.");
  }

  const response: AnalyzeResponse = {
    mock: true,
    quality: {
      ok: true,
      probability: 0.82,
      model: "mock",
      ms: 0,
      costUsd: 0,
    },
    description: {
      ok: true,
      text: "Respuesta simulada.",
      model: "mock",
      ms: 0,
      costUsd: 0,
    },
  };

  return NextResponse.json(response);
}
