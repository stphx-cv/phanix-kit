---
title: secrets
updated: 2026-12-01
status: current
---

# Claves y secretos

- **Las claves viven solo en el servidor:** en `.env.local`, que Git ignora, y en las variables de entorno del alojamiento. Nunca llevan el prefijo `NEXT_PUBLIC_`, que las mandaría al navegador.
- **En el repositorio solo va `.env.example`,** con los nombres y sin valores.
- **Ningún agente lee, muestra, copia ni imprime una clave.** Para saber si existe, comprueba solo que la variable no está vacía, sin mostrar su valor.
- **Ningún agente crea, abre ni edita `.env.local`.** Lo hace la persona responsable.
- **Ningún mensaje de error, registro del servidor ni prueba** contiene una clave, una cabecera de autorización o los datos completos de una petición.
- **El navegador nunca llama directamente a un proveedor de IA:** solo habla con las rutas del servidor del kit.
