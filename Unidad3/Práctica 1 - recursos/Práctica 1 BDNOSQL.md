---
alumno: JONATHAN JIMÉNEZ CRUZ – 21021161.
profesor: JOSÉ NAHUM PRIETO VELAZQUEZ.
materia: BASE DE DATOS NO SQL.
ciclo: AGOSTO-DICIEMBRE-26.
practica: PRÁCTICA 1 (UNIDAD 3)
titulo: IMPORTACIÓN DE LA BASE DE DATOS NORTHWIND | A NEO4J EN UN CONTENEDOR PODMAN.
---

<!--
Para regenerar el Word y el PDF (desde la carpeta Plantilla):
    python generar_reporte.py "../Unidad3/Práctica 1 - recursos/Práctica 1 BDNOSQL.md" -o "../Unidad3/Práctica 1 BDNOSQL.docx"
-->

# INTRODUCCIÓN

En las bases de datos relacionales la información se guarda en tablas, y para saber cómo se relacionan los datos (por ejemplo, qué cliente hizo qué pedido) hay que unir esas tablas en cada consulta. Las bases de datos de grafos, como Neo4j, guardan los datos como nodos (los "objetos", como un cliente o un producto) y relaciones (las "flechas" que los conectan), por lo que seguir esas conexiones es mucho más directo.

En esta práctica se tomó Northwind, una base de datos de ejemplo muy conocida que representa una pequeña empresa que vende alimentos: tiene clientes, pedidos, productos, categorías y proveedores. Sus tablas vienen en archivos CSV y se importaron a Neo4j, que se ejecutó dentro de un contenedor con Podman, igual que en la práctica de MongoDB.

Después de importar los datos se comprobó que no se perdió ni se duplicó información, comparando lo que había en los CSV con lo que quedó en el grafo, y se hicieron algunas consultas para ver cómo se aprovechan las relaciones.

===

## Objetivo general

Importar la base de datos Northwind desde archivos CSV a Neo4j, ejecutado en un contenedor con Podman, y comprobar que el grafo resultante es correcto.

## Objetivos específicos

- Descargar los archivos CSV de Northwind y revisar su contenido.

- Crear un contenedor de Neo4j con Podman que pueda leer esos archivos.

- Adaptar el script de importación para que lea los archivos locales en lugar de descargarlos de internet.

- Importar los datos y medir cuánto tarda.

- Verificar que el número de nodos y relaciones coincide con el número de registros de los CSV.

- Hacer consultas en Cypher que recorran varias relaciones del grafo.

## Entorno de trabajo

En este equipo Windows funciona como una máquina virtual dentro de Linux, por lo que no puede crear su propia máquina virtual de Podman. En su lugar, el comando `podman` de Windows se conecta por SSH al Podman de Linux: los comandos se escriben en la consola de Windows, pero los contenedores corren en Linux. Esto tiene dos consecuencias en la práctica:

- Los contenedores no pueden ver las carpetas de Windows (rutas como `C:\...`), así que los CSV se copiaron a un **volumen con nombre** de Podman.
- Los puertos publicados se abren en la dirección `172.22.0.1` en lugar de `localhost`.

Todos los comandos se ejecutaron desde PowerShell en la carpeta de trabajo `C:\nosql\u3p1`.

1 .- Obtener los datos y revisarlos.

- Los datos vienen del repositorio público *northwind* de Neo4j en GitHub. Se clonó con la opción `core.autocrlf=false`, que es importante en Windows: sin ella, Git puede cambiar los saltos de línea de los CSV y el último campo de cada fila quedaría con un carácter extra pegado (por ejemplo `"France\r"`).

```
git clone -c core.autocrlf=false --depth 1 https://github.com/neo4j-graph-examples/northwind.git
```

- Comprobamos que la opción quedó configurada, la versión del repositorio y los 11 archivos CSV que contiene la carpeta `import`.

![Configuración del repositorio y archivos CSV de Northwind.](capturas/01_paso1_datos.png){ancho=6}

- Contamos las líneas de cada archivo y vemos las primeras filas de `orders.csv` (pedidos) y `order-details.csv` (productos de cada pedido). Cada archivo tiene una línea de encabezado, así que por ejemplo `orders.csv` tiene 831 líneas, que corresponden a 830 pedidos.
- Se agregó `-Encoding UTF8` a `Get-Content` porque PowerShell 5.1 lee los archivos como si no tuvieran acentos y nombres como *Toms Spezialitäten* o *Münster* aparecían mal escritos.

