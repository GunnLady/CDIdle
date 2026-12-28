# Places a transparent sprite on flat magenta, enlarged, as the reference of an image edit.
param(
  [Parameter(Mandatory = $true)] [string]$InputPath,
  [Parameter(Mandatory = $true)] [string]$OutputPath,
  [int]$Width = 1152
)
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Drawing
$source = [Drawing.Image]::FromFile((Resolve-Path -LiteralPath $InputPath).Path)
try {
  # The model works on multiples of 16 pixels.
  $w = [int]([Math]::Round($Width / 16.0) * 16)
  $h = [int]([Math]::Round($w * $source.Height / $source.Width / 16.0) * 16)
  $target = New-Object Drawing.Bitmap $w, $h, ([Drawing.Imaging.PixelFormat]::Format24bppRgb)
  $graphics = [Drawing.Graphics]::FromImage($target)
  $graphics.Clear([Drawing.Color]::FromArgb(255, 0, 255))
  $graphics.InterpolationMode = "HighQualityBicubic"
  $graphics.DrawImage($source, 0, 0, $w, $h)
  $full = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($OutputPath)
  New-Item -ItemType Directory -Force (Split-Path $full) | Out-Null
  $target.Save($full, [Drawing.Imaging.ImageFormat]::Png)
  "$full ($w x $h)"
} finally {
  if ($graphics) { $graphics.Dispose() }
  if ($target) { $target.Dispose() }
  $source.Dispose()
}
