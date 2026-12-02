---
title: how-to-write-here
updated: 2026-12-01
status: current
---

# Cómo escribir aquí

## Idioma

- **Código, identificadores, nombres de archivo y carpetas, en inglés.**
- **Documentación, comentarios para personas y textos de la interfaz, en español.**

## Cabecera

Todo `.md` de `docs/` empieza con esta cabecera:

```
---
title: <nombre del archivo sin el prefijo ni la extensión>
updated: <AAAA-MM-DD>
status: pending | draft | current
---
```

`pending` es un archivo creado sin contenido real, `draft` tiene contenido sin confirmar y `current` está confirmado. Al modificar un archivo, se actualiza su `updated`.

## Nombres e índices

- En `docs/`, los archivos llevan un prefijo de dos dígitos para fijar el orden de lectura (`01-`, `02-`), en minúsculas y con guiones.
- Cada carpeta de `docs/` tiene su índice `00-<carpeta>-index.md`, con una línea por archivo. **Si creas o renombras un archivo, actualiza el índice en el mismo paso.**
- Los archivos que las herramientas esperan con un nombre fijo (`README.md`, `CHANGELOG.md`, `AGENTS.md`, `LICENSE`) no llevan prefijo.

## Formato

- Cada párrafo en una sola línea.
- Listas con guion `-`, nunca con asterisco.
- Nada de raya larga (U+2014): en su lugar va `|`, o dos puntos, coma o paréntesis.
- Prefiere tablas y listas antes que párrafos largos.
- Fechas siempre absolutas: "1 de diciembre de 2026" o `2026-12-01`, nunca "ayer".
