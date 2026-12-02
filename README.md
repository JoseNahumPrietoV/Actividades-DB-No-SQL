# Actividades

Actividades de la materia Base de Datos NoSQL.

## Estructura

- `U2/`: unidad 2, prácticas 1 a 3 (MongoDB con Podman, cluster en Atlas e instalación de OpenCode).
- `U3/`: unidad 3, bases de datos de grafos con Neo4j.
  - `compose.yml`: contenedor de Neo4j 5 Community.
  - `practica-01-importacion-northwind.pdf`: práctica 1, importación de Northwind desde CSV.
  - `practica-02-roles-rbac.pdf`: práctica 2, roles integrados y RBAC en Neo4j.
  - `practica-03-cluster-neo4j.pdf`: práctica 3, tres nodos Neo4j Enterprise con Podman.
- `U4/`: unidad 4, Redis y Cassandra (práctica de la exposición).
  - `compose.yml`: contenedores `redis` y `cassandra`, con `U4/` montada en `/practica`.
  - `redis.txt` y `cassandra.cql`: comandos de la práctica.
  - `practica-u4-redis-cassandra.pdf`: manual paso a paso.

## U3: Neo4j

### Comandos

```bash
podman-compose up -d   # levanta el contenedor en segundo plano
podman-compose down    # detiene y elimina el contenedor
```

### Conexión

Abre http://localhost:7474 en el navegador y conéctate con:

- Connect URL: `neo4j://localhost:7687`
- Usuario: `neo4j`
- Contraseña: `password`

Para practicar, escribe `:play movies` y sigue la guía.

> La edición Community no incluye roles ni RBAC. La práctica 2 usa un contenedor aparte con la imagen `neo4j:5-enterprise` y la licencia de evaluación.

## U4: Redis y Cassandra

```bash
podman compose -f U4/compose.yml up -d     # levanta redis y cassandra
podman ps                                  # esperar a que cassandra diga (healthy)
podman exec -it redis redis-cli            # parte 1
podman exec -it cassandra cqlsh            # partes 2 y 3
podman compose -f U4/compose.yml down      # limpieza
```
