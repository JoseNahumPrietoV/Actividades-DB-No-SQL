param(
    [string]$Lista,      # archivo con un comando por linea
    [string]$Titulo,
    [string]$Log,        # archivo de texto donde se guarda todo
    [string]$Listo,      # archivo bandera que se crea al terminar
    [int]$Ancho = 120,
    [int]$Alto = 40
)
$ErrorActionPreference = 'Continue'
$Host.UI.RawUI.WindowTitle = $Titulo
try {
    $raw = $Host.UI.RawUI
    $raw.BufferSize = New-Object Management.Automation.Host.Size($Ancho, 3000)
    $raw.WindowSize = New-Object Management.Automation.Host.Size($Ancho, $Alto)
} catch {}
Clear-Host
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$OutputEncoding = New-Object Text.UTF8Encoding $false   # sin BOM: cypher-shell no acepta el BOM

Start-Transcript -Path $Log -Append | Out-Null
foreach ($cmd in Get-Content -Encoding UTF8 $Lista) {
    if ([string]::IsNullOrWhiteSpace($cmd)) { continue }
    Write-Host ("PS " + (Get-Location).Path + "> ") -NoNewline
    Write-Host $cmd -ForegroundColor Yellow
    if ($cmd -match '^#\s*espera\s+(\d+)') { Start-Sleep -Seconds $Matches[1]; continue }
    try { Invoke-Expression $cmd | Out-Host } catch { Write-Host $_ -ForegroundColor Red }
}
Stop-Transcript | Out-Null
$Host.UI.RawUI.WindowTitle = 'Windows PowerShell'
Set-Content -Path $Listo -Value $PID
