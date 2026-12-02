# Registro de cambios

Todos los cambios importantes de phanix-kit, de la versión más nueva a la más vieja. El formato sigue [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y las versiones siguen [Versionado Semántico](https://semver.org/lang/es/).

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

[0.1.0]: https://github.com/stphx-cv/phanix-kit/releases/tag/v0.1.0
