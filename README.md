# phanix-kit

![CI](https://github.com/stphx-cv/phanix-kit/actions/workflows/ci.yml/badge.svg?branch=build)

Kit genérico de componentes para apps web con IA, hecho con Next.js.

## Página de prueba

Disponible en [phanix-kit.vercel.app](https://phanix-kit.vercel.app): sube una foto, la reduce en el navegador, pregunta a dos modelos de IA y muestra el tiempo y el costo.

## Componentes

| Componente | Qué hace | Desde | Documentación |
|---|---|---|---|
| `ai-client` | Llama a modelos de IA con tiempo máximo, pasa al siguiente si uno falla y devuelve el modelo, el tiempo y el costo de cada llamada | `v0.2.0` | [lib/ai-client](./lib/ai-client/README.md) |
| `spend-guard` | Presupuesto diario con reserva, límites por dispositivo y por red, e interruptor de emergencia | `v0.3.0` | [lib/spend-guard](./lib/spend-guard/README.md) |
| `image-resize` | Reduce una foto en el navegador antes de enviarla | `v0.4.0` | [lib/image-resize](./lib/image-resize/README.md) |

## Cómo funciona una petición

1. En el navegador, `image-resize` reduce la foto a un máximo de 1000 px en su lado mayor, elimina los metadatos EXIF y la vuelve a codificar como JPEG.
2. En el servidor (`POST /api/analyze`), se valida el archivo enviado en `photo`, su tipo MIME (JPEG, PNG o WebP) y el límite de 1,5 MB.
3. `spend-guard` comprueba de forma atómica el interruptor de emergencia, los límites diarios por dispositivo y por red, y reserva el presupuesto estimado en Upstash Redis.
4. `ai-client` llama a los modelos de IA con tiempo máximo y pasa al modelo de respaldo si el principal falla.
5. Al terminar, `spend-guard` ajusta el gasto real (`settle`) y el servidor devuelve los resultados junto con el tiempo, el costo y el uso diario.

## Cómo usar un componente en otro proyecto

Cada componente vive en su carpeta dentro de `lib/` y es autocontenido: basta con copiar la carpeta a tu proyecto, instalar las dependencias que necesita y configurar el alias `@/` en `tsconfig.json` (`"paths": { "@/*": ["./*"] }`) para importar desde `@/lib/<componente>`.

| Componente | Carpeta a copiar | Dependencias |
|---|---|---|
| `ai-client` | `lib/ai-client/` | `server-only` |
| `spend-guard` | `lib/spend-guard/` | `@upstash/redis`, `server-only` |
| `image-resize` | `lib/image-resize/` | Ninguna |

## Cómo ejecutarlo

Requisitos: Node 22 y `pnpm`.

```bash
pnpm install
cp .env.example .env.local
# Rellena .env.local con tus claves
pnpm dev
```

Para ejecutar las pruebas:

```bash
pnpm test
```

## Variables de entorno

La plantilla completa está en [.env.example](./.env.example).

| Variable | Para qué sirve | Obligatoria | Por defecto |
|---|---|---|---|
| `GEMINI_API_KEY` | Clave de API para modelos de Google Gemini | Sí | Ninguno |
| `OPENROUTER_API_KEY` | Clave de API para llamadas mediante OpenRouter | Sí | Ninguno |
| `UPSTASH_REDIS_REST_URL` | URL REST de Upstash Redis para límites de uso y presupuesto diario | Sí | Ninguno |
| `UPSTASH_REDIS_REST_TOKEN` | Token REST de autenticación para Upstash Redis | Sí | Ninguno |
| `QUALITY_TIMEOUT_MS` | Tiempo máximo en ms para la evaluación de calidad con Gemini Decisions | No | `10000` |
| `DESCRIPTION_PRIMARY_MODEL` | Modelo principal en OpenRouter para describir la foto | No | `anthropic/claude-haiku-5.5` |
| `DESCRIPTION_PRIMARY_TIMEOUT_MS` | Tiempo máximo en ms para el modelo principal de descripción | No | `25000` |
| `DESCRIPTION_FALLBACK_MODEL` | Modelo de respaldo en OpenRouter si falla el principal | No | `nvidia/nemotron-3.5-super-vl` |
| `DESCRIPTION_FALLBACK_TIMEOUT_MS` | Tiempo máximo en ms para el modelo de respaldo de descripción | No | `15000` |
| `DESCRIPTION_REASONING_EFFORT` | Nivel de razonamiento opcional para el modelo principal (`none`, `low`, `medium`, `high`, `xhigh`, `max`) | No | Vacío (no se envía) |
| `SPEND_GUARD_DAILY_BUDGET_USD` | Presupuesto diario global en USD para llamadas a la IA | No | `2` |
| `SPEND_GUARD_RESERVE_USD` | Reserva previa en USD antes de cada análisis | No | `0.012` |
| `SPEND_GUARD_DEVICE_DAILY_LIMIT` | Máximo de análisis diarios por dispositivo | No | `5` |
| `SPEND_GUARD_NETWORK_DAILY_LIMIT` | Máximo de análisis diarios por red | No | `30` |
| `SPEND_GUARD_IP_SALT` | Sal para el hash SHA-256 de la IP | No | Sal fija en código |
| `SPEND_GUARD_TIMEZONE` | Zona horaria que define el cambio de día de los contadores | No | `America/Lima` |

## Despliegue

El proyecto se despliega en Vercel configurando las variables de entorno en el panel del proyecto. Sin Upstash Redis configurado (o si no responde), `POST /api/analyze` falla cerrado con HTTP `503` a propósito para evitar llamadas sin control de gasto.

## Seguridad

- Las claves viven solo en el servidor y nunca llevan el prefijo `NEXT_PUBLIC_`.
- El navegador nunca llama directamente a un proveedor de IA: solo habla con las rutas del servidor.
- Los registros del servidor no guardan direcciones IP en claro ni claves.
- La foto no se almacena en el servidor y sus metadatos EXIF (como la ubicación GPS) se quitan en el navegador antes de enviarla.

## Pruebas

El proyecto incluye 35 pruebas automáticas con Vitest (`13` en `ai-client`, `14` en `spend-guard` y `8` en `image-resize`) que se ejecutan con `pnpm test` y no llaman a ninguna API real.

## Documentación

Las reglas de trabajo y el índice de componentes están en [docs](./docs/00-docs-index.md).

## Versiones

Los cambios de cada versión están en [CHANGELOG.md](./CHANGELOG.md).

## Licencia

[MIT](./LICENSE)
