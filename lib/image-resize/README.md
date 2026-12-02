# image-resize

Pieza genérica para navegador que reduce una foto antes de enviarla al servidor: limita su lado mayor a 1000 px por defecto, aplica la orientación EXIF, rellena el fondo de blanco para evitar transparencias negras y la vuelve a guardar como JPEG. Funciona en cualquier app web con APIs estándar del navegador y no depende de Next.js ni del servidor.

## Cómo se usa

```ts
import { isImageResizeError, resizeImage } from "@/lib/image-resize";

try {
  const result = await resizeImage(file);
  const formData = new FormData();
  formData.append("photo", result.file);
} catch (error) {
  if (isImageResizeError(error)) {
    console.error(error.kind, error.message);
  }
}
```

## Opciones (`ResizeImageOptions`)

| Opción | Por defecto | Qué controla |
|---|---|---|
| `maxSide` | `1000` | Tamaño máximo en píxeles del lado mayor (nunca agranda la foto) |
| `quality` | `0.85` | Calidad de compresión entre `0` y `1` para `canvas.toBlob` |
| `mimeType` | `"image/jpeg"` | Tipo MIME de salida solicitado al navegador |

## Qué devuelve (`ResizeImageResult`)

| Campo | Tipo | Descripción |
|---|---|---|
| `file` | `File` | Foto re-codificada con extensión `.jpg` y `type: "image/jpeg"` |
| `width` | `number` | Ancho final en píxeles |
| `height` | `number` | Alto final en píxeles |
| `originalWidth` | `number` | Ancho original en píxeles (tras aplicar la orientación EXIF) |
| `originalHeight` | `number` | Alto original en píxeles (tras aplicar la orientación EXIF) |
| `originalBytes` | `number` | Peso original del archivo en bytes |
| `bytes` | `number` | Peso final del archivo en bytes |
| `ms` | `number` | Tiempo total de decodificación, dibujo y codificación en milisegundos |

## Errores (`ImageResizeError.kind`)

- `not_image`: el archivo tiene un `type` no vacío que no empieza por `"image/"`; se rechaza sin intentar decodificar.
- `decode_failed`: ni `createImageBitmap` ni el respaldo con `Image` pudieron abrir el archivo.
- `encode_failed`: no se pudo crear el contexto 2D del lienzo, `canvas.toBlob` devolvió `null` o el navegador devolvió un formato distinto al solicitado.

## Privacidad (eliminación de EXIF)

La foto siempre se vuelve a dibujar y codificar, incluso cuando sus dimensiones originales ya son menores o iguales a `maxSide`. Al generar un JPEG nuevo desde el lienzo se descartan todos los metadatos EXIF del archivo original, incluida la ubicación GPS, el modelo de cámara y la fecha de captura, así que esos datos nunca salen del dispositivo.

## Limitación conocida

Los archivos HEIC solo se pueden abrir en navegadores que sepan decodificar ese formato de forma nativa (en iPhone, Safari ya convierte y entrega JPEG al elegir la foto desde el selector). En navegadores de escritorio sin soporte para HEIC, `resizeImage` lanzará `ImageResizeError` con `kind: "decode_failed"`.
