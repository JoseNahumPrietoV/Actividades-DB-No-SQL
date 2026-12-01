---
alumno: JONATHAN JIMÉNEZ CRUZ – 21021161.
profesor: JOSÉ NAHUM PRIETO VELAZQUEZ.
materia: BASE DE DATOS NO SQL.
ciclo: AGOSTO-DICIEMBRE-26.
practica: PRÁCTICA 3 (UNIDAD 3)
titulo: IMPLEMENTACIÓN DE UN CLÚSTER NEO4J ENTERPRISE | UTILIZANDO PODMAN.
---

<!--
Para regenerar el Word y el PDF (desde la carpeta Plantilla):
    python generar_reporte.py "../Unidad3/Práctica 3 - recursos/Práctica 3 BDNOSQL.md" -o "../Unidad3/Práctica 3 BDNOSQL.docx"
-->

# INTRODUCCIÓN

Una base de datos que corre en un solo servidor tiene un punto débil: si ese servidor se apaga, se descompone o se reinicia, nadie puede usar la información hasta que vuelva. Para sistemas que deben estar disponibles todo el tiempo, como el control escolar de una universidad, la solución es un clúster: varios servidores que guardan una copia de los mismos datos y se coordinan entre sí, de modo que si uno falla los demás siguen atendiendo.

En esta práctica se armó un clúster de Neo4j Enterprise con tres nodos, cada uno en su propio contenedor de Podman y conectados por una red privada. Sobre el clúster se creó la base de datos `universidad`, se insertaron alumnos y se comprobó que la información se copia en los tres nodos. Después se simularon fallas apagando nodos, para ver si el servicio seguía funcionando, cuánto tardaba en recuperarse y qué pasaba con los datos.

===

## Objetivo general

Implementar un clúster de Neo4j Enterprise compuesto por tres nodos utilizando contenedores Podman, para comprender la alta disponibilidad, la replicación, el consenso Raft y la recuperación automática ante fallos.

## Objetivos específicos

- Preparar la red privada y los volúmenes persistentes del clúster.

- Desplegar tres nodos de Neo4j Enterprise que formen un solo clúster.

- Crear la base de datos `universidad`, insertar información y comprobar que se replica en los tres nodos.

- Administrar los contenedores: consumo de recursos, registros y configuración.

- Simular la caída de un nodo y de dos nodos, y analizar la disponibilidad y la recuperación del servicio.

## Arquitectura

El clúster tiene tres servidores primarios. Cada base de datos tiene en todo momento un **líder**, el único que acepta escrituras, y los otros dos son **seguidores** que reciben una copia de cada cambio. Los nodos se ponen de acuerdo con el protocolo de consenso **Raft**: una escritura solo se confirma cuando la mayoría de los nodos (2 de 3) la tiene guardada, y si el líder falla, los nodos que quedan eligen a uno nuevo entre ellos.

| Nodo | Contenedor | Puertos publicados | Volumen de datos |
|---|---|---|---|
| Primario 1 | `neo4j-1` | 7474 (navegador) y 7687 (Bolt) | `neo4j-1-data` |
| Primario 2 | `neo4j-2` | ninguno (solo red interna) | `neo4j-2-data` |
| Primario 3 | `neo4j-3` | ninguno (solo red interna) | `neo4j-3-data` |

Los tres contenedores están conectados a la red `neo4j-cluster`, donde se encuentran entre sí por su nombre.

## Entorno de trabajo y adaptaciones

La guía está escrita para ejecutarse directamente en Debian 13. En este equipo los comandos se escriben en PowerShell de Windows, y el comando `podman` se conecta por SSH al Podman del servidor Linux, donde corren los contenedores. Por eso se hicieron algunos ajustes, que se explican en cada parte:

