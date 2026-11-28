param([string]$Source = (Join-Path $PSScriptRoot '../../tmp/untied-gigapack/extracted/Super Pixel Effects Gigapack (Free Version)/PNG'))
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$destination = Join-Path $PSScriptRoot '../../public/assets/dungeon/contact-impacts'
New-Item -ItemType Directory -Force -Path $destination | Out-Null
# Super Pixel Effects Gigapack (Free Version) v3.3.0 - Will Tice / unTied Games.
$sequences = @(
  @{ Role='neutral-hit'; Folder='Impacts/symmetrical_impact_001/symmetrical_impact_001_large_yellow' }
)
foreach ($sequence in $sequences) {
  $frames = Get-ChildItem -LiteralPath (Join-Path $Source $sequence.Folder) -Filter 'frame*.png' | Sort-Object Name
  if ($frames.Count -eq 0) { throw "No frames in $($sequence.Folder)" }
  $first = [Drawing.Image]::FromFile($frames[0].FullName)
  $cell = $first.Width; $height = $first.Height
  $first.Dispose()
  # One final transparent cell: CSS steps never wraps into the first frame.
  $width = $cell * ($frames.Count + 1)
  $atlas = [Drawing.Bitmap]::new($width, $height)
  $graphics = [Drawing.Graphics]::FromImage($atlas)
  $graphics.CompositingMode = [Drawing.Drawing2D.CompositingMode]::SourceCopy
  for ($i = 0; $i -lt $frames.Count; $i++) {
    $frame = [Drawing.Image]::FromFile($frames[$i].FullName)
    if ($frame.Width -ne $cell -or $frame.Height -ne $height) { throw "Frame size mismatch: $($frames[$i].Name)" }
    $graphics.DrawImageUnscaled($frame, $i * $cell, 0)
    $frame.Dispose()
  }
  $atlas.Save((Join-Path $destination ($sequence.Role + '.png')), [Drawing.Imaging.ImageFormat]::Png)
  $graphics.Dispose(); $atlas.Dispose()
  Write-Output "$($sequence.Role): $($frames.Count) active frames, $width x $height"
}
