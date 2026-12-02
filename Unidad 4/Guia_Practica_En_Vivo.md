# Guía de Práctica en Vivo: Apache Cassandra (Nivel Medio–Alto)

Esta práctica dura entre **8 y 10 minutos** y funciona **100% sin internet** en el salón usando Docker local.  
El objetivo es demostrar cómo trabaja una base de datos **orientada a columnas** en un escenario real de **telemetría IoT**, contrastando en cada paso en qué se diferencia del modelo **clave-valor**.

---

## 0. Preparación (hacer en casa con internet la primera vez)

1. Abre **Docker Desktop** y espera a que esté listo.
2. Abre PowerShell en `e:\JUAN\DESCARGAS\NOSQL\Exposicion` y ejecuta:
   ```powershell
   docker compose up -d
   ```
   *(La primera vez descarga la imagen de Cassandra; después ya funciona sin conexión).*
3. Espera entre **30 y 45 segundos** a que Cassandra termine de iniciar y entra a su consola CQL:
   ```powershell
   docker exec -it practica_cassandra cqlsh
   ```

---

## Paso 1: Crear el Keyspace y la tabla orientada a consultas (2 min)

```sql
CREATE KEYSPACE IF NOT EXISTS telemetria
WITH replication = {'class': 'SimpleStrategy', 'replication_factor': 1};

USE telemetria;

CREATE TABLE IF NOT EXISTS lecturas_sensor (
    sensor_id text,
    fecha date,
    ts timestamp,
    temperatura float,
    etiquetas set<text>,
    metadatos map<text, text>,
    PRIMARY KEY ((sensor_id, fecha), ts)
) WITH CLUSTERING ORDER BY (ts DESC);
```

> **Qué explicar:**  
> "En una base clave-valor solo guardaríamos un identificador y un valor plano en memoria. Aquí diseñamos la tabla pensando en cómo la vamos a consultar: `(sensor_id, fecha)` es la **Partition Key** que decide en qué nodo se guardan los datos, y `ts` es la **Clustering Key** que ordena las lecturas de la más reciente a la más antigua en disco."

---

## Paso 2: Insertar colecciones y columnas opcionales sin nulos (2 min)

```sql
INSERT INTO lecturas_sensor (sensor_id, fecha, ts, temperatura, etiquetas, metadatos)
VALUES ('S-01', '2026-11-27', '2026-11-27 10:15:00', 24.5, {'exterior', 'norte'}, {'firmware': 'v2.1'});

INSERT INTO lecturas_sensor (sensor_id, fecha, ts, temperatura, etiquetas)
VALUES ('S-01', '2026-11-27', '2026-11-27 11:30:00', 29.8, {'exterior', 'alerta'});

INSERT INTO lecturas_sensor (sensor_id, fecha, ts, temperatura)
VALUES ('S-01', '2026-11-27', '2026-11-27 12:00:00', 31.2);
```

> **Qué explicar:**  
> "Fíjense que la primera fila guarda `etiquetas` y `metadatos`, la segunda omite `metadatos` y la tercera solo guarda `temperatura`. En Cassandra cada fila puede tener distintas columnas y lo que no se envía simplemente no ocupa espacio en disco."

---

## Paso 3: Usar TTL por registro en disco (1–2 min)

```sql
INSERT INTO lecturas_sensor (sensor_id, fecha, ts, temperatura, etiquetas)
VALUES ('S-01', '2026-11-27', '2026-11-27 12:05:00', 35.0, {'prueba_temporal'})
USING TTL 45;

SELECT ts, temperatura, TTL(temperatura) AS segundos_restantes
FROM lecturas_sensor
WHERE sensor_id = 'S-01' AND fecha = '2026-11-27';
```

> **Qué explicar:**  
> "Aunque en bases clave-valor como Redis es muy común expirar sesiones en memoria RAM, Cassandra también permite poner tiempo de vida (`TTL`) a registros específicos en disco para limpiar datos temporales automáticamente."

---

## Paso 4: Consulta eficiente por rango de tiempo (1–2 min)

```sql
SELECT ts, temperatura, etiquetas
FROM lecturas_sensor
WHERE sensor_id = 'S-01'
  AND fecha = '2026-11-27'
  AND ts >= '2026-11-27 10:00:00'
  AND ts <= '2026-11-27 12:00:00';
```

> **Qué explicar:**  
> "A diferencia de clave-valor, donde normalmente solo puedes pedir una clave exacta, aquí consultamos un rango de horas completo y leemos únicamente las tres columnas que necesitamos, ya ordenadas de la más reciente a la más antigua."

---

## Paso 5: Demostrar la restricción de `WHERE` y `ALLOW FILTERING` (2 min)

Ejecuta esta consulta **a propósito para provocar el error**:

```sql
SELECT * FROM lecturas_sensor WHERE temperatura > 28.0;
```

*(Cassandra mostrará `InvalidRequest: Cannot execute this query as it might involve data filtering...`).*

> **Qué explicar:**  
> "Cassandra bloquea esta consulta porque no le dimos la `Partition Key` (`sensor_id` y `fecha`). Sin ella tendría que recorrer todos los nodos del clúster. Aunque existe `ALLOW FILTERING` para forzarla, en producción es una mala práctica porque mata el rendimiento; lo correcto es diseñar una tabla pensada para esa consulta."

### Si el profesor pide probar con `ALLOW FILTERING` (opcional)
```sql
SELECT * FROM lecturas_sensor WHERE temperatura > 28.0 ALLOW FILTERING;
```

> **Qué explicar:**  
> "Aquí sí devuelve los resultados rápido porque solo tenemos 3 registros en un solo nodo local; pero en un sistema real con millones de datos distribuidos, `ALLOW FILTERING` obliga a Cassandra a escanear todos los servidores del clúster, por eso se evita en producción."

---

## Comandos útiles para inspeccionar tu base de datos en `cqlsh`

```sql
-- Ver todas las bases de datos (Keyspaces)
DESCRIBE KEYSPACES;

-- Entrar a la base y ver sus tablas
USE telemetria;
DESCRIBE TABLES;

-- Ver la estructura de la tabla
DESCRIBE TABLE lecturas_sensor;

-- Ver todos los registros guardados
SELECT * FROM lecturas_sensor;
```

---

## Cierre: Salir y apagar Docker

1. Salir de `cqlsh`:
   ```sql
   exit
   ```
2. **Apagar el contenedor después de ensayar o exponer** *(conserva la imagen de Cassandra ya descargada en tu PC para volver a usarla sin internet)*:
   ```powershell
   docker compose down
   ```
3. **Si quieres empezar completamente limpio el día de la exposición** *(borra los datos de prueba del ensayo, pero mantiene la imagen descargada)*:
   ```powershell
   docker compose down -v
   ```

> **Nota para el salón (sin internet):** Como ya ejecutaste `docker compose up -d` una vez en casa, la imagen `cassandra:4.1` ya quedó guardada en tu sistema. En el salón solo abre Docker Desktop y corre `docker compose up -d` 2 minutos antes de pasar al frente.
