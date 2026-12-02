---
title: git
updated: 2026-12-01
status: current
---

# Git

- **Ningún agente hace `commit` ni `push`.** Los hace la persona responsable del repositorio, cuando ella lo decide.
- **Ningún agente se firma**, de ninguna forma: ni `Co-Authored-By`, ni `Generated with`, ni emojis, ni menciones de la herramienta.
- **Ningún agente cambia `user.name` ni `user.email`,** ni crea, mueve o borra etiquetas.
- **Cuidado con las herramientas que hacen commits solas,** como `create-next-app`: se usan con `--disable-git` o la opción equivalente.
- **La rama de trabajo es `build`.** No se crea `main`.
- El mensaje de cada commit sigue [Versiones y registro de cambios](03-versioning.md).