- La Parte 1 (instalar Podman con `apt`) no fue necesaria, porque Podman ya estaba instalado en el servidor y en Windows.
- Los volúmenes se crearon como volúmenes con nombre de Podman en lugar de carpetas `~/neo4j-cluster/...`, porque las rutas `~` de Windows no existen en el servidor Linux.
- Se usó la imagen `neo4j:5.26-enterprise`, que ya estaba descargada (es la versión de soporte extendido de Neo4j 5).
- En este equipo ya existían contenedores `neo4j-1`, `neo4j-2` y `neo4j-3` de un intento anterior. Se renombraron a `neo4j-N-anterior` para conservarlos con sus datos y usar los nombres de la guía.
- Se agregaron las opciones de clúster de Neo4j, porque con los comandos de la guía tal como están, cada contenedor arranca como un servidor independiente y no se forma un clúster (se explica en la Parte 4).

Todos los comandos se ejecutaron en la carpeta `C:\nosql\u3p3`.

1 .- Verificar Podman.

- El cliente de Podman en Windows es la versión 5.8.10 y el servidor es la 6.1.4. El servidor Linux tiene 8 CPU y 16 GB de RAM, más que los 4 CPU y 8 GB mínimos que pide la guía.
- La conexión `linux` es la predeterminada, así que todos los contenedores se crean en el servidor.

![Versión de Podman y datos del servidor.](capturas/01_podman.png){ancho=6}

2 .- Red y volúmenes persistentes.

- La red privada `neo4j-cluster` ya existía, del intento anterior, así que se reutilizó: es de tipo *bridge*, usa la subred `10.89.2.0/24` y tiene DNS activado, que es lo que permite que los nodos se encuentren por nombre (`neo4j-1`, `neo4j-2`, `neo4j-3`).
- Creamos un volumen persistente para los datos de cada nodo. Así, si un contenedor se borra o se vuelve a crear, la información de la base de datos se conserva.

![Red del clúster y volúmenes persistentes (Evidencia 2).](capturas/02_red_volumenes.png){ancho=6}

3 .- Desplegar los tres nodos.

- La guía crea cada nodo solo con la licencia, la contraseña y el volumen. Con eso Neo4j arranca en modo de un solo servidor: los tres contenedores funcionarían, pero cada uno con sus propios datos, sin replicación ni elección de líder. Para que formen un clúster se agregaron estas opciones a cada nodo:

| Variable | Valor | Para qué sirve |
|---|---|---|
| `--hostname` y `NEO4J_server_default__advertised__address` | `neo4j-N` | Nombre con el que cada nodo se anuncia ante los demás. |
| `NEO4J_dbms_cluster_discovery_v2_endpoints` | `neo4j-1:6000,neo4j-2:6000,neo4j-3:6000` | Lista de miembros del clúster, para que se encuentren al arrancar. |
| `NEO4J_dbms_cluster_discovery_version` | `V2_ONLY` | Versión del servicio de descubrimiento que usa Neo4j 5.26. |
| `NEO4J_initial_dbms_default__primaries__count` | `3` | Cada base de datos nueva tendrá una copia en los 3 primarios. |
| `NEO4J_server_memory_heap_max__size` / `pagecache_size` | `512m` / `256m` | Limita la memoria de cada nodo para que los tres quepan en el servidor. |

- Se usó `NEO4J_ACCEPT_LICENSE_AGREEMENT=eval` en lugar de `yes`, porque `eval` corresponde a la licencia de evaluación, que es la adecuada para una práctica escolar; `yes` significa aceptar la licencia comercial.
- Solo el primer nodo publica los puertos 7474 y 7687 hacia fuera, igual que en la guía. El comando del primer nodo quedó así (los otros dos son iguales, sin `-p` y con su número):

```
podman run -d --name neo4j-1 --hostname neo4j-1 --network neo4j-cluster -p 7474:7474 -p 7687:7687
  -e NEO4J_ACCEPT_LICENSE_AGREEMENT=eval -e NEO4J_AUTH=neo4j/password123
  -e NEO4J_server_memory_heap_max__size=512m -e NEO4J_server_memory_pagecache_size=256m
  -e NEO4J_server_default__advertised__address=neo4j-1
  -e NEO4J_initial_dbms_default__primaries__count=3
  -e NEO4J_dbms_cluster_discovery_version=V2_ONLY
  -e NEO4J_dbms_cluster_discovery_v2_endpoints=neo4j-1:6000,neo4j-2:6000,neo4j-3:6000
  -v neo4j-1-data:/data docker.io/library/neo4j:5.26-enterprise
```

