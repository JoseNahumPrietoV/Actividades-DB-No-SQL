---
alumno: JONATHAN JIMÉNEZ CRUZ – 21021161.
profesor: JOSÉ NAHUM PRIETO VELAZQUEZ.
materia: BASE DE DATOS NO SQL.
ciclo: AGOSTO-DICIEMBRE-26.
practica: PRÁCTICA 2
titulo: CREACIÓN DE UN CLÚSTER DE MONGODB | EN LA NUBE CON MONGODB ATLAS.
---

<!--
Para regenerar el Word y el PDF (desde la carpeta Plantilla):
    python generar_reporte.py "../Unidad2/Práctica 2 - recursos/Práctica 2 BDNOSQL.md"
-->

# INTRODUCCIÓN

En la práctica anterior la base de datos MongoDB se ejecutó dentro de un contenedor en nuestra propia computadora. Eso funciona bien para hacer pruebas, pero la información solo está disponible en ese equipo y depende de que esté encendido. Una alternativa es tener la base de datos en la nube, es decir, en servidores de otra empresa a los que nos conectamos por internet desde cualquier lugar.

En esta práctica se usó MongoDB Atlas, el servicio en la nube de los creadores de MongoDB, para crear un clúster: un grupo de servidores que guardan la misma información para que la base de datos siga funcionando aunque uno de ellos falle. Para obtener los beneficios de estudiante fue necesario usar el GitHub Student Developer Pack, que da acceso gratuito a herramientas profesionales a estudiantes verificados.

Con esto se busca mostrar que es posible tener una base de datos lista para usarse en pocos minutos, sin instalar nada en la computadora y sin costo.

===

## Objetivo general

Crear un clúster gratuito de MongoDB en la nube con MongoDB Atlas, usando los beneficios del GitHub Student Developer Pack.

## Objetivos específicos

- Activar la oferta de MongoDB incluida en el GitHub Student Developer Pack.

- Crear una cuenta, una organización y un proyecto en MongoDB Atlas.

- Elegir el plan gratuito y configurar el proveedor y la región del clúster.

- Cargar un conjunto de datos de ejemplo para tener información con la cual trabajar.

- Revisar la seguridad del clúster: las direcciones IP que pueden conectarse y el usuario de la base de datos.

1 .- Activar el GitHub Student Developer Pack.

- Para esta práctica es necesario contar con el **GitHub Student Developer Pack**. Este paquete se solicita en education.github.com con una cuenta de GitHub y una credencial o correo institucional que compruebe que somos estudiantes.
- Una vez aprobado, dentro de la lista de beneficios buscamos la oferta de **MongoDB**, que incluye $50 dólares en créditos de MongoDB Atlas, acceso a MongoDB Compass y a MongoDB University, con una certificación gratuita valuada en $150 dólares.
- Damos click en *Get access by connecting your GitHub account on MongoDB* para vincular nuestra cuenta de GitHub con MongoDB y crear nuestra cuenta de Atlas.

![Oferta de MongoDB dentro del GitHub Student Developer Pack.](capturas/01_student_pack_mongodb.png){ancho=3.2}

2 .- Elegir cómo crear la base de datos.

- Al entrar por primera vez, Atlas nos pregunta cómo queremos empezar. Tenemos dos opciones: *Create a free starter database*, donde Atlas configura todo por nosotros, y *Customize your cluster*, para elegir nosotros mismos el proveedor, la región y otras opciones.
- En el nombre dejamos **Cluster0** y marcamos *Load a sample dataset* para que se carguen datos de ejemplo.

![Pantalla de bienvenida de MongoDB Atlas.](capturas/02_bienvenida_atlas.png){ancho=5.5}

3 .- Crear el clúster desde el proyecto.

- Atlas crea automáticamente una organización (en este caso a nombre del Instituto Tecnológico) y un proyecto llamado **Project 0**.
- En la página *Project 0 Overview* damos click en el botón **Create** para crear el clúster.

