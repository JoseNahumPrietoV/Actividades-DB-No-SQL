# Actividad 3: impacto de apagar un nodo durante las consultas.
# Busca el lider de la base 'universidad', lanza consultas (escritura + lectura)
# cada vez desde un nodo que no es el lider y, a los 6 segundos, detiene al lider.
param([int]$Vueltas = 16)

$lider = (podman exec neo4j-2 cypher-shell -u neo4j -p password123 -d system --format plain "SHOW DATABASE universidad YIELD address, writer WHERE writer RETURN address" | Select-Object -Last 1).Trim('"').Split(':')[0]
$cliente = 'neo4j-1', 'neo4j-2', 'neo4j-3' | Where-Object { $_ -ne $lider } | Select-Object -First 1
"Lider de 'universidad': $lider    Las consultas se envian desde: $cliente"

$job = Start-Job { Start-Sleep 6; $t = Get-Date; podman stop $using:lider | Out-Null; "{0:HH:mm:ss} inicio de 'podman stop {1}', termino {2:HH:mm:ss}" -f $t, $using:lider, (Get-Date) }

for ($i = 1; $i -le $Vueltas; $i++) {
    $t = Get-Date
    $out = podman exec -i $cliente cypher-shell -u neo4j -p password123 -d universidad --format plain "CREATE (:Prueba {n: $i}) WITH 1 AS x MATCH (a:Alumno) RETURN count(a)" 2>&1
    $ms = [int]((Get-Date) - $t).TotalMilliseconds
    if ($LASTEXITCODE -eq 0) { $estado = 'OK   '; $det = "alumnos=" + ($out | Select-Object -Last 1) }
    else { $estado = 'FALLO'; $det = (($out | Out-String).Trim() -split "`n")[0]; if ($det.Length -gt 60) { $det = $det.Substring(0, 60) + '...' } }
    "{0:HH:mm:ss}  consulta {1,2}  {2}  {3,5} ms  {4}" -f $t, $i, $estado, $ms, $det
}
Receive-Job $job -Wait
Remove-Job $job
