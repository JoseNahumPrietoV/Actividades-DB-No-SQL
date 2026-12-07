# Catálogo de scripts

Todos leen la conexión del archivo `.env`. Con Podman se ejecutan como
`podman run --rm --env-file .env piolinnosql node tools/<script>.js`.

| Script | npm | ¿Modifica datos? | Para qué sirve |
|---|---|---|---|
| `tools/verificar.js` | `npm run verificar` | No | Prueba la conexión y muestra documentos e índices de cada colección. Avisa si hay usuarios sin bcrypt. |
| `tools/crear-indices.js` | `npm run indices` | Solo índices | Crea los 17 índices de la app (7 únicos por `id`, correo y número de mesa, y 7 de apoyo a consultas). Se puede repetir sin problema. |
| `tools/migrar-passwords.js` | `npm run passwords` | Sí (`usuarios.password_hash`) | Reemplaza los hashes de ejemplo por bcrypt (costo 12) de `PASSWORD_INICIAL`. No toca usuarios que ya tienen bcrypt. |
| `tools/reporte-duplicados.js` | `npm run duplicados` | No | Lista tacos y bebidas repetidos y valores de `id` duplicados que impedirían los índices únicos. |
| `src/server.js` | `npm start` | — | Servidor web en el puerto `PORT`. |