![Página principal del proyecto en MongoDB Atlas.](capturas/03_project_overview.png){ancho=6}

4 .- Seleccionar el plan gratuito.

- Atlas muestra tres planes: **M10**, un clúster dedicado que cuesta $0.08 dólares por hora; **Flex**, que cobra según el uso desde $0.011 dólares por hora; y **Free**, pensado para aprender y explorar MongoDB.
- Seleccionamos **Free**, que ofrece 512 MB de almacenamiento, memoria y procesador compartidos y hasta 500 conexiones al mismo tiempo, suficiente para las prácticas de la materia.

![Planes disponibles para el clúster.](capturas/04_planes.png){ancho=6}

5 .- Configurar el clúster.

- En *Name* dejamos **Cluster0**. Hay que tomar en cuenta que el nombre ya no se puede cambiar una vez creado el clúster.
- En *Provider* elegimos **AWS** (Amazon Web Services) y en *Region* dejamos **N. Virginia (us-east-1)**, que Atlas marca como recomendada y de bajas emisiones de carbono.
- En *Quick setup* dejamos marcadas las opciones *Automate security setup*, para que Atlas configure la seguridad básica por nosotros, y *Preload sample dataset*, para cargar los datos de ejemplo.
- En *Pricing* se confirma que el costo es de **$0/hour**, es decir, gratuito para siempre.

![Configuración del clúster: nombre, proveedor, región y opciones rápidas.](capturas/05_configuracion.png){ancho=6}

6 .- Comprobar que el clúster está listo.

- Después de unos minutos, en la sección *Clusters* aparece el mensaje *Cluster0 is ready to use!* y la confirmación de que los datos de ejemplo se cargaron correctamente.
- En la parte de abajo se puede ver la información del clúster: versión **8.0.34** de MongoDB, región **AWS / N. Virginia (us-east-1)** y tipo **Replica Set - 3 nodes**. Esto quiere decir que la información se guarda en tres servidores al mismo tiempo, así que si uno falla los otros siguen funcionando.

![Cluster0 creado y listo para usarse.](capturas/06_cluster_listo.png){ancho=6}

7 .- Revisar el acceso por dirección IP.

- En la sección *Network Access* se encuentra la lista de direcciones IP que tienen permiso de conectarse al clúster. Atlas agregó automáticamente la dirección IP de nuestra computadora durante la configuración automática, y aparece con estado **Active**.
- Si queremos conectarnos desde otro equipo o red, debemos agregar su dirección IP en esta lista; de lo contrario, Atlas rechazará la conexión.

![Lista de direcciones IP con acceso al clúster.](capturas/07_acceso_ip.png){ancho=6}

8 .- Revisar el usuario de la base de datos.

- En la sección *Database Access* aparece el usuario que se creó durante la configuración. Este usuario se autentica con el método **SCRAM** (usuario y contraseña) y tiene el rol **atlasAdmin@admin** sobre todos los recursos (*All Resources*), lo que le permite administrar todas las bases de datos del clúster.
- Con este usuario y su contraseña es como nos conectaremos al clúster desde MongoDB Compass, MongoDB Shell o desde una aplicación.

![Usuario de la base de datos con rol de administrador.](capturas/08_usuario_bd.jpeg){ancho=6}

# CONCLUSIÓN

MongoDB Atlas permite tener una base de datos funcionando en la nube en pocos minutos, sin instalar ni configurar nada en nuestra computadora. A diferencia del contenedor de la práctica anterior, el clúster está disponible desde cualquier lugar con internet y guarda la información en tres servidores, por lo que no se pierde si alguno de ellos falla.

El GitHub Student Developer Pack fue clave para esta práctica, ya que además del plan gratuito nos da créditos para usar clústeres más grandes y acceso a cursos y certificaciones de MongoDB. También vimos que Atlas protege la base de datos desde el inicio, porque solo permite conexiones desde direcciones IP autorizadas y con un usuario y contraseña.
