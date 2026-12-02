# Práctica 3: Creación y Validación de un Clúster de Bases de Datos en Neo4j

**Sergio Emanuel Soberano Paredes**  
**Numero de Control:** 22020838  
**Asignatura:** Bases de Datos NoSQL
**Fecha:** 2 de diciembre del 2026  

---

## Índice
1. [Introducción](#introducción)
2. [Arquitectura y Conceptos de Clúster en Neo4j](#arquitectura-y-conceptos-de-clúster-en-neo4j)
3. [Entorno de Trabajo](#entorno-de-trabajo)
4. [Paso 1: Verificación de los Servidores del Clúster](#paso-1-verificación-de-los-servidores-del-clúster)
5. [Paso 2: Inspección de Bases de Datos y Topología del Clúster](#paso-2-inspección-de-bases-de-datos-y-topología-del-clúster)
6. [Paso 3: Creación y Consulta de un Nodo Inicial](#paso-3-creación-y-consulta-de-un-nodo-inicial)
7. [Paso 4: Simulación de Falla en la Instancia Líder (`neo4j-1`)](#paso-4-simulación-de-falla-en-la-instancia-líder-neo4j-1)
   - [4.1 Detención del Contenedor `neo4j-1`](#41-detención-del-contenedor-neo4j-1)
   - [4.2 Reelección de Líder (`neo4j-2`) y Estado del Clúster](#42-reelección-de-líder-neo4j-2-y-estado-del-clúster)
8. [Paso 5: Operación y Escritura con la Instancia 1 Apagada](#paso-5-operación-y-escritura-con-la-instancia-1-apagada)
9. [Paso 6: Recuperación de la Instancia y Replicación Automática](#paso-6-recuperación-de-la-instancia-y-replicación-automática)
   - [6.1 Reincorporación de `neo4j-1` al Clúster](#61-reincorporación-de-neo4j-1-al-clúster)
   - [6.2 Verificación de Replicación del Nodo en `neo4j-1`](#62-verificación-de-replicación-del-nodo-en-neo4j-1)
10. [Matriz Resumen de Estados y Roles del Clúster](#matriz-resumen-de-estados-y-roles-del-clúster)
11. [Conclusiones](#conclusiones)

---

## Introducción

En sistemas de bases de datos orientadas a grafos destinados a entornos productivos, depender de una única instancia representa un punto único de falla (*Single Point of Failure*). Ante caídas de hardware, mantenimiento programado o pérdida temporal de red, es indispensable garantizar la **alta disponibilidad**, la **tolerancia a fallos** y la **consistencia de los datos**.

Neo4j Enterprise permite desplegar una arquitectura distribuida en **clúster autónomo** basada en el protocolo de consenso **Raft**. El propósito de esta práctica es desplegar y verificar un clúster de tres instancias en contenedores Docker (`neo4j-1`, `neo4j-2` y `neo4j-3`), crear una base de datos replicada (`pruebacluster`), provocar deliberadamente la caída del nodo líder (`neo4j-1`), comprobar la reelección automática de un nuevo líder (`neo4j-2`) para mantener la continuidad de escritura, y finalmente reincorporar el nodo caído para confirmar la replicación automática de las transacciones ocurridas durante su ausencia.

---

## Arquitectura y Conceptos de Clúster en Neo4j

Un clúster de Neo4j coordina múltiples servidores que alojan copias completas de las bases de datos y se sincronizan mediante consenso Raft:

1. **Servidores Primarios (*Primary*):** Participan activamente en el consenso Raft, votan en las elecciones de líder y almacenan una réplica completa de los datos. Un clúster mínimo tolerante a una falla requiere al menos **3 servidores** para mantener quórum ($\lfloor N/2 \rfloor + 1 = 2$).
2. **Líder / Escritor (`writer: TRUE`):** Para cada base de datos, un único servidor primario actúa como líder en un momento dado. Todas las transacciones de escritura son coordinadas por este nodo y replicadas hacia el resto antes de confirmarse.
3. **Seguidores (`writer: FALSE`):** Mantienen sus registros sincronizados con el líder, atienden consultas de lectura y permanecen listos para asumir el liderazgo mediante votación si el líder actual deja de responder.
4. **Enrutamiento (`neo4j://` vs `bolt://`):** El protocolo `neo4j://` enruta automáticamente las consultas de escritura al líder vigente del clúster, mientras que `bolt://` establece una conexión directa con una instancia específica (útil para auditar localmente que una réplica específica recibió los datos).

---

## Entorno de Trabajo

- **Infraestructura:** Clúster de 3 nodos ejecutándose en contenedores Docker:
  - **Instancia 1 (`neo4j-1`):** Dirección interna `neo4j-1:7687`, Browser en `http://localhost:7475/browser/` (`neo4j://localhost:7688` / `bolt://localhost:7688`).
  - **Instancia 2 (`neo4j-2`):** Dirección interna `neo4j-2:7687`, Browser en `http://localhost:7476/browser/` (`neo4j://localhost:7689`).
  - **Instancia 3 (`neo4j-3`):** Dirección interna `neo4j-3:7687`.
- **Cliente:** Neo4j Browser.
- **Usuario Administrativo:** `neo4j`.
- **Base de datos de prueba:** `pruebacluster`.

---

## Paso 1: Verificación de los Servidores del Clúster

Una vez levantados los tres contenedores Docker e iniciada la sesión en Neo4j Browser desde la instancia 1 (`neo4j://localhost:7688`), se consultó el catálogo de servidores registrados en el clúster para comprobar que todos se descubrieron y habilitaron correctamente:

```cypher
SHOW SERVERS;
```

![Listado de Servidores en la Instancia 1](../Imagenes/Neo4j_P3/listado_de_servidores_en_la_estancia_1.png)

*Figura 1: Consulta `SHOW SERVERS;` desde la instancia 1, confirmando los 3 servidores (`neo4j-1:7687`, `neo4j-2:7687` y `neo4j-3:7687`) en estado `Enabled` y salud `Available`.*

Los identificadores únicos (UUID) y direcciones asignadas al clúster fueron:
- `463140b8-8cfe-438a-852a-e3cff4bd322c` $\rightarrow$ `neo4j-1:7687`
- `26300b5c-1c51-4e92-bf9a-0b2d293cfec0` $\rightarrow$ `neo4j-2:7687`
- `faa184e1-2f44-422c-a31a-c28d755c6714` $\rightarrow$ `neo4j-3:7687`

---

## Paso 2: Inspección de Bases de Datos y Topología del Clúster

Posteriormente se creó la base de datos `pruebacluster` y se ejecutó `SHOW DATABASES;` para observar cómo el clúster distribuyó el rol `primary` y asignó el liderazgo de escritura (`writer`) para cada base de datos (`neo4j`, `pruebacluster` y `system`):

```cypher
SHOW DATABASES;
```

![Listado de Bases de Datos](../Imagenes/Neo4j_P3/listado_de_bases_de_datos.png)

*Figura 2: Estado de las bases de datos en los 3 servidores; para `pruebacluster`, `neo4j-1:7687` funge como líder (`writer: TRUE`) y todas las réplicas se encuentran `online`.*

Se verifica que la base de datos `pruebacluster` está replicada en modo `primary` en las tres instancias:
- `neo4j-1:7687` $\rightarrow$ `writer: TRUE` (Líder), `currentStatus: "online"`
- `neo4j-2:7687` $\rightarrow$ `writer: FALSE` (Seguidor), `currentStatus: "online"`
- `neo4j-3:7687` $\rightarrow$ `writer: FALSE` (Seguidor), `currentStatus: "online"`

---

## Paso 3: Creación y Consulta de un Nodo Inicial

Cambiando el contexto a la base de datos `pruebacluster` en la instancia 1 (`neo4j://localhost:7688`), se insertó un primer nodo de prueba con la etiqueta `:TestCluster` para registrar una marca de tiempo previa a la simulación de falla, y se consultó el grafo resultante:

```cypher
CREATE (:TestCluster {mensaje: "Dato antes de la caída", timestamp: datetime()});
```

```cypher
MATCH (n:TestCluster) RETURN n LIMIT 25;
```

![Creación y Muestra de un Nodo](../Imagenes/Neo4j_P3/creacion_y_muestra_de_un_nodo.png)

*Figura 3: Inserción y visualización del primer nodo `:TestCluster` en la base de datos `pruebacluster` antes de la caída de `neo4j-1`.*

**Resultado:** Se creó 1 nodo con las propiedades `mensaje: "Dato antes de la caída"` y `timestamp: 2026-12-02T16:09:37.888000000Z`, el cual quedó replicado de forma síncrona por consenso en el clúster.

---

## Paso 4: Simulación de Falla en la Instancia Líder (`neo4j-1`)

### 4.1 Detención del Contenedor `neo4j-1`

Para simular la caída inesperada del servidor que ostenta el liderazgo de escritura de `pruebacluster`, se detuvo el contenedor Docker correspondiente a `neo4j-1` desde la terminal:

```bash
sudo docker stop neo4j-1
```

![Instancia 1 Detenida](../Imagenes/Neo4j_P3/instancia1_detenida.png)

*Figura 4: Detención manual del contenedor `neo4j-1` mediante `docker stop`.*

### 4.2 Reelección de Líder (`neo4j-2`) y Estado del Clúster

Al quedar inaccesible la instancia 1, se accedió a Neo4j Browser a través de la instancia 2 (`http://localhost:7476/browser/`, conectada a `neo4j://localhost:7689`) y se consultó nuevamente el estado de las bases de datos:

```cypher
SHOW DATABASES;
```

![Instancia 2 se Vuelve el Líder](../Imagenes/Neo4j_P3/instancia2_se_vuelve_el_leader.png)

*Figura 5: Reelección automática del líder en `pruebacluster`; `neo4j-2:7687` asume como `writer: TRUE` mientras el nodo caído aparece con estado `unknown` (`Server is unavailable`).*

**Análisis del comportamiento del clúster:**
- Como permanecen activos 2 de los 3 servidores (`neo4j-2` y `neo4j-3`), el clúster conserva el **quórum** requerido por Raft.
- La instancia caída figura con `address: null`, `currentStatus: "unknown"` y `statusMessage: "Server is unavailable"`.
- El algoritmo de consenso eligió automáticamente a `neo4j-2:7687` como nuevo líder (`writer: TRUE`) para `pruebacluster`, y el panel lateral izquierdo confirma que el nodo creado previamente sigue disponible (`Nodes (1) TestCluster`).

---

## Paso 5: Operación y Escritura con la Instancia 1 Apagada

Para demostrar que el clúster mantiene su disponibilidad tanto de lectura como de escritura aun con una instancia fuera de línea, se ejecutó desde `neo4j://localhost:7689` la creación de un segundo nodo y posteriormente se consultaron todos los nodos `:TestCluster`:

```cypher
CREATE (:TestCluster {mensaje: "Dato creado con neo4j-1 apagado", timestamp: datetime()});
```

```cypher
MATCH (n:TestCluster) RETURN n LIMIT 25;
```

![Creación de un Nodo con Instancia 1 Apagada](../Imagenes/Neo4j_P3/creacion_de_un_nodo_con_instancia1_apagada.png)

*Figura 6: Inserción exitosa de un segundo nodo mientras `neo4j-1` permanece apagado; ambos nodos aparecen en `pruebacluster`.*

**Resultado:** La escritura se completó satisfactoriamente (`Created 1 node, set 2 properties, added 1 label`), generando el nodo con `mensaje: "Dato creado con neo4j-1 apagado"` y `timestamp: 2026-12-02T16:14:55.004000000Z`. El conteo total en `pruebacluster` asciende a 2 nodos.

---

## Paso 6: Recuperación de la Instancia y Replicación Automática

### 6.1 Reincorporación de `neo4j-1` al Clúster

Tras volver a iniciar el contenedor `neo4j-1`, se estableció conexión directa con dicha instancia mediante `bolt://localhost:7688` en `http://localhost:7475/browser/` y se inspeccionó el estado del clúster:

```cypher
SHOW DATABASES;
```

![Instancia 1 Vuelve a Estar Encendida](../Imagenes/Neo4j_P3/instancia1_vuelve_a_estar_encendida.png)

*Figura 7: Reincorporación de `neo4j-1:7687` con estado `online` como seguidor (`writer: FALSE`), conservando `neo4j-2:7687` el liderazgo de `pruebacluster`.*

Se observa que `neo4j-1:7687` vuelve a estar `online` de forma automática y asume el rol de seguidor (`writer: FALSE`), sin interrumpir el liderazgo vigente de `neo4j-2:7687` (`writer: TRUE`).

### 6.2 Verificación de Replicación del Nodo en `neo4j-1`

Finalmente, conectados directamente a la instancia 1 (`bolt://localhost:7688`, evitando el enrutamiento hacia otros nodos del clúster) en la base de datos `pruebacluster`, se consultaron los nodos existentes para comprobar la sincronización de transacciones:

```cypher
MATCH (n:TestCluster) RETURN n;
```

![El Nodo Creado se Replicó](../Imagenes/Neo4j_P3/el_nodo_creado_se_replico.png)

*Figura 8: Consulta directa sobre `neo4j-1` (`bolt://localhost:7688`) mostrando los 2 nodos `:TestCluster`, validando la replicación automática del registro creado durante su desconexión.*

**Resultado:** La instancia `neo4j-1` recibió y aplicó el registro de transacciones pendiente desde el líder (`neo4j-2`), mostrando exactamente los 2 nodos (`"Dato antes de la caída"` y `"Dato creado con neo4j-1 apagado"`).

---

## Matriz Resumen de Estados y Roles del Clúster

La siguiente tabla resume la evolución de roles y disponibilidad en la base de datos `pruebacluster` a lo largo de la práctica:

| Fase de la Práctica | `neo4j-1:7687` | `neo4j-2:7687` | `neo4j-3:7687` | Nodos en `pruebacluster` | Disponibilidad de Escritura |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Estado Inicial** | `online` (**Líder**) | `online` (Seguidor) | `online` (Seguidor) | 1 | **Activa** (`neo4j-1`) |
| **Falla de `neo4j-1`** | `unknown` (*Unavailable*) | `online` (**Nuevo Líder**) | `online` (Seguidor) | 2 | **Activa** (`neo4j-2`) |
| **Recuperación de `neo4j-1`** | `online` (Seguidor) | `online` (**Líder**) | `online` (Seguidor) | 2 (Replicados) | **Activa** (`neo4j-2`) |

---

## Conclusiones

1. **Alta Disponibilidad y Tolerancia a Fallos:** La arquitectura en clúster de 3 nodos con consenso Raft demostró que la pérdida del nodo líder (`neo4j-1`) no detiene la operación del sistema; al mantenerse el quórum con los 2 nodos restantes, el clúster eligió automáticamente a `neo4j-2` como nuevo líder y permitió continuar realizando operaciones de escritura.
2. **Recuperación y Consistencia Automática:** Al reiniciar `neo4j-1`, la instancia se reintegró al clúster sin intervención manual sobre los datos y replicó automáticamente el nodo creado durante su periodo de inactividad, garantizando la consistencia eventual de la réplica local.
3. **Importancia del Protocolo de Conexión:** La diferenciación entre `neo4j://` (enrutamiento inteligente hacia el líder y seguidores disponibles) y `bolt://` (conexión directa a una instancia específica) resultó clave tanto para operar de manera transparente durante la falla como para verificar localmente que `neo4j-1` completó su sincronización.
