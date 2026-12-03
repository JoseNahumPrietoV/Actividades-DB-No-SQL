$ErrorActionPreference = 'Stop'
$envFile = Join-Path $PSScriptRoot '.env'
if (-not (Test-Path $envFile)) { throw 'Falta .env. Copia .env.example a .env y define NEO4J_PASSWORD.' }
$entry = Get-Content $envFile | Where-Object { $_ -match '^NEO4J_PASSWORD=' } | Select-Object -First 1
if (-not $entry) { throw 'Falta NEO4J_PASSWORD en .env.' }
$password = $entry.Substring('NEO4J_PASSWORD='.Length).Trim().Trim('"').Trim("'")
if ($password -eq 'CAMBIA_ESTA_CONTRASENA' -or $password.Length -lt 8) { throw 'Define una contraseña de al menos 8 caracteres en .env.' }
$image = 'neo4j:2026.10.2-enterprise'
$network = 'neo4j-podman-cluster'
$networks = podman network ls --format '{{.Name}}'
if ($LASTEXITCODE -ne 0) { throw 'No se pudo consultar Podman.' }
if ($networks -notcontains $network) { podman network create $network | Out-Null; if ($LASTEXITCODE -ne 0) { throw 'No se pudo crear la red.' } }
podman pull $image
if ($LASTEXITCODE -ne 0) { throw 'No se pudo descargar la imagen de Neo4j.' }
$nodes = @(
    @{ Name='server1'; Http='7474'; Bolt='7687' },
    @{ Name='server2'; Http='8474'; Bolt='8687' },
    @{ Name='server3'; Http='9474'; Bolt='9687' }
)
foreach ($node in $nodes) {
    $existing = podman ps -a --format '{{.Names}}'
    if ($existing -contains $node.Name) {
        $running = podman ps --format '{{.Names}}'
        if ($running -contains $node.Name) {
            Write-Host "$($node.Name) ya está en ejecución."
        } else {
            podman start $node.Name | Out-Null
            if ($LASTEXITCODE -ne 0) { throw "No se pudo iniciar el contenedor existente $($node.Name)." }
            Write-Host "$($node.Name) reiniciado; se conservan sus datos."
        }
        continue
    }
    $args = @('run','-d','--name',$node.Name,'--hostname',$node.Name,'--network',$network,
      '-p',"$($node.Http):7474",'-p',"$($node.Bolt):7687",'-v',"$($node.Name)_data:/data",
      '-e','NEO4J_ACCEPT_LICENSE_AGREEMENT=yes',
      '-e',"NEO4J_AUTH=neo4j/$password",
      '-e','NEO4J_server_default__listen__address=0.0.0.0',
      '-e',"NEO4J_server_default__advertised__address=$($node.Name)",
      '-e',"NEO4J_server_bolt_advertised__address=localhost:$($node.Bolt)",
      '-e',"NEO4J_server_http_advertised__address=localhost:$($node.Http)",
      '-e','NEO4J_dbms_cluster_endpoints=server1:6000,server2:6000,server3:6000',
      '-e','NEO4J_initial_server_mode__constraint=PRIMARY',
      '-e','NEO4J_initial_dbms_default__primaries__count=3',
      '-e','NEO4J_initial_dbms_default__secondaries__count=0',
      '-e','NEO4J_dbms_cluster_minimum__initial__system__primaries__count=3',
      '--restart','unless-stopped',$image)
    & podman @args
    if ($LASTEXITCODE -ne 0) { throw "No se pudo iniciar $($node.Name)." }
}
podman ps --filter 'name=server' --format 'table {{.Names}}\t{{.Status}}\t{{.Ports}}'
