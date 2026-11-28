# Procedural pixel-art rock shards for Earthen Fist (CDI-119), validated as preview "A4".
# Deterministic: same parameters, same atlas. No third-party source.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$destination = Join-Path $PSScriptRoot '../../public/assets/dungeon/contact-impacts'
New-Item -ItemType Directory -Force -Path $destination | Out-Null

$cell = 128; $pixel = 2; $originX = 64; $originY = 62
$frames = 13          # 30 ms each in Normal
$tau = 3.2; $gravity = 0.06; $fadeFrames = 4
$palette = @($null, '#2a1c12', '#5a4030', '#8a6a4a', '#b89a70', '#dcc49c') | ForEach-Object { if ($_) { [Drawing.ColorTranslator]::FromHtml($_) } else { $null } }

function ConvertTo-Grid([string[]]$rows) { , @($rows | ForEach-Object { , ([int[]]($_.ToCharArray() | ForEach-Object { [int]::Parse($_) })) }) }
# Lozenges pointing right (H) and up-right (D): large, then small.
$shards = @{
  H = @((ConvertTo-Grid @('0011000','0145100','1345431','0123310','0001100')), (ConvertTo-Grid @('01100','14531','01221','00110')))
  D = @((ConvertTo-Grid @('000011','001451','014531','135310','123100','110000')), (ConvertTo-Grid @('00011','00151','01431','13310','11000')))
}
function Rotate-Grid($grid, [int]$turns) {
  for ($t = 0; $t -lt $turns; $t++) {
    $h = $grid.Count; $w = $grid[0].Count
    $source = $grid
    $grid = @(for ($x = 0; $x -lt $w; $x++) { , ([int[]]$(for ($y = 0; $y -lt $h; $y++) { $source[$h - 1 - $y][$x] })) })
  }
  , $grid
}
function Get-JsRound([double]$v) { [math]::Floor($v + 0.5) }

# radial(12, 14, ..., seed 2) from the preview; sizes alternate large/small.
$count = 12; $speed = 14; $seed = 2
$rocks = for ($i = 0; $i -lt $count; $i++) {
  $jitter = (($i * 37 + $seed * 11) % 10) / 10 - 0.5
  $angle = -[math]::PI / 2 + ($i / $count) * [math]::PI * 2 + $jitter * 0.5
  $sp = $speed * (0.75 + (($i * 53 + $seed) % 10) / 20)
  $vx = [math]::Cos($angle) * $sp; $vy = [math]::Sin($angle) * $sp
  $k = ((([int](Get-JsRound ([math]::Atan2($vy, $vx) / ([math]::PI / 4)))) % 8) + 8) % 8
  $size = $i % 2
  $grid = if ($k % 2 -eq 0) { Rotate-Grid $shards.H[$size] ($k / 2) } else { Rotate-Grid $shards.D[$size] ((((($k - 7) / 2) % 4) + 4) % 4) }
  [pscustomobject]@{ Vx = $vx; Vy = $vy; Grid = $grid }
}

# One final transparent cell: CSS steps never wraps into the first frame.
$atlas = [Drawing.Bitmap]::new($cell * ($frames + 1), $cell)
for ($f = 0; $f -lt $frames; $f++) {
  $alpha = if ($f -lt $frames - $fadeFrames) { 1 } else { [math]::Max(0.0, ($frames - $f) / $fadeFrames) }
  $d = $tau * (1 - [math]::Exp(-$f / $tau))
  foreach ($rock in $rocks) {
    $px = $originX + $rock.Vx * $d; $py = $originY + $rock.Vy * $d + 0.5 * $gravity * $f * $f
    $h = $rock.Grid.Count; $w = $rock.Grid[0].Count
    $ox = (Get-JsRound (($px - $w * $pixel / 2) / $pixel)) * $pixel
    $oy = (Get-JsRound (($py - $h * $pixel / 2) / $pixel)) * $pixel
    for ($y = 0; $y -lt $h; $y++) { for ($x = 0; $x -lt $w; $x++) {
      $v = $rock.Grid[$y][$x]; if ($v -eq 0) { continue }
      $color = [Drawing.Color]::FromArgb([int][math]::Round(255 * $alpha), $palette[$v])
      for ($sy = 0; $sy -lt $pixel; $sy++) { for ($sx = 0; $sx -lt $pixel; $sx++) {
        $ax = $ox + $x * $pixel + $sx; $ay = $oy + $y * $pixel + $sy
        if ($ax -ge 0 -and $ax -lt $cell -and $ay -ge 0 -and $ay -lt $cell) { $atlas.SetPixel($f * $cell + $ax, $ay, $color) }
      } }
    } }
  }
}
$atlas.Save((Join-Path $destination 'earth-shards.png'), [Drawing.Imaging.ImageFormat]::Png)
$atlas.Dispose()
Write-Output "earth-shards: $frames active frames, $($cell * ($frames + 1)) x $cell"