![Número de líneas de cada CSV y primeras filas de pedidos y detalles.](capturas/02_paso1_conteos.png){ancho=6}

2 .- Crear el contenedor de Neo4j.

- Empaquetamos los CSV en un archivo `import.tar`, creamos el volumen `northwind-import` y cargamos en él los archivos.
- Creamos el contenedor `neo4j-northwind` con la imagen `neo4j:5-community`. La variable `NEO4J_AUTH` define el usuario `neo4j` con la contraseña `Practica1`, el volumen se monta en `/import` en modo de solo lectura (`:ro`) y se publican los puertos 7474 (navegador web) y 7687 (conexión de las aplicaciones).
- Con `podman exec ... ls /import` comprobamos que el contenedor ve los 11 archivos.

```
tar -cf import.tar -C northwind\import (Get-ChildItem northwind\import\*.csv).Name
podman volume create northwind-import
podman volume import northwind-import import.tar
podman run -d --name neo4j-northwind -p 7474:7474 -p 7687:7687 -e NEO4J_AUTH=neo4j/Practica1 -v northwind-import:/import:ro docker.io/library/neo4j:5-community
```

![Creación del volumen y del contenedor de Neo4j.](capturas/03_paso2_contenedor.png){ancho=6}

- Esperamos unos 20 segundos a que Neo4j arranque; en sus registros aparece el mensaje *Started.* Después consultamos la versión con `cypher-shell`, la consola de comandos de Neo4j: es **Neo4j Kernel 5.26.32, edición community**.
- La columna *CREATED* de `podman ps` dice "2 hours ago" aunque el contenedor se acababa de crear; esto se debe a que el reloj de Linux y el de la máquina virtual de Windows tienen una diferencia de horario, y no afecta al funcionamiento.

![Neo4j iniciado y versión del servidor.](capturas/04_paso2_version.png){ancho=6}

3 .- Adaptar el script de importación.

- El repositorio incluye el script `northwind.cypher`, que crea el grafo. Originalmente descarga los CSV desde `https://data.neo4j.com/northwind/`; lo cambiamos para que los lea desde la carpeta de importación del contenedor con `file:///`.
- Con `Select-String` comprobamos que las 6 instrucciones `LOAD CSV` ya apuntan a `file:///`.

![Script adaptado para leer los archivos locales.](capturas/05_paso3_script.png){ancho=6}

- El script hace lo siguiente:
- Crea 5 restricciones de unicidad, para que no pueda haber dos productos, categorías, proveedores, clientes o pedidos con el mismo identificador.
- Carga los productos, las categorías y los proveedores como nodos, y los une con las relaciones `PART_OF` (producto pertenece a categoría) y `SUPPLIES` (proveedor surte producto).
- Carga los clientes y los pedidos, y los une con `PURCHASED` (cliente hizo pedido).
- Convierte cada fila de `order-details.csv` en una relación `ORDERS` entre el pedido y el producto, con la cantidad, el precio y el descuento como propiedades de la relación.

4 .- Importar los datos.

- Enviamos el script a `cypher-shell` dentro del contenedor y medimos el tiempo con `Measure-Command`, que hace lo mismo que `time` en Linux.

```
Measure-Command { Get-Content northwind.cypher | podman exec -i neo4j-northwind cypher-shell -u neo4j -p Practica1 --format verbose | Out-Default }
```

- La importación tardó **4.9 segundos**. En la salida se ve lo que hizo cada instrucción, por ejemplo *Added 830 nodes* para los pedidos y *Created 2155 relationships* para los detalles.

![Resultado de la importación y tiempo total.](capturas/06_paso4_importar.png){ancho=6}

5 .- Verificar los datos importados.

- Contamos los nodos por etiqueta y las relaciones por tipo.

![Número de nodos por etiqueta y de relaciones por tipo.](capturas/07_paso5_conteos.png){ancho=6}

- Comparando con los CSV (líneas menos el encabezado), los números coinciden exactamente, así que no se perdió ni se duplicó ningún registro:

| Archivo CSV | Registros en CSV | Elemento en Neo4j | Cantidad en Neo4j |
|---|---|---|---|
| orders.csv | 830 | nodos `Order` | 830 |
| customers.csv | 91 | nodos `Customer` | 91 |
| products.csv | 77 | nodos `Product` | 77 |
| suppliers.csv | 29 | nodos `Supplier` | 29 |
| categories.csv | 8 | nodos `Category` | 8 |
| order-details.csv | 2155 | relaciones `ORDERS` | 2155 |

