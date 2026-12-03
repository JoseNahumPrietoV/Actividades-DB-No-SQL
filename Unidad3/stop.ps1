$ErrorActionPreference = 'Stop'
foreach ($name in @('server3','server2','server1')) {
    $existing = podman ps --format '{{.Names}}'
    if ($existing -contains $name) { podman stop $name; if ($LASTEXITCODE -ne 0) { throw "No se pudo detener $name." } }
}
Write-Host 'Contenedores detenidos. Los volúmenes de datos se conservan.'