![Creación de los tres nodos del clúster.](capturas/03_nodos.png){ancho=6}

- A los 23 segundos el clúster ya estaba formado. `podman ps` muestra los tres contenedores encendidos (Evidencia 1), `SHOW SERVERS` muestra los tres servidores como *Enabled* y *Available*, y `SHOW DATABASES` muestra que las bases `neo4j` y `system` tienen una copia en cada nodo: en cada una, un nodo es el líder (`writer = TRUE`) y los otros dos son seguidores.
- La columna *Up 2 hours* de `podman ps` no es real: se debe a una diferencia entre el reloj del servidor Linux y el de Windows.

![Contenedores encendidos, servidores del clúster y bases de datos (Evidencia 1).](capturas/04_cluster_formado.png){ancho=6}

4 .- Acceso al navegador.

- Neo4j Browser queda disponible en `http://172.22.0.1:7474`, que es la dirección del servidor Linux vista desde Windows (en la guía es `localhost`). Al consultar esa dirección, Neo4j responde con su información de conexión: versión **5.26.33**, edición **enterprise**, y una dirección `neo4j://` de enrutamiento de clúster. La página del navegador responde con el código 200 (correcta).
- Las demás partes se hicieron con `cypher-shell`, la consola de comandos de Neo4j, para poder ejecutar las mismas consultas en cada nodo por separado y comparar los resultados.

![Información del servidor y respuesta de Neo4j Browser.](capturas/05_navegador.png){ancho=6}

5 .- Crear la base de datos.

- Desde la base `system` ejecutamos `CREATE DATABASE universidad WAIT`. La opción `WAIT` hace que el comando espere a que la base esté lista en todos los nodos: los tres responden *caught up* (al día).
- `SHOW DATABASES` muestra la base `universidad` en línea en los 3 nodos, con `neo4j-1` como líder (Evidencia 3).

![Creación de la base universidad en los tres nodos (Evidencia 3).](capturas/06_base_universidad.png){ancho=6}

6 .- Insertar y consultar información.

- Insertamos los alumnos *Juan Perez* (1001) y *Maria Lopez* (1002) a través de `neo4j-1` y los consultamos con `MATCH (a:Alumno) RETURN a` (Evidencias 4 y 5).
- Para comprobar la replicación, hicimos la misma consulta conectándonos directamente a `neo4j-2` y a `neo4j-3` (con `bolt://localhost`, que no redirige a otro nodo). Los dos ya tienen a los alumnos, aunque nunca se insertaron ahí.

![Inserción en un nodo y lectura en los otros dos (Evidencias 4 y 5).](capturas/07_insertar_consultar.png){ancho=6}

7 .- Administración de contenedores.

- `podman stats` muestra el consumo de cada nodo (Actividad 2). `podman logs` muestra el final del registro de `neo4j-1`, donde se ve que se conectó por Raft (puerto 7000) con `neo4j-2` y `neo4j-3`. `podman inspect` muestra la configuración: imagen, dirección IP en la red del clúster (`10.89.2.2`) y volúmenes montados.

![Estadísticas, registros y configuración de los contenedores.](capturas/08_administracion.png){ancho=6}

- Los valores registrados fueron:

| Nodo | CPU | Memoria | Red (recibido / enviado) |
|---|---|---|---|
| neo4j-1 | 82.66 % | 533.2 MB (3.24 %) | 306.4 kB / 3.21 MB |
| neo4j-2 | 50.11 % | 534.1 MB (3.25 %) | 1.736 MB / 274.2 kB |
| neo4j-3 | 51.82 % | 582.4 MB (3.54 %) | 1.73 MB / 281 kB |

- La CPU está alta porque los nodos acababan de arrancar y de crear la base de datos; en reposo baja. La red confirma cómo trabaja el clúster: `neo4j-1`, que era el líder de `universidad`, **envió** 3.21 MB (las copias de los cambios para los seguidores), mientras que `neo4j-2` y `neo4j-3` **recibieron** cerca de 1.7 MB cada uno. Cada nodo usa alrededor de 530 a 580 MB de memoria, dentro del límite configurado.

8 .- Simulación de fallo.