- Las otras relaciones también son correctas: hay 830 `PURCHASED` (una por cada pedido), 77 `PART_OF` y 77 `SUPPLIES` (una por cada producto). Los archivos de empleados, transportistas, regiones y territorios no los usa este script, por eso no aparecen en el grafo.
- Revisamos también las 5 restricciones creadas, los tipos de conexión que existen en el grafo y los productos del pedido 10248.
- En la última consulta el número de pedido se escribe con comillas simples dobles (`''10248''`). La primera vez se escribió con comillas dobles y no devolvió nada, porque PowerShell 5.1 las quita al pasar el texto a otro programa, y Neo4j recibía el número 10248 en lugar del texto "10248".

![Restricciones, estructura del grafo y productos del pedido 10248.](capturas/08_paso5_modelo.png){ancho=6}

- El modelo del grafo queda así: `(Customer)-[:PURCHASED]->(Order)-[:ORDERS]->(Product)-[:PART_OF]->(Category)` y `(Supplier)-[:SUPPLIES]->(Product)`.

- Para ver el modelo de forma gráfica abrimos Neo4j Browser en Edge, en `http://172.22.0.1:7474`, y ejecutamos `CALL db.schema.visualization()`. Neo4j dibuja un nodo por cada etiqueta y una flecha por cada tipo de relación.
- Al principio se intentó abrir Neo4j Browser desde el navegador integrado de la aplicación de Claude, pero ese navegador bloqueó la conexión al puerto 7687, así que se usó Edge. El navegador necesita los dos puertos: el 7474 para cargar la página y el 7687 para enviar las consultas a la base de datos.

![Modelo del grafo de Northwind en Neo4j Browser.](capturas/13_modelo_grafo.jpg){ancho=6.3}

6 .- Consultas sobre el grafo.

- **Productos lácteos ordenados por precio.** Buscamos los productos que pertenecen a la categoría *Dairy Products*. El más caro es *Raclette Courdavault* (55.0) y el más barato *Geitost* (2.5).

![Productos de la categoría Dairy Products.](capturas/09_paso6_lacteos.png){ancho=6}

- **q1: clientes que más han comprado.** Recorre cliente → pedido → producto y suma cantidad × precio × (1 − descuento) de cada producto pedido. El primer lugar es *QUICK-Stop* (Alemania) con 28 pedidos y 110,277.30 en compras.

![Consulta q1: los 5 clientes con más compras.](capturas/10_paso6_q1.png){ancho=6}

- **q2: proveedores con más categorías.** Recorre proveedor → producto → categoría y junta las categorías distintas de cada proveedor. *Pavlova* y *Plutzer Lebensmittelgroßmärkte AG* surten productos de 5 categorías cada uno.

![Consulta q2: proveedores que surten más categorías.](capturas/11_paso6_q2.png){ancho=6}

- **q3: "los clientes que compraron Chai también compraron...".** Parte del producto *Chai*, llega a los clientes que lo pidieron y de ahí a los demás productos que esos clientes compraron. *Camembert Pierrot* lo compraron 18 de esos clientes. Esta consulta, que en SQL necesitaría unir varias tablas dos veces, en Cypher se escribe como un solo camino.

![Consulta q3: productos que también compran los clientes de Chai.](capturas/12_paso6_q3.png){ancho=6}

7 .- Limpieza.

- Al terminar borramos el contenedor, el volumen con los CSV y el archivo `import.tar`. Con `podman ps -a` y `podman volume ls` comprobamos que ya no existen. Los archivos de la práctica en `C:\nosql\u3p1` se conservan, por si se quiere repetir la importación.

![Eliminación del contenedor, el volumen y el archivo temporal.](capturas/14_limpieza.png){ancho=6}

# CONCLUSIÓN

Importar Northwind a Neo4j fue rápido, menos de 5 segundos, y la comparación entre los CSV y el grafo mostró que todos los registros llegaron completos y sin duplicados. Las restricciones de unicidad ayudan a que esto se mantenga, porque impiden crear dos veces el mismo cliente, producto o pedido.

Con los datos en forma de grafo, preguntas como "qué más compran los clientes de un producto" se resuelven siguiendo las relaciones, sin tener que unir tablas. También se vio que trabajar desde Windows con un Podman remoto requiere algunos ajustes, como usar volúmenes con nombre en lugar de carpetas de Windows y cuidar la codificación y las comillas en PowerShell, pero una vez resueltos el flujo de trabajo es el mismo.
