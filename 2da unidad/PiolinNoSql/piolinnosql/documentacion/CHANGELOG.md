# Historial de cambios

## [1.0.0] — 2026-12-07
### Agregado
- Servidor Express conectado a la base `taqueria_nosql` de MongoDB Atlas con el driver oficial.
- Login con bcrypt + JWT, límite de intentos y roles `administrador` / `mesero`.
- Vistas: Mesas, Nueva orden, Cocina (en vivo), Órdenes, Menú, Usuarios y Reportes.
- Creación de órdenes en transacción multi-documento y borrado en cascada.
- Reportes con `$facet`, `$group` y `$lookup`.
- Scripts: verificar, crear-indices, migrar-passwords y reporte-duplicados.
- Dockerfile para Podman/Docker, `render.yaml` y guía de despliegue gratuito.

### Pendiente / ideas
- Limpiar los productos repetidos del catálogo (ver `reporte-duplicados`).
- Cambiar el polling de cocina por Change Streams + Server-Sent Events.
- Pasar a un modelo embebido (`items[]` dentro de `ordenes`) cuando ya no se necesite compatibilidad con el esquema original.
