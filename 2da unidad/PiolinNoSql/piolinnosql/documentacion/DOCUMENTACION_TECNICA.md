# Documentación técnica — PiolinNoSQL

## 1. Arquitectura

```mermaid
flowchart LR
  N[Navegador<br/>HTML + CSS + JS] -- HTTPS / JSON + JWT --> R[Render Free<br/>Contenedor Node 20 + Express]
  R -- TLS · driver mongodb --> A[(MongoDB Atlas M0<br/>Cluster0 · taqueria_nosql)]
  C[cron-job.org] -- GET /api/salud cada 10 min --> R
  G[GitHub] -- auto-deploy --> R
```

### Clúster de Atlas
```mermaid
flowchart TB
  subgraph Cluster0 [Cluster0 · réplica de 3 nodos · AWS]
    P[(Primario<br/>escrituras)] -->|oplog| S1[(Secundario 1)]
    P -->|oplog| S2[(Secundario 2)]
  end
  App[piolinnosql] -->|mongodb+srv · TLS · SCRAM-SHA-256| P
```

## 2. Modelo de datos (`taqueria_nosql`)

```mermaid
erDiagram
  usuarios ||--o{ ordenes : "id_usuario"
  mesas    ||--o{ ordenes : "id_mesa"
  ordenes  ||--|{ orden_tacos : "id_orden"
  ordenes  ||--o{ orden_bebidas : "id_orden"
  tacos    ||--o{ orden_tacos : "id_taco"
  bebidas  ||--o{ orden_bebidas : "id_bebida"
  usuarios { int id string nombre string correo string password_hash string rol int activo string fecha_registro }
  mesas { int id int numero_mesa string estado }
  tacos { int id string nombre double precio }
  bebidas { int id string sabor string presentacion double precio }
  ordenes { int id int id_mesa int id_usuario string fecha_hora string estado double total }
  orden_tacos { int id int id_orden int id_taco int cantidad double precio_unitario string notas }
  orden_bebidas { int id int id_orden int id_bebida int cantidad double precio_unitario string notas }
```

| Colección | Documentos* | Uso |
|---|---|---|
| usuarios | 2 | Personal y su rol |
| mesas | 5 | Estado de cada mesa |
| tacos | 35 | Catálogo (con repetidos) |
| bebidas | 56 | Catálogo (con repetidos) |
| ordenes | 4 | Encabezado de la comanda |
| orden_tacos | 6 | Renglones de tacos |
| orden_bebidas | 4 | Renglones de bebidas |

\* Conteo al iniciar el proyecto.

## 3. Flujo de una orden

```mermaid
sequenceDiagram
  participant M as Mesero
  participant API as Express
  participant DB as Atlas
  M->>API: POST /api/ordenes {id_mesa, tacos[], bebidas[]}
  API->>DB: find tacos/bebidas por id (precios reales)
  API->>DB: startTransaction
  API->>DB: insertOne(ordenes) + insertMany(orden_tacos / orden_bebidas)
  API->>DB: updateOne(mesas, estado: "ocupada")
  API->>DB: commitTransaction
  API-->>M: 201 {id, total}
  loop cada 5 s
    M->>API: GET /api/ordenes?estado=pendiente,en_preparacion,servida
  end
```

```mermaid
stateDiagram-v2
  [*] --> pendiente
  pendiente --> en_preparacion
  en_preparacion --> servida
  servida --> pagada
  pagada --> [*]
```

## 4. Consulta principal ($lookup)

```js
db.ordenes.aggregate([
  { $match: { estado: { $in: ["pendiente", "en_preparacion", "servida"] } } },
  { $lookup: { from: "mesas", localField: "id_mesa", foreignField: "id", as: "mesa" } },
  { $lookup: { from: "orden_tacos", let: { idOrden: "$id" }, as: "tacos", pipeline: [
      { $match: { $expr: { $eq: ["$id_orden", "$$idOrden"] } } },
      { $lookup: { from: "tacos", localField: "id_taco", foreignField: "id", as: "t" } },
      { $project: { _id: 0, cantidad: 1, notas: 1, nombre: { $first: "$t.nombre" } } } ] } },
  { $sort: { id: -1 } }
])
```

## 5. Índices

| Colección | Índice | Tipo |
|---|---|---|
| todas | `{ id: 1 }` | único |
| usuarios | `{ correo: 1 }` | único |
| mesas | `{ numero_mesa: 1 }` | único |
| tacos | `{ nombre: 1 }` | simple |
| bebidas | `{ sabor: 1, presentacion: 1 }` | compuesto |
| ordenes | `{ estado: 1, fecha_hora: -1 }` | compuesto |
| ordenes | `{ id_mesa: 1, estado: 1 }` | compuesto |
| orden_tacos | `{ id_orden: 1 }`, `{ id_taco: 1 }` | simple |
| orden_bebidas | `{ id_orden: 1 }`, `{ id_bebida: 1 }` | simple |

Con los 7 índices `_id` que Atlas crea solo, la base queda con 24 índices.

## 6. Seguridad
- Contraseñas: bcrypt costo 12. Sesión: JWT HS256 firmado con `JWT_SECRET`, 8 h.
- RBAC en el servidor (`soloRoles`), no solo ocultando botones.
- `helmet` (CSP, HSTS, noSniff), `express-rate-limit` en login, límite de 50 KB por petición.
- Tránsito: HTTPS (Render) y TLS hacia Atlas. Reposo: cifrado de disco de Atlas (AES-256).
