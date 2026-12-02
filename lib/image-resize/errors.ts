export type ImageResizeErrorKind =
  | "not_image"
  | "decode_failed"
  | "encode_failed";

export class ImageResizeError extends Error {
  readonly kind: ImageResizeErrorKind;

  constructor(
    kind: ImageResizeErrorKind,
    message: string,
    options?: ErrorOptions
  ) {
    super(message, options);
    this.name = "ImageResizeError";
    this.kind = kind;
  }
}

export function isImageResizeError(value: unknown): value is ImageResizeError {
  return value instanceof ImageResizeError;
}
