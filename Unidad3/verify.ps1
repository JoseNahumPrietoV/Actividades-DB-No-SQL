param(
    [string]$Password = $env:NEO4J_PASSWORD,
    [int]$TimeoutSeconds = 240
)
$ErrorActionPreference = 'Stop'
if ([string]::IsNullOrWhiteSpace($Password)) {
    $secure = Read-Host 'Contraseña del usuario neo4j' -AsSecureString
    $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
    try { $Password = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr) }
    finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) }
}
$nodes = @('server1','server2','server3')
$deadline = (Get-Date).AddSeconds($TimeoutSeconds)
Write-Host 'Esperando a que los tres nodos acepten consultas...'
do {
    $ready = @()
    foreach ($node in $nodes) {
        $result = podman exec $node cypher-shell -u neo4j -p $Password --format plain 'RETURN 1 AS ready' 2>$null
        if ($LASTEXITCODE -eq 0 -and (($result -join "`n") -match '(?m)^1\s*$')) { $ready += $node }
    }
    if ($ready.Count -eq 3) { break }
    Start-Sleep -Seconds 5
} while ((Get-Date) -lt $deadline)
if ($ready.Count -ne 3) { throw "No todos los nodos quedaron listos. Listos: $($ready -join ', '). Revisa los registros con podman logs." }

$leaderQuery = "SHOW DATABASES YIELD name, address, writer WHERE name = 'neo4j' AND writer = true RETURN address"
$leaderResult = podman exec server1 cypher-shell -u neo4j -p $Password --format plain $leaderQuery
if ($LASTEXITCODE -ne 0) { throw 'No se pudo identificar el primario escritor de neo4j.' }
$leaderMatch = [regex]::Match(($leaderResult -join "`n"), 'localhost:(7687|8687|9687)')
if (-not $leaderMatch.Success) { throw "No se encontró un líder entre los tres nodos: $($leaderResult -join ' ')" }
$leaderNode = @{ '7687'='server1'; '8687'='server2'; '9687'='server3' }[$leaderMatch.Groups[1].Value]

$marker = 'podman-' + [guid]::NewGuid().ToString('N')
Write-Host "Escribiendo el registro temporal mediante el líder actual ($leaderNode)..."
$writeQuery = "CREATE (:ClusterReplicationProbe {id: '$marker', createdAt: datetime()}) RETURN 'written' AS status"
$writeResult = podman exec $leaderNode cypher-shell -u neo4j -p $Password --format plain $writeQuery
if ($LASTEXITCODE -ne 0) { throw "Falló la escritura en el líder $leaderNode. Resultado: $($writeResult -join ' ')" }
Start-Sleep -Seconds 3

foreach ($node in $nodes) {
    $readQuery = "MATCH (n:ClusterReplicationProbe {id: '$marker'}) RETURN count(n) AS copies"
    $readResult = podman exec $node cypher-shell -u neo4j -p $Password --format plain $readQuery
    if ($LASTEXITCODE -ne 0 -or -not (($readResult -join "`n") -match '(?m)^1\s*$')) {
        throw "El registro temporal aún no se ve en $node. Resultado: $($readResult -join ' ')"
    }
    Write-Host "$node`: registro replicado y visible."
}
$deleteQuery = "MATCH (n:ClusterReplicationProbe {id: '$marker'}) DELETE n"
podman exec $leaderNode cypher-shell -u neo4j -p $Password $deleteQuery | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'La prueba pasó, pero no se pudo borrar el registro temporal.' }
Write-Host 'Validación completada; registro temporal eliminado.'
