# Procedural pixel-art leaves for Zephyr Strike (CDI-119), validated as preview "G1".
# Deterministic: same parameters, same atlas. No third-party source.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$destination = Join-Path $PSScriptRoot '../../public/assets/dungeon/contact-impacts'
New-Item -ItemType Directory -Force -Path $destination | Out-Null

$cell = 128; $pixel = 2; $center = 64
$frames = 15; $frameMs = 30; $durationMs = 450   # 450 ms of motion in Normal
$palette = @($null, '#2f4a26', '#5e8f3e', '#8fc45a', '#c8ec8a') | ForEach-Object { if ($_) { [Drawing.ColorTranslator]::FromHtml($_) } else { $null } }
# Three flutter poses: pointed leaves with a stem.
$poses = @(
  @('0000111','0011441','0144331','1443310','1333100','2110000'),
  @('0111100','1444411','2333331','0112210'),
  @('1110000','1441100','1334410','0133441','0013331','0000112')
)
function Get-JsRound([double]$v) { [math]::Floor($v + 0.5) }
function Get-Ease([double]$t) { 1 - [math]::Pow(1 - $t, 3) }

# One final transparent cell: CSS steps never wraps into the first frame.
$atlas = [Drawing.Bitmap]::new($cell * ($frames + 1), $cell)
for ($f = 0; $f -lt $frames; $f++) {
  $t = $f * $frameMs / $durationMs
  $k = Get-Ease ([math]::Min(1.0, $t / 0.6))
  $alpha = if ($t -lt 0.6) { 1 } else { [math]::Max(0.0, 1 - ($t - 0.6) / 0.4) }
  for ($i = 0; $i -lt 8; $i++) {
    $angle = -[math]::PI / 2 + $i * 0.8 + 0.2
    $d = 8 + $k * (32 + ($i % 3) * 6)
    $x0 = $center + [math]::Cos($angle) * $d + [math]::Sin($t * 12 + $i) * 3
    $y0 = $center + [math]::Sin($angle) * $d + $t * 10
    $rows = $poses[($i + [math]::Floor($t * 10)) % $poses.Count]
    for ($y = 0; $y -lt $rows.Count; $y++) { for ($x = 0; $x -lt $rows[$y].Length; $x++) {
      $v = [int]::Parse($rows[$y][$x]); if ($v -eq 0) { continue }
      $color = [Drawing.Color]::FromArgb([int][math]::Round(255 * $alpha), $palette[$v])
      $ox = (Get-JsRound (($x0 + $x * $pixel) / $pixel)) * $pixel
      $oy = (Get-JsRound (($y0 + $y * $pixel) / $pixel)) * $pixel
      for ($sy = 0; $sy -lt $pixel; $sy++) { for ($sx = 0; $sx -lt $pixel; $sx++) {
        $ax = $ox + $sx; $ay = $oy + $sy
        if ($ax -ge 0 -and $ax -lt $cell -and $ay -ge 0 -and $ay -lt $cell) { $atlas.SetPixel($f * $cell + $ax, $ay, $color) }
      } }
    } }
  }
}
$atlas.Save((Join-Path $destination 'zephyr-leaves.png'), [Drawing.Imaging.ImageFormat]::Png)
$atlas.Dispose()
Write-Output "zephyr-leaves: $frames active frames, $($cell * ($frames + 1)) x $cell"