- Detuvimos `neo4j-1`, que era el líder de `universidad`, con `podman stop neo4j-1` (Evidencia 6). `podman ps` ya solo muestra a `neo4j-2` y `neo4j-3`.
- Esperamos a que hubiera un nuevo líder: `neo4j-3` pasó a ser el líder (`writer = TRUE`) y `neo4j-1` aparece con estado *unknown*.
- Con el nodo caído insertamos al alumno *Pedro* (1003) a través de `neo4j-2`, y al consultar en `neo4j-3` aparecen los tres alumnos.

![Caída del líder, elección de uno nuevo y escritura con un nodo apagado (Evidencia 6).](capturas/09_fallo_nodo.png){ancho=6}

- Respondiendo las preguntas de la guía: **el clúster sigue funcionando**, porque los dos nodos que quedan son mayoría (2 de 3) y pueden elegir líder y confirmar escrituras. **Los datos permanecen disponibles**, porque cada nodo tiene una copia completa. La **redundancia** permite que una falla, un mantenimiento o un reinicio de un servidor no deje sin servicio a los usuarios, y que no se pierda información.

9 .- Recuperación.

- Volvimos a encender `neo4j-1` con `podman start neo4j-1` (Evidencia 7) y esperamos a que aceptara conexiones. En su registro aparece el mensaje *Started*.
- Al consultar directamente `neo4j-1`, ya tiene a *Pedro*, aunque estaba apagado cuando se insertó: al regresar, el nodo pidió al líder los cambios que se perdió y se puso al día solo. Los tres nodos aparecen en línea, con `neo4j-1` como seguidor y `neo4j-3` como líder.

![Recuperación del nodo y sincronización automática (Evidencia 7).](capturas/10_recuperacion.png){ancho=6}

## Actividades de análisis

**Actividad 1. SHOW DATABASES**

- En `neo4j-1` ejecutamos `SHOW DATABASES` con `cypher-shell`. El resultado tiene 9 filas: las 3 bases (`neo4j`, `system` y `universidad`) por cada uno de los 3 nodos. Todas son de tipo *standard* (o *system*), con acceso *read-write*, rol *primary* y estado *online*. Cada base tiene un solo líder, y no tiene que ser el mismo nodo para todas: en ese momento `neo4j-2` era líder de `neo4j` y `system`, y `neo4j-3` de `universidad`. `neo4j` es la base predeterminada (`default = TRUE`).

![Resultado completo de SHOW DATABASES en el clúster.](capturas/11_actividad1_show_databases.png){ancho=6.5}

**Actividad 2. Estadísticas del contenedor**

- Se registró CPU, memoria y uso de red de cada nodo con `podman stats` (ver la tabla de la Parte 7).

**Actividad 3. Impacto de apagar un nodo durante las consultas**

- Para medirlo se escribió el script `prueba_consultas.ps1`. El script busca cuál nodo es el líder de `universidad`, envía 16 consultas seguidas desde otro nodo (cada una escribe un nodo `:Prueba` y cuenta a los alumnos) y, a los 6 segundos de empezar, apaga al líder con `podman stop`. Para cada consulta muestra la hora, si funcionó y cuánto tardó.
- El líder era `neo4j-3`. **Las 16 consultas funcionaron, ninguna falló.** Las normales tardaron entre 4 y 6 segundos (la mayor parte es el arranque de `cypher-shell` y la conexión por SSH, no la consulta). La consulta 5, enviada justo cuando se estaba apagando el líder, tardó **34 segundos**: el controlador de Neo4j esperó y reintentó hasta que los otros dos nodos detectaron la falla y eligieron un nuevo líder. Después todo volvió a tiempos normales.
- `podman stop` tardó 12 segundos en apagar al líder: espera 10 segundos a que Neo4j se cierre solo y, si no termina, lo fuerza. Esto simula bien una caída real, porque el nodo no avisa a los demás antes de desaparecer.
- Conclusión: para el usuario, apagar un nodo **no provoca errores**, sino una **pausa de unos 30 segundos** en las escrituras mientras se elige un nuevo líder. Ese es el tiempo de recuperación (RTO) medido en esta práctica. Las lecturas en los seguidores no se interrumpen.

