import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  computeTargetSize,
  ImageResizeError,
  isImageResizeError,
  resizeImage,
} from "../index";

describe("computeTargetSize", () => {
  it("reduce fotos horizontales conservando la proporción", () => {
    expect(computeTargetSize(4032, 3024, 1000)).toEqual({
      width: 1000,
      height: 750,
    });
  });

  it("reduce fotos verticales conservando la proporción", () => {
    expect(computeTargetSize(3024, 4032, 1000)).toEqual({
      width: 750,
      height: 1000,
    });
  });

  it("no agranda fotos que ya son más pequeñas que maxSide", () => {
    expect(computeTargetSize(800, 600, 1000)).toEqual({
      width: 800,
      height: 600,
    });
  });

  it("mantiene el tamaño cuando el lado mayor es igual a maxSide", () => {
    expect(computeTargetSize(1000, 1000, 1000)).toEqual({
      width: 1000,
      height: 1000,
    });
  });

  it("nunca devuelve 0 en fotos muy alargadas", () => {
    expect(computeTargetSize(5000, 10, 1000)).toEqual({
      width: 1000,
      height: 2,
    });
    expect(computeTargetSize(5000, 1, 1000)).toEqual({
      width: 1000,
      height: 1,
    });
    expect(computeTargetSize(1, 5000, 1000)).toEqual({
      width: 1,
      height: 1000,
    });
  });

  it("lanza error si width, height o maxSide no son números positivos", () => {
    expect(() => computeTargetSize(0, 600, 1000)).toThrow();
    expect(() => computeTargetSize(800, 0, 1000)).toThrow();
    expect(() => computeTargetSize(800, 600, 0)).toThrow();
    expect(() => computeTargetSize(-100, 600, 1000)).toThrow();
    expect(() => computeTargetSize(800, -100, 1000)).toThrow();
    expect(() => computeTargetSize(800, 600, -10)).toThrow();
    expect(() => computeTargetSize(Number.NaN, 600, 1000)).toThrow();
    expect(() => computeTargetSize(800, Number.POSITIVE_INFINITY, 1000)).toThrow();
    expect(() => computeTargetSize(800, 600, Number.NEGATIVE_INFINITY)).toThrow();
  });
});

describe("resizeImage", () => {
  it("rechaza archivos text/plain con not_image sin tocar el canvas", async () => {
    const file = new File(["hola mundo"], "nota.txt", { type: "text/plain" });

    let caught: unknown;
    try {
      await resizeImage(file);
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(ImageResizeError);
    expect(isImageResizeError(caught)).toBe(true);
    if (isImageResizeError(caught)) {
      expect(caught.kind).toBe("not_image");
    }
  });
});

describe("aislamiento de navegador en lib/image-resize", () => {
  it("no importa módulos exclusivos de servidor", () => {
    const currentDir = dirname(fileURLToPath(import.meta.url));
    const moduleDir = dirname(currentDir);
    const sourceFiles = readdirSync(moduleDir).filter((name) =>
      name.endsWith(".ts")
    );

    const forbiddenModules = [
      ["server", "only"].join("-"),
      ["lib", "ai-client"].join("/"),
      ["lib", "spend-guard"].join("/"),
    ];

    expect(sourceFiles.length).toBeGreaterThan(0);

    for (const fileName of sourceFiles) {
      const content = readFileSync(join(moduleDir, fileName), "utf8");
      for (const forbidden of forbiddenModules) {
        expect(content).not.toContain(forbidden);
      }
    }
  });
});
