param(
    [string]$Lista,          # comandos a ejecutar (uno por linea)
    [string]$Salida,         # PNG de la captura
    [string]$Log,            # transcripcion en texto
    [string]$Dir = 'C:\nosql\u3p1',
    [int]$Ancho = 120,
    [int]$Alto = 40,
    [int]$Timeout = 600
)
Add-Type -AssemblyName System.Drawing
Add-Type @"
using System; using System.Runtime.InteropServices;
public class W {
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern IntPtr FindWindow(string c, string t);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int n);
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr h, IntPtr dc, uint f);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("dwmapi.dll")] public static extern int DwmGetWindowAttribute(IntPtr h, int a, out RECT r, int s);
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L, T, R, B; }
}
"@
[W]::SetProcessDPIAware() | Out-Null

$aqui = Split-Path -Parent $MyInvocation.MyCommand.Path
$titulo = 'Windows PowerShell - ' + [IO.Path]::GetFileNameWithoutExtension($Salida)
$listo = Join-Path $env:TEMP ("listo_" + [guid]::NewGuid() + ".txt")
$args2 = @('powershell.exe', '-NoExit', '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File',
    "`"$aqui\ejecutar.ps1`"", '-Lista', "`"$Lista`"", '-Titulo', "`"$titulo`"",
    '-Log', "`"$Log`"", '-Listo', "`"$listo`"", '-Ancho', $Ancho, '-Alto', $Alto)
# conhost fuerza la consola clasica (si no, Windows Terminal la absorbe y no hay ventana propia)
$p = Start-Process conhost.exe -ArgumentList $args2 -WorkingDirectory $Dir -PassThru

$t0 = Get-Date
while (-not (Test-Path $listo)) {
    if (((Get-Date) - $t0).TotalSeconds -gt $Timeout) { Write-Error "Tiempo agotado"; break }
    Start-Sleep -Milliseconds 500
}
Start-Sleep -Milliseconds 800
$h = [IntPtr]::Zero
for ($i = 0; $i -lt 20 -and $h -eq [IntPtr]::Zero; $i++) {
    $pidHijo = [int](Get-Content $listo -ErrorAction SilentlyContinue | Select-Object -First 1)
    $pr = Get-Process -Id $pidHijo -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne 0 }
    if ($pr) { $h = $pr.MainWindowHandle } else { Start-Sleep -Milliseconds 300 }
}
if ($h -eq [IntPtr]::Zero) { Write-Error "No encontre la ventana '$titulo'"; exit 1 }
[W]::ShowWindow($h, 9) | Out-Null
[W]::SetForegroundWindow($h) | Out-Null
Start-Sleep -Milliseconds 700
$r = New-Object W+RECT
[W]::DwmGetWindowAttribute($h, 9, [ref]$r, 16) | Out-Null   # DWMWA_EXTENDED_FRAME_BOUNDS
$w = $r.R - $r.L; $hh = $r.B - $r.T
$bmp = New-Object Drawing.Bitmap $w, $hh
$g = [Drawing.Graphics]::FromImage($bmp)
$wr = New-Object W+RECT; [W]::GetWindowRect($h, [ref]$wr) | Out-Null
$full = New-Object Drawing.Bitmap ($wr.R - $wr.L), ($wr.B - $wr.T)
$gf = [Drawing.Graphics]::FromImage($full); $dc = $gf.GetHdc()
[W]::PrintWindow($h, $dc, 2) | Out-Null
$gf.ReleaseHdc($dc); $gf.Dispose()
$g.DrawImage($full, (New-Object Drawing.Rectangle 0, 0, $w, $hh), ($r.L - $wr.L), ($r.T - $wr.T), $w, $hh, [Drawing.GraphicsUnit]::Pixel)
$full.Dispose()
$bmp.Save($Salida, [Drawing.Imaging.ImageFormat]::Png)
$g.Dispose(); $bmp.Dispose()
Remove-Item $listo -ErrorAction SilentlyContinue
Stop-Process -Id $pidHijo -ErrorAction SilentlyContinue
Stop-Process -Id $p.Id -ErrorAction SilentlyContinue
"Captura: $Salida ($w x $hh)"
