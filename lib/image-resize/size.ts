export interface TargetSize {
  width: number;
  height: number;
}

function assertPositiveFinite(value: number, name: string): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new RangeError(`${name} debe ser un número positivo.`);
  }
}

export function computeTargetSize(
  width: number,
  height: number,
  maxSide: number
): TargetSize {
  assertPositiveFinite(width, "width");
  assertPositiveFinite(height, "height");
  assertPositiveFinite(maxSide, "maxSide");

  const longestSide = Math.max(width, height);
  if (longestSide <= maxSide) {
    return {
      width: Math.max(1, Math.round(width)),
      height: Math.max(1, Math.round(height)),
    };
  }

  const scale = maxSide / longestSide;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}
