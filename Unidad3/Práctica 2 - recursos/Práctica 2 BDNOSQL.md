---
alumno: JONATHAN JIMÉNEZ CRUZ – 21021161.
profesor: JOSÉ NAHUM PRIETO VELAZQUEZ.
materia: BASE DE DATOS NO SQL.
ciclo: AGOSTO-DICIEMBRE-26.
practica: PRÁCTICA 2 (UNIDAD 3)
titulo: ROLES Y CONTROL DE ACCESO BASADO EN ROLES | (RBAC) EN NEO4J.
---

<!--
Para regenerar el Word y el PDF (desde la carpeta Plantilla):
    python generar_reporte.py "../Unidad3/Práctica 2 - recursos/Práctica 2 BDNOSQL.md" -o "../Unidad3/Práctica 2 BDNOSQL.docx"
-->

# INTRODUCCIÓN

Cuando varias personas usan la misma base de datos, no todas deberían poder hacer lo mismo: alguien que solo consulta información no debería poder borrarla, y un usuario que captura datos no debería poder cambiar la estructura de la base ni ver quién más tiene acceso. Para esto se usa el control de acceso basado en roles, conocido como RBAC (*Role-Based Access Control*). En lugar de dar permisos a cada usuario uno por uno, se definen roles con un conjunto de permisos y a cada usuario se le asigna un rol.

En esta práctica se revisó cómo maneja esto Neo4j. Primero se comprobó que la edición Community, la que se ha usado en la unidad, no tiene roles. Después se levantó la edición Enterprise en otro contenedor de Podman, se revisaron sus roles integrados, se crearon tres usuarios con roles distintos y se comprobó qué puede y qué no puede hacer cada uno.

===

## Objetivo general

Comprobar el funcionamiento del control de acceso basado en roles de Neo4j Enterprise, asignando roles integrados a distintos usuarios y validando los permisos de cada uno.

## Objetivos específicos

- Verificar que la edición Community de Neo4j no admite la administración de roles.

- Levantar Neo4j Enterprise en un contenedor de Podman.

- Revisar los roles integrados y los privilegios de `reader`, `editor` y `publisher`.

- Cargar un grafo pequeño de películas y personas.

- Crear tres usuarios, uno con cada rol, y probar con cada uno lectura, escritura, creación de etiquetas nuevas, creación de índices y administración de usuarios.

## Entorno de trabajo

Igual que en la práctica anterior, el comando `podman` de Windows se conecta por SSH al Podman de Linux, donde corren los contenedores. Todos los comandos se ejecutaron desde PowerShell en la carpeta `C:\nosql\u3p2`, donde se guardaron los archivos `datos.cypher` y `usuarios.cypher`.

1 .- La edición Community no tiene roles.

- El contenedor `neo4j` de la unidad ya existía, creado con el archivo `compose.yml` del repositorio (Neo4j 5 Community, usuario `neo4j` con contraseña `password` y los volúmenes de datos y registros). Por eso, en lugar de crearlo con `podman run`, solo lo encendimos con `podman start neo4j`.
- Esperamos a que aceptara conexiones con un ciclo que intenta ejecutar `RETURN 1` cada 3 segundos hasta que responde.
- La versión es **Neo4j Kernel 5.26.32, edición community**. Al pedir la lista de roles con `SHOW ROLES` responde **Unsupported administration command: SHOW ROLES**: la edición Community solo tiene usuarios, todos con los mismos permisos, y no permite crear ni asignar roles.

![Edición Community: SHOW ROLES no está soportado.](capturas/01_paso1_community.png){ancho=6}

2 .- Levantar Neo4j Enterprise.

- La guía descarga la imagen `neo4j:5-enterprise`. En este equipo ya estaba descargada la imagen `neo4j:5.26-enterprise` (946 MB) de una práctica anterior, que es la misma serie 5.26, así que se usó esa y se evitó otra descarga de casi 1 GB.
- Creamos el contenedor `neo4j-rbac`. Usa los puertos 7475 y 7688 para no chocar con el contenedor de la unidad, la contraseña `Practica2` y la variable `NEO4J_ACCEPT_LICENSE_AGREEMENT=eval`, que acepta la licencia de evaluación de la edición Enterprise.

