import { ImageResizeError } from "./errors";
import { computeTargetSize } from "./size";

export const DEFAULT_MAX_SIDE = 1000;
export const DEFAULT_QUALITY = 0.85;
export const DEFAULT_MIME_TYPE = "image/jpeg";

export interface ResizeImageOptions {
  maxSide?: number;
  quality?: number;
  mimeType?: string;
}

export interface ResizeImageResult {
  file: File;
  width: number;
  height: number;
  originalWidth: number;
  originalHeight: number;
  originalBytes: number;
  bytes: number;
  ms: number;
}

interface DecodedImage {
  source: ImageBitmap | HTMLImageElement;
  width: number;
  height: number;
  close: () => void;
}

function extensionForMimeType(mimeType: string): string {
  switch (mimeType) {
    case "image/jpeg":
      return ".jpg";
    case "image/png":
      return ".png";
    case "image/webp":
      return ".webp";
    default:
      return ".jpg";
  }
}

function buildOutputFileName(originalName: string, mimeType: string): string {
  const extension = extensionForMimeType(mimeType);
  const trimmed = originalName.trim();
  if (!trimmed) {
    return `image${extension}`;
  }

  const lastDot = trimmed.lastIndexOf(".");
  const baseName = lastDot > 0 ? trimmed.slice(0, lastDot) : trimmed;
  return `${baseName}${extension}`;
}

async function decodeWithImageElement(file: File): Promise<DecodedImage> {
  if (
    typeof Image === "undefined" ||
    typeof URL === "undefined" ||
    typeof URL.createObjectURL !== "function"
  ) {
    throw new ImageResizeError(
      "decode_failed",
      "Este navegador no admite decodificar imágenes."
    );
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = objectUrl;
    await img.decode();

    if (img.naturalWidth <= 0 || img.naturalHeight <= 0) {
      throw new ImageResizeError(
        "decode_failed",
        "La imagen decodificada no tiene dimensiones válidas."
      );
    }

    return {
      source: img,
      width: img.naturalWidth,
      height: img.naturalHeight,
      close: () => {},
    };
  } catch (error) {
    if (error instanceof ImageResizeError) {
      throw error;
    }
    throw new ImageResizeError(
      "decode_failed",
      "No se pudo decodificar la imagen.",
      { cause: error }
    );
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

async function decodeImage(file: File): Promise<DecodedImage> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file);
      if (bitmap.width <= 0 || bitmap.height <= 0) {
        bitmap.close();
        throw new ImageResizeError(
          "decode_failed",
          "La imagen decodificada no tiene dimensiones válidas."
        );
      }

      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        close: () => bitmap.close(),
      };
    } catch {
      // Algunos navegadores no admiten ciertos formatos en createImageBitmap;
      // se intenta una vez con un elemento Image.
    }
  }

  return decodeWithImageElement(file);
}

function encodeCanvas(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(
            new ImageResizeError(
              "encode_failed",
              "No se pudo exportar la imagen desde el lienzo."
            )
          );
          return;
        }

        if (blob.type !== mimeType) {
          reject(
            new ImageResizeError(
              "encode_failed",
              `El navegador no admitió el formato ${mimeType} (devolvió ${blob.type || "desconocido"}).`
            )
          );
          return;
        }

        resolve(blob);
      },
      mimeType,
      quality
    );
  });
}

export async function resizeImage(
  file: File,
  options: ResizeImageOptions = {}
): Promise<ResizeImageResult> {
  const maxSide = options.maxSide ?? DEFAULT_MAX_SIDE;
  const quality = options.quality ?? DEFAULT_QUALITY;
  const mimeType = options.mimeType ?? DEFAULT_MIME_TYPE;

  if (file.type !== "" && !file.type.startsWith("image/")) {
    throw new ImageResizeError(
      "not_image",
      `El archivo no es una imagen (tipo: ${file.type}).`
    );
  }

  const startedAt = performance.now();
  const decoded = await decodeImage(file);

  let targetWidth: number;
  let targetHeight: number;
  let canvas: HTMLCanvasElement;

  try {
    const target = computeTargetSize(decoded.width, decoded.height, maxSide);
    targetWidth = target.width;
    targetHeight = target.height;

    if (typeof document === "undefined") {
      throw new ImageResizeError(
        "encode_failed",
        "No hay un entorno de navegador disponible para dibujar la imagen."
      );
    }

    canvas = document.createElement("canvas");
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new ImageResizeError(
        "encode_failed",
        "No se pudo crear el contexto 2D del lienzo."
      );
    }

    // Pinta el fondo de blanco antes de dibujar para evitar fondos negros
    // cuando la imagen original tiene transparencia (por ejemplo, PNG).
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(decoded.source, 0, 0, targetWidth, targetHeight);
  } finally {
    decoded.close();
  }

  const blob = await encodeCanvas(canvas, mimeType, quality);
  const outputFile = new File([blob], buildOutputFileName(file.name, mimeType), {
    type: mimeType,
  });
  const ms = Math.max(0, Math.round(performance.now() - startedAt));

  return {
    file: outputFile,
    width: targetWidth,
    height: targetHeight,
    originalWidth: decoded.width,
    originalHeight: decoded.height,
    originalBytes: file.size,
    bytes: outputFile.size,
    ms,
  };
}