![Consultas durante la caída del líder: todas correctas, una con 34 s de espera.](capturas/12_actividad3_consultas.png){ancho=6}

- Al terminar encendimos el nodo apagado, borramos los 16 nodos `:Prueba` y comprobamos que los tres nodos volvían a estar en línea.

![Restauración del nodo y limpieza de los datos de prueba.](capturas/13_actividad3_restauracion.png){ancho=6}

**Prueba adicional: dos nodos caídos al mismo tiempo**

- Para responder la pregunta 6 de la guía se apagaron `neo4j-2` y `neo4j-3` a la vez, dejando solo a `neo4j-1`.
- La **lectura** directa en `neo4j-1` sigue funcionando (3 alumnos), porque el nodo conserva su copia de los datos. Pero la **escritura** de la alumna *Ana* falla con **No Leader Found**: un nodo solo es 1 de 3, no es mayoría, así que no puede ser líder ni confirmar cambios. Raft lo hace así para evitar que dos partes del clúster acepten cambios distintos al mismo tiempo.

![Con dos nodos caídos se puede leer, pero no escribir.](capturas/14_dos_nodos_caidos.png){ancho=6}

- Al volver a encender los dos nodos, el clúster recuperó la mayoría y la escritura de *Ana* funcionó. Pero al consultar, *Ana* aparece **dos veces**.
- La explicación está en cómo funciona Raft: cuando se apagaron los otros nodos, `neo4j-1` todavía era líder y alcanzó a guardar la primera escritura de *Ana* en su registro, pero no pudo confirmarla porque no tenía mayoría, y por eso el cliente recibió un error. Cuando los otros nodos regresaron, esa escritura pendiente se replicó y se confirmó, y luego se sumó el segundo intento. Es decir, **un error en el cliente durante una falla no garantiza que la escritura no se haya hecho**.

![Recuperación de los dos nodos: la alumna Ana quedó duplicada.](capturas/15_dos_nodos_recuperacion.png){ancho=6}

- Para corregirlo borramos el duplicado y creamos una **restricción de unicidad** sobre `matricula`. Al repetir la inserción de *Ana*, Neo4j ya la rechaza porque esa matrícula existe. Con esta restricción (o usando `MERGE` en lugar de `CREATE`), reintentar una escritura después de una falla ya no puede duplicar datos. Al final quedan los 4 alumnos correctos.

![Eliminación del duplicado y restricción de unicidad sobre la matrícula.](capturas/16_duplicado_restriccion.png){ancho=6}

**Estado final**

- Al terminar detuvimos el clúster de forma ordenada con `podman stop -t 60`, que le da hasta 60 segundos a Neo4j para cerrarse. Los tres nodos terminaron con código 0 (cierre limpio). Los contenedores y sus volúmenes se conservan, por lo que el clúster se puede volver a encender con `podman start` sin perder datos. Los contenedores del intento anterior (`neo4j-N-anterior`) quedaron intactos.

![Clúster detenido de forma ordenada; contenedores y volúmenes conservados.](capturas/17_detener_cluster.png){ancho=6}

## Preguntas de reflexión

**1. ¿Qué ventajas ofrece Podman frente a máquinas virtuales?**

Un contenedor comparte el núcleo del sistema operativo del servidor en lugar de cargar un sistema operativo completo, así que arranca en segundos y usa mucha menos memoria y disco. En esta práctica, los tres nodos de Neo4j se crearon y formaron el clúster en menos de un minuto, usando alrededor de 550 MB cada uno; con tres máquinas virtuales habría que instalar y mantener tres sistemas operativos. Además, Podman no necesita un servicio corriendo como administrador y puede ejecutar los contenedores con un usuario normal (*rootless*), como se hizo aquí, lo que es más seguro.

**2. ¿Por qué es importante la persistencia mediante volúmenes?**

Lo que se guarda dentro de un contenedor se pierde cuando el contenedor se borra. Al guardar la carpeta `/data` de cada nodo en un volumen, la base de datos sobrevive aunque el contenedor se elimine, se vuelva a crear o se actualice a una imagen nueva. En un clúster, además, el volumen permite que un nodo que se reinicia conserve sus datos y solo tenga que descargar los cambios que se perdió, en lugar de copiar toda la base desde otro nodo.