```
podman run -d --name neo4j-rbac -p 7475:7474 -p 7688:7687 -e NEO4J_AUTH=neo4j/Practica2 -e NEO4J_ACCEPT_LICENSE_AGREEMENT=eval docker.io/library/neo4j:5.26-enterprise
```

![Imágenes de Neo4j disponibles y creación del contenedor Enterprise.](capturas/02_paso2_contenedor.png){ancho=6}

- Cuando terminó de arrancar, la versión reportada es **Neo4j Kernel 5.26.33, edición enterprise**.

![Versión de Neo4j Enterprise.](capturas/03_paso2_version.png){ancho=6}

3 .- Revisar los roles integrados.

- Ahora `SHOW ROLES` sí funciona y muestra los 6 roles que trae Neo4j: `PUBLIC`, `reader`, `editor`, `publisher`, `architect` y `admin`. Cada uno tiene los permisos del anterior y agrega algunos.
- Con `SHOW ROLE ... PRIVILEGES AS COMMANDS` vemos los permisos de cada rol escritos como los comandos `GRANT` que los otorgan.

![Roles integrados y privilegios del rol reader.](capturas/04_paso3_roles.png){ancho=6}

![Privilegios de los roles editor y publisher.](capturas/05_paso3_editor_publisher.png){ancho=6}

- Comparando los tres roles que se van a probar:

| Privilegio | reader | editor | publisher |
|---|---|---|---|
| `ACCESS` (entrar a la base) | Sí | Sí | Sí |
| `MATCH` (leer nodos y relaciones) | Sí | Sí | Sí |
| `SHOW INDEX` / `SHOW CONSTRAINT` | Sí | Sí | Sí |
| `WRITE` (crear, modificar y borrar datos) | No | Sí | Sí |
| `NAME MANAGEMENT` (crear etiquetas, tipos y propiedades nuevas) | No | No | Sí |

- Ninguno de los tres tiene permisos para crear índices o restricciones (eso es del rol `architect`) ni para administrar usuarios (eso es del rol `admin`).

4 .- Cargar los datos.

- Con el usuario administrador `neo4j` cargamos un grafo pequeño desde `datos.cypher`: 2 películas, 5 personas y sus relaciones `ACTUO_EN` (con el papel de cada actor) y `DIRIGIO`.
- El conteo final da **Pelicula 2** y **Persona 5**, como se esperaba.

![Script de datos y conteo de nodos por etiqueta.](capturas/06_paso4_datos.png){ancho=6}

5 .- Crear los usuarios.

- Desde la base de datos `system`, que es donde Neo4j guarda los usuarios y roles, ejecutamos `usuarios.cypher`. Crea los usuarios `lector`, `editor` y `publicador`, cada uno con su contraseña y sin obligarlos a cambiarla al entrar (`CHANGE NOT REQUIRED`), y les asigna los roles `reader`, `editor` y `publisher`.
- `SHOW USERS` confirma los cuatro usuarios con sus roles. Todos tienen además el rol `PUBLIC`, que Neo4j asigna automáticamente a cualquier usuario.

![Creación de usuarios y asignación de roles.](capturas/07_paso5_usuarios.png){ancho=6}

6 .- Validar los permisos de cada rol.

- Con cada usuario ejecutamos las mismas seis operaciones: ver quién es (`SHOW CURRENT USER`), leer los actores y sus papeles, crear una película (etiqueta `Pelicula`, que ya existe), crear una serie (etiqueta `Serie`, que no existe todavía), crear un índice y listar los usuarios. Para que las películas no se repitieran, cada usuario intentó crear una distinta: *Speed*, *John Wick* y *Point Break*.

**Usuario lector (rol reader)**

- Puede leer los 3 actores con sus papeles, pero al intentar crear la película *Speed* Neo4j responde que crear nodos con la etiqueta `Pelicula` no está permitido para el usuario `lector`.

![Lector: lectura permitida y creación de película rechazada.](capturas/08_paso6_lector_a.png){ancho=6}

- Tampoco puede crear la serie, el índice ni ver la lista de usuarios.

