# Reglas del sistema

## Negocio
1. Una orden pertenece a una mesa y al usuario que la capturó (`id_usuario`).
2. Flujo único de estados: `pendiente → en_preparacion → servida → pagada`. No se saltan pasos ni se regresa.
3. Al crear una orden, la mesa pasa a `ocupada`; cuando su última orden abierta se paga, vuelve a `disponible`.
4. El precio de cada renglón (`precio_unitario`) se copia del catálogo al momento de ordenar; si después cambia el precio, las órdenes viejas no cambian.
5. No se puede borrar un taco, bebida o mesa que tenga órdenes relacionadas.
6. Solo el administrador gestiona menú, mesas, usuarios y reportes, y borra órdenes.

## Código
- Nunca se confía en el navegador: cantidades, ids y textos se validan en `middleware/validar.js` y los precios se recalculan en el servidor.
- Todo texto que llega de la base se escapa con `esc()` antes de pintarse (evita XSS); la CSP de `helmet` bloquea scripts en línea.
- Las respuestas de usuarios nunca incluyen `password_hash`.
- Secretos solo en variables de entorno; `.env` está en `.gitignore`.
- Se conserva el esquema original de `taqueria_nosql` (campo numérico `id` y llaves `id_*`) para no romper datos existentes.
