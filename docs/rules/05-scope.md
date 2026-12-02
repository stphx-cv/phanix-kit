---
title: scope
updated: 2026-12-01
status: current
---

# Qué entra en el kit

- **Solo piezas genéricas,** que servirían igual a cualquier app web con IA. Nada de un dominio, cliente o producto concreto. Si una pieza solo tiene sentido en una app, va en esa app.
- **Cada pieza vive en su carpeta de `lib/`,** autocontenida, para poder copiarla a otro proyecto, con su propio `README.md` y sus pruebas en `__tests__/`.
- **La página de prueba** (`app/`) existe solo para probar las piezas. No es un producto.
- **Ningún dato real ni personal.** Para probar, datos inventados o públicos con licencia libre, y nunca guardados en el repositorio si son fotos de terceros.
- **Las piezas nuevas se anotan** en [Componentes](../components/00-components-index.md) en el mismo paso.
