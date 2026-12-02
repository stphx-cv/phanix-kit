# Registro de cambios

Todos los cambios importantes de phanix-kit, de la versión más nueva a la más vieja. El formato sigue [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y las versiones siguen [Versionado Semántico](https://semver.org/lang/es/).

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

[0.2.0]: https://github.com/stphx-cv/phanix-kit/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/stphx-cv/phanix-kit/releases/tag/v0.1.0