**3. ¿Cómo mejora la disponibilidad el uso de múltiples nodos?**

Con un solo servidor, cualquier falla deja sin servicio a todos. Con tres nodos que tienen una copia de los datos, el clúster soporta la caída de uno: en la práctica, al apagar al líder los otros dos eligieron uno nuevo, siguieron aceptando escrituras y lecturas, y el nodo apagado se puso al día solo al regresar. El servicio solo tuvo una pausa de unos 30 segundos en las escrituras.

**4. ¿Qué es el protocolo Raft?**

Es un algoritmo de consenso que permite que varios servidores se pongan de acuerdo sobre el orden de los cambios, aunque algunos fallen. Uno de ellos es el líder: recibe las escrituras, las agrega a su registro y las envía a los seguidores. Un cambio se confirma solo cuando la mayoría lo tiene guardado. Si los seguidores dejan de recibir señales del líder durante un tiempo, inician una elección y votan por un nuevo líder, que debe tener el registro más actualizado. Neo4j usa Raft en el puerto 7000, como se ve en los registros de la Parte 7.

**5. ¿Cuál es la diferencia entre escalabilidad vertical y horizontal?**

La escalabilidad vertical consiste en hacer más potente un mismo servidor (más CPU, memoria o disco); es sencilla, pero tiene un límite físico y el servidor sigue siendo un punto único de falla. La escalabilidad horizontal consiste en agregar más servidores que trabajan juntos, como los nodos de este clúster; cuesta más coordinarlos, pero permite repartir la carga (por ejemplo, las lecturas entre los seguidores) y tolerar fallas. En Neo4j se puede crecer horizontalmente agregando más primarios o nodos secundarios de solo lectura.

**6. ¿Qué sucede si dos nodos dejan de funcionar simultáneamente?**

Se comprobó en la prueba adicional: el nodo que queda es 1 de 3 y no forma mayoría, así que no puede haber líder. Las lecturas sobre su copia local siguen funcionando, pero las escrituras fallan con *No Leader Found* hasta que regrese al menos otro nodo. Además se observó que una escritura que falló durante la caída se confirmó después, al regresar los nodos, y dejó un dato duplicado; por eso conviene usar restricciones de unicidad o `MERGE` al reintentar escrituras. Para tolerar dos fallas al mismo tiempo se necesitarían 5 primarios, porque la mayoría de 5 es 3.

# CONCLUSIÓN

**Escalabilidad.** El clúster se armó agregando servidores iguales, cada uno en su contenedor, y Neo4j se encargó de repartir las copias de cada base de datos y de elegir un líder por base. Crecer horizontalmente es cuestión de agregar más nodos a la lista de descubrimiento, aunque el número de primarios conviene que sea impar (3, 5, 7) para que siempre pueda haber mayoría.

**Disponibilidad.** Al apagar el líder, los otros dos nodos eligieron uno nuevo y el servicio siguió funcionando: ninguna consulta falló, solo hubo una espera de unos 30 segundos en las escrituras. Con dos nodos caídos se pudo seguir leyendo, pero no escribir, que es el comportamiento correcto para proteger la consistencia de los datos.

**Persistencia.** Los volúmenes con nombre conservaron los datos de cada nodo a través de apagados, caídas forzadas y reinicios. Al terminar, los contenedores se detuvieron y los datos siguen guardados en sus volúmenes.

**Recuperación.** Los nodos que se apagaron se pusieron al día solos al volver, sin intervención manual. La prueba con dos nodos caídos dejó una lección importante: durante una falla, una escritura puede reportar error y aun así confirmarse después, así que las aplicaciones deben diseñarse para que reintentar no duplique datos.

**Administración de contenedores.** Con `podman ps`, `stats`, `logs` e `inspect` se pudo vigilar el estado, el consumo y la configuración de cada nodo, y con `stop` y `start` se simularon fallas de forma controlada. También se vio que conviene detener las bases de datos dando tiempo suficiente (`podman stop -t 60`) para que se cierren de forma limpia.
