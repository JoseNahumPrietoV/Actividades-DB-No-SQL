# Clúster Neo4j de tres nodos con Podman

## Descripción

Despliegue local de Neo4j Enterprise con tres servidores primarios en una red privada de Podman. Cada servidor conserva sus datos en un volumen independiente. La configuración está orientada a prácticas y validación de replicación en un solo equipo.

## Arquitectura

| Servidor | HTTP | Bolt | Volumen |
|---|---:|---:|---|
| server1 | 7474 | 7687 | server1_data |
| server2 | 8474 | 8687 | server2_data |
| server3 | 9474 | 9687 | server3_data |

La base de datos `neo4j` se configura con tres copias primarias y ninguna secundaria. La red interna de Podman usa los puertos 6000, 7000 y 7688 para comunicación del clúster; esos puertos no se publican en Windows.

## Requisitos

- Windows con Podman Desktop y una máquina Podman activa.
- Aceptación de los términos de licencia de Neo4j Enterprise.
- Recursos del equipo suficientes para ejecutar tres servidores Neo4j.

El arranque principal usa `start.ps1` y comandos nativos de Podman. `compose.yaml` se puede utilizar si hay un proveedor Compose compatible instalado. La imagen está fijada en `neo4j:2026.10.2-enterprise`.

## Configuración

Desde esta carpeta, crea el archivo local de credenciales:

```powershell
Copy-Item .env.example .env
notepad .env
```

Reemplaza `CAMBIA_ESTA_CONTRASENA` con una contraseña segura. `.env` queda excluido de Git mediante `.gitignore`; no debe publicarse.

En Windows, revisa el modo de red de la máquina Podman:

```powershell
podman machine inspect --format '{{.UserModeNetworking}}'
```

Si devuelve `false`, actívalo y reinicia la máquina:

```powershell
podman machine stop podman-machine-default
podman machine set --user-mode-networking podman-machine-default
podman machine start podman-machine-default
```

Obtén la dirección IP actual:

```powershell
podman machine ssh podman-machine-default 'ip -4 -o addr show dev eth0'
```

La IP puede cambiar después de reiniciar la máquina Podman.

## Inicio

```powershell
podman machine start
.\start.ps1
```

La primera ejecución descarga la imagen, crea la red privada y los tres contenedores. Si los contenedores ya existen y están detenidos, el script los inicia conservando sus volúmenes.

Abre Neo4j Browser con la IP de la máquina Podman y el puerto HTTP de un nodo, por ejemplo `http://<IP>:7474`. Para la conexión de base de datos, selecciona `bolt://` y usa `<IP>:7687`, `<IP>:8687` o `<IP>:9687`. La conexión directa evita usar las direcciones `localhost` anunciadas por el enrutamiento interno de los contenedores.

## Validación del clúster

Confirma que los tres contenedores estén activos:

```powershell
podman ps --filter name=server
```

Desde Neo4j Browser ejecuta:

```cypher
SHOW SERVERS;
SHOW DATABASES;
```

`SHOW SERVERS` debe mostrar tres miembros habilitados y disponibles. En `SHOW DATABASES`, la base `neo4j` debe tener tres copias primarias en línea y un miembro escritor.

## Validación de replicación

Ejecuta desde PowerShell:

```powershell
.\verify.ps1
```

Si no se define `NEO4J_PASSWORD` en la sesión, el script solicita la contraseña. El verificador espera a que cada miembro responda, identifica al escritor, crea un registro temporal, lo consulta directamente en los tres servidores y lo elimina. Una ejecución correcta informa que el registro fue visible en `server1`, `server2` y `server3`.

## Operación

Detén los servidores y conserva los datos:

```powershell
.\stop.ps1
```

Para iniciarlos después:

```powershell
podman start server1 server2 server3
```

Consulta registros o uso de recursos:

```powershell
podman logs --tail 50 server1
podman stats --no-stream server1 server2 server3
```

## Archivos

- `compose.yaml`: definición alternativa de los servicios, la red, los puertos y los volúmenes.
- `start.ps1`: creación de red y arranque mediante Podman.
- `verify.ps1`: comprobación de replicación y limpieza del registro temporal.
- `stop.ps1`: detención de los contenedores sin borrar volúmenes.
- `.env.example`: plantilla de credenciales.
- `.gitignore`: excluye `.env`.
- `Informe_Cluster_Neo4j.docx` y `Informe_Cluster_Neo4j.pdf`: informe técnico del despliegue y las pruebas.

## Alcance

Los tres servidores se ejecutan en una sola máquina. El montaje permite comprobar la formación del clúster y la replicación entre procesos, pero no tolera la pérdida del equipo anfitrión. Un despliegue de producción requiere servidores separados, direcciones anunciadas alcanzables, cifrado, gestión de secretos, copias de seguridad y monitoreo.
