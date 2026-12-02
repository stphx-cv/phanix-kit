export const ACCEPTED_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export type AcceptedImageType = (typeof ACCEPTED_IMAGE_TYPES)[number];

export function isAcceptedImageType(
  mimeType: string
): mimeType is AcceptedImageType {
  return (ACCEPTED_IMAGE_TYPES as readonly string[]).includes(mimeType);
}

export async function toBase64(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  return Buffer.from(buffer).toString("base64");
}

export async function toDataUrl(file: File): Promise<string> {
  const base64 = await toBase64(file);
  const mimeType = file.type || "application/octet-stream";
  return `data:${mimeType};base64,${base64}`;
}
