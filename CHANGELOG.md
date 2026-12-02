# Registro de cambios

Todos los cambios importantes de phanix-kit, de la versión más nueva a la más vieja. El formato sigue [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y las versiones siguen [Versionado Semántico](https://semver.org/lang/es/).

## [1.0.0] | 2026-12-01

### Cambiado

- `README.md` reescrito por completo como guía de entrada al kit: enlace a la página de prueba, tabla de componentes, flujo de una petición, guía para reutilizar cada pieza en otro proyecto, ejecución local, tabla de variables de entorno, despliegue en Vercel, medidas de seguridad y resumen de pruebas.
- La forma de usar los tres componentes (`ai-client`, `spend-guard` e `image-resize`) queda estable a partir de esta versión: cualquier cambio que obligue a modificar el código de quien los usa subirá el número MAYOR.

## [0.4.0] | 2026-12-01

### Agregado

- `lib/image-resize`: pieza genérica solo para navegador que reduce una foto a un máximo de 1000 px en su lado mayor, aplica la orientación EXIF con `createImageBitmap` (con respaldo en `Image`), pinta el fondo de blanco para transparencias y vuelve a codificar siempre como JPEG para descartar metadatos EXIF como la ubicación GPS.
- Errores tipados `ImageResizeError` (`not_image`, `decode_failed`, `encode_failed`) y función pura `computeTargetSize`.
- 8 pruebas automáticas con Vitest para `computeTargetSize`, rechazo de archivos no imagen y aislamiento sin módulos de servidor.

### Cambiado

- La página de prueba reduce la foto automáticamente al seleccionarla (mostrando "Preparando foto…" mientras procesa), previsualiza y envía la versión reducida en el campo `photo`, muestra dimensiones, peso original/final y tiempo debajo de la vista previa, y muestra un error claro si la preparación falla.
- `image-resize` pasa de pendiente a `v0.4.0` en el índice de componentes.

## [0.3.0] | 2026-12-01

### Agregado

- `lib/spend-guard`: freno genérico de gasto en servidor con Upstash Redis. Comprueba de forma atómica con un script Lua el interruptor de emergencia, el límite diario por dispositivo, el límite diario por red y el presupuesto diario global con reserva en microdólares enteros, y corrige el gasto real al terminar (`settle`). Falla cerrado si Upstash no está configurado o no responde.
- Cookie `phanix_device` (`httpOnly`, `secure`, `sameSite: "lax"`, duración de un año) y hash SHA-256 con sal para la red sin guardar ni registrar IPs en claro.
- 14 pruebas automáticas con Vitest para `spend-guard` (almacén en memoria, cliente Upstash simulado, cambio de día en zona horaria de Lima y respuesta cerrada de `/api/analyze` sin credenciales).
- Flujo de comprobación automática (`CI`) en GitHub Actions que ejecuta `lint`, `test` y `build` en `build` y en pull requests, junto con su insignia en el `README.md`.
- Íconos `app/icon.png` (32x32) y `app/apple-icon.png` (180x180) generados por `scripts/generate-icons.py` con el mismo diseño `pk`.

### Cambiado

- `POST /api/analyze` valida primero la foto y después pasa por `spend-guard` antes de llamar a la IA; responde con HTTP 429 en límites de dispositivo o red y 503 en interruptor, presupuesto agotado o guarda no disponible, ajusta el costo real al terminar y registra en consola solo el estado del freno y el presupuesto usado.
- La página de prueba muestra los avisos de límite o pausa en amarillo y añade debajo de los resultados el uso diario del dispositivo y del presupuesto.
- Se eliminó `app/favicon.ico` por defecto de Next.js en favor de `app/icon.png` y `app/apple-icon.png`.
- `.env.example` quedó con todos los comentarios en español agrupados por sección e incluye las variables opcionales de `spend-guard`.
- `package.json` incluye descripción, licencia MIT, página principal y enlace al repositorio.
- `spend-guard` aparece como `v0.3.0` en el índice de componentes.

## [0.2.0] | 2026-12-01

### Agregado

- `lib/ai-client`: cliente de IA genérico y autocontenido. Llama a la Gemini Decisions API y a modelos de OpenRouter con un tiempo máximo, pasa al siguiente modelo si uno falla y devuelve el modelo que respondió, el tiempo y el costo de cada llamada. Los errores tienen un tipo (tiempo agotado, HTTP, red, respuesta inválida o vacía, falta la clave) y nunca muestran la clave.
- Configuración por variables de entorno para los modelos, los tiempos máximos y el nivel de razonamiento, útil para probar el respaldo a propósito.
- 13 pruebas automáticas con Vitest, sin llamar a ninguna API real.

### Cambiado

- `POST /api/analyze` ya usa la IA real: Gemini Decision 1 responde si la foto está bien iluminada y enfocada, y Claude Haiku 5.5 la describe en una frase, con Nemotron 3.5 Super VL de respaldo. Las dos partes van en paralelo y, si una falla, la otra sigue.
- La página muestra cuándo respondió el modelo de respaldo, la lista de intentos y el costo y el tiempo totales.
- Solo se aceptan fotos JPEG, PNG o WebP.
- La regla de claves prohíbe descargar las variables del alojamiento a un archivo.
- `ai-client` aparece en el índice de componentes.

## [0.1.0] | 2026-12-01

### Agregado

- Proyecto base con Next.js 16, React 19, TypeScript y Tailwind CSS 4.
- Página de prueba pensada para celular: elegir o tomar una foto, enviarla y ver dos resultados con el modelo, el tiempo y el costo de cada uno.
- Ruta `POST /api/analyze` que valida la foto (que exista, que sea imagen y que no pase de 1,5 MB) y por ahora devuelve una respuesta simulada.
- App instalable (PWA): manifiesto con nombre, colores e íconos de 192 y 512 px.
- Cabeceras de seguridad para todas las rutas.
- `.env.example` con los nombres de las variables, sin valores. Los archivos `.env` quedan fuera de Git.
- Documentación en `docs/`: reglas de trabajo (formato, Git, versiones, claves y qué entra en el kit) e índice de componentes.
- `AGENTS.md` como puerta de entrada para agentes de IA y `CLAUDE.md` que lo importa.
- Licencia MIT.

[1.0.0]: https://github.com/stphx-cv/phanix-kit/compare/v0.4.0...v1.0.0
[0.4.0]: https://github.com/stphx-cv/phanix-kit/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/stphx-cv/phanix-kit/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/stphx-cv/phanix-kit/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/stphx-cv/phanix-kit/releases/tag/v0.1.0
