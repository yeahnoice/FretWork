# Draws the app icons (a guitar pick on a paper background) as PNG files.
# Run from the app folder:  powershell -ExecutionPolicy Bypass -File tools\make-icons.ps1
Add-Type -AssemblyName System.Drawing

function New-Icon([int]$size, [string]$path, [double]$scale) {
  $bmp = New-Object System.Drawing.Bitmap $size, $size
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.Clear([System.Drawing.Color]::FromArgb(255, 248, 245, 240))

  $s = $size * $scale          # pick height
  $w = $s * 0.92               # pick width
  $cx = $size / 2.0
  $top = ($size - $s) / 2.0
  $p = New-Object System.Drawing.Drawing2D.GraphicsPath
  # Rounded-triangle guitar pick
  $p.AddBezier(
    [single]$cx, [single]($top + $s),
    [single]($cx - $w * 0.30), [single]($top + $s * 0.78),
    [single]($cx - $w * 0.55), [single]($top + $s * 0.42),
    [single]($cx - $w * 0.47), [single]($top + $s * 0.16))
  $p.AddBezier(
    [single]($cx - $w * 0.47), [single]($top + $s * 0.16),
    [single]($cx - $w * 0.38), [single]($top - $s * 0.02),
    [single]($cx + $w * 0.38), [single]($top - $s * 0.02),
    [single]($cx + $w * 0.47), [single]($top + $s * 0.16))
  $p.AddBezier(
    [single]($cx + $w * 0.47), [single]($top + $s * 0.16),
    [single]($cx + $w * 0.55), [single]($top + $s * 0.42),
    [single]($cx + $w * 0.30), [single]($top + $s * 0.78),
    [single]$cx, [single]($top + $s))
  $p.CloseFigure()
  $brush = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 181, 83, 47))
  $g.FillPath($brush, $p)

  # Three "strings" across the pick
  $pen = New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(255, 248, 245, 240)), ([single]($size * 0.018))
  foreach ($k in 0.30, 0.42, 0.54) {
    $y = $top + $s * $k
    $g.DrawLine($pen, [single]($cx - $w * 0.30), [single]$y, [single]($cx + $w * 0.30), [single]$y)
  }
  $dot = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 248, 245, 240))
  $r = $size * 0.045
  $g.FillEllipse($dot, [single]($cx - $r), [single]($top + $s * 0.42 - $r), [single]($r * 2), [single]($r * 2))

  $bmp.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose(); $bmp.Dispose()
}

$dir = Join-Path $PSScriptRoot '..\icons'
New-Icon 192 (Join-Path $dir 'icon-192.png') 0.72
New-Icon 512 (Join-Path $dir 'icon-512.png') 0.72
New-Icon 512 (Join-Path $dir 'icon-maskable-512.png') 0.52
Write-Output 'Icons written.'
