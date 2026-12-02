---
title: versioning
updated: 2026-12-01
status: current
---

# Versiones y registro de cambios

**Obligatorio al terminar cada tarea que cambie el kit.**

## El número

`vMAYOR.MENOR.PARCHE`, según [Versionado Semántico](https://semver.org/lang/es/):

| Lo que cambió | Sube | Ejemplo |
|---|---|---|
| Una pieza nueva o una función nueva | MENOR | `v0.2.0` a `v0.3.0` |
| Una corrección que no cambia cómo se usa | PARCHE | `v0.3.0` a `v0.3.1` |
| Un cambio que obliga a cambiar el código de quien lo usa (desde `v1.0.0`) | MAYOR | `v1.4.0` a `v2.0.0` |

El mismo número va en `package.json` y en la etiqueta de Git (`v0.3.0`). La etiqueta la crea la persona que hace el commit.

## El registro de cambios

`CHANGELOG.md`, en español, de la versión más nueva a la más vieja:

- Título de cada versión: `## [0.3.0] | AAAA-MM-DD`, con la fecha de Lima.
- Los cambios, en `### Agregado`, `### Cambiado` y `### Quitado`, una línea por cambio, en palabras que se entienden sin abrir el código.
- Al final del archivo, el enlace de comparación de cada versión con la anterior.

Quien termina una tarea añade su entrada.

## El mensaje de commit

Lo prepara el agente en su informe y lo usa la persona que hace el commit. El título es **solo la versión**, y la descripción agrupa los cambios por área, sin línea en blanco dentro de un grupo y con una línea en blanco entre grupos:

```
v0.3.0

[+] Área:
- Lo que se agregó

[*] Área:
- Lo que cambió

[-] Área:
- Lo que se quitó
```

| Símbolo | Cuándo |
|---|---|
| `[+]` | Se agregó algo que no existía |
| `[*]` | Se cambió algo que ya existía |
| `[-]` | Se quitó algo |
| `[~]` | Se movió o se renombró, mismo contenido |

Las líneas empiezan con guion, nunca con asterisco.
