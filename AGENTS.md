<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Instrucciones para agentes de IA

Puerta de entrada para cualquier agente que trabaje en phanix-kit. Es corta a propósito: dice por dónde empezar y apunta al resto.

## Antes de escribir nada

1. Lee [las reglas](docs/rules/00-rules-index.md). Son cortas y gobiernan todo.
2. Mira [los componentes](docs/components/00-components-index.md) y el README de la pieza que vas a tocar.
3. Mira el [registro de cambios](CHANGELOG.md) para saber en qué versión está el kit.

## Tres reglas que se rompen fácil

- **Ningún agente hace commit ni push, ni se firma.** Ver [Git](docs/rules/02-git.md).
- **Ningún agente lee, muestra ni descarga una clave.** Ver [Claves y secretos](docs/rules/04-secrets.md).
- **Ninguna tarea termina sin su versión, su entrada en el registro de cambios y su mensaje de commit.** Ver [Versiones y registro de cambios](docs/rules/03-versioning.md).

## Dónde está cada cosa

Toda la documentación está en [docs](docs/00-docs-index.md).