![Lector: serie, índice y SHOW USERS rechazados.](capturas/09_paso6_lector_b.png){ancho=6}

**Usuario editor (rol editor)**

- Puede leer y también crear la película *John Wick*, porque tiene permiso de escritura y la etiqueta `Pelicula` ya existe.

![Editor: lectura y creación de película permitidas.](capturas/10_paso6_editor_a.png){ancho=6}

- No puede crear la serie *Dark*: el error dice que crear una etiqueta nueva no está permitido, aunque tenga permiso de escritura. Tampoco puede crear el índice (*create_index*) ni ejecutar `SHOW USERS`.

![Editor: etiqueta nueva, índice y SHOW USERS rechazados.](capturas/11_paso6_editor_b.png){ancho=6}

**Usuario publicador (rol publisher)**

- Puede leer y crear la película *Point Break*.

![Publicador: lectura y creación de película permitidas.](capturas/12_paso6_publicador_a.png){ancho=6}

- A diferencia del editor, sí puede crear la serie *Dark*, porque su rol incluye `NAME MANAGEMENT`, que permite agregar etiquetas nuevas al grafo. Pero tampoco puede crear índices ni ver los usuarios.

![Publicador: etiqueta nueva permitida, índice y SHOW USERS rechazados.](capturas/13_paso6_publicador_b.png){ancho=6}

- Resumen de lo que realmente salió, que coincide con lo esperado:

| Operación | lector | editor | publicador |
|---|---|---|---|
| Leer | Permitido | Permitido | Permitido |
| Crear `:Pelicula` (etiqueta existente) | Rechazado | Permitido | Permitido |
| Crear `:Serie` (etiqueta nueva) | Rechazado | Rechazado | Permitido |
| Crear índice | Rechazado | Rechazado | Rechazado |
| `SHOW USERS` | Rechazado | Rechazado | Rechazado |

7 .- Verificación final.

- Como administrador revisamos qué quedó en la base. Además de *The Matrix* e *Inception* están solo *John Wick* (del editor), *Point Break* (del publicador) y la serie *Dark*, con la propiedad `creadaPor` igual a `publicador`. *Speed* no existe, porque el lector no tenía permiso.
- En `SHOW INDEXES` solo aparecen los dos índices de tipo `LOOKUP` que Neo4j crea por su cuenta; el índice `idx_titulo` no se creó, porque ninguno de los tres usuarios tenía permiso.

![Nodos creados durante la validación e índices existentes.](capturas/14_paso7_verificacion.png){ancho=6}

8 .- Limpieza.

- Borramos el contenedor `neo4j-rbac` y detuvimos el contenedor de la unidad para liberar el puerto 7474 para la siguiente práctica.
- La guía también borra la imagen Enterprise con `podman rmi`. No se hizo porque la imagen `neo4j:5.26-enterprise` la usan otros contenedores de este equipo (`neo4j-1`, `neo4j-2` y `neo4j-3`).
- `podman stop` esperó 10 segundos y, como Neo4j no terminó de cerrarse en ese tiempo, lo forzó a detenerse (por eso aparece el código de salida 137). Neo4j se recupera al volver a encenderse, pero para la próxima vez conviene darle más tiempo con `podman stop -t 30 neo4j`.

![Eliminación del contenedor Enterprise y detención del contenedor de la unidad.](capturas/15_limpieza.png){ancho=6}

# CONCLUSIÓN

La edición Community de Neo4j sirve para aprender y para proyectos pequeños, pero no tiene control de acceso: cualquier usuario puede hacer todo. La edición Enterprise sí lo tiene, y sus roles integrados cubren los casos más comunes sin tener que definir permisos uno por uno.

Las pruebas mostraron que cada rol hace exactamente lo que dicen sus privilegios. El lector solo consulta, el editor puede modificar datos pero solo con las etiquetas que ya existen, y el publicador además puede agregar etiquetas nuevas. Ninguno de los tres puede cambiar la estructura de la base (crear índices) ni administrar usuarios, tareas que quedan reservadas para los roles `architect` y `admin`. Así se aplica el principio de mínimo privilegio: cada usuario tiene solo los permisos que necesita para su trabajo, y si algo sale mal el daño posible es menor.
