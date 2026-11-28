param([string]$Source = (Join-Path $PSScriptRoot '../../tmp/cdi118-research/kiddolink-isolation-v1'))
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$destination = Join-Path $PSScriptRoot '../../public/assets/dungeon/contact-slashes'
New-Item -ItemType Directory -Force -Path $destination | Out-Null
$sequences = @(
  @{ Name='YkWzsT'; Role='horizontal'; Order=@(5,6,0,1,2,3,4); Folder='frames' },
  @{ Name='JIw4Y9'; Role='vertical'; Order=@(12,0,1,2,3,4); Folder='frames' },
  @{ Name='KhnRUy'; Role='diagonal'; Order=@(11,12,0,1,2,3,4); Folder='frames-mirror-x' }
)
$manifest = Get-Content (Join-Path $Source 'manifest.json') -Raw | ConvertFrom-Json
foreach ($sequence in $sequences) {
  $item = $manifest | Where-Object name -EQ $sequence.Name
  $width = $item.cellWidth * ($sequence.Order.Count + 1)
  $height = $item.cellHeight
  # One final transparent cell: CSS steps never wraps into the first frame.
  $atlas = [Drawing.Bitmap]::new($width, $height)
  $graphics = [Drawing.Graphics]::FromImage($atlas)
  $graphics.CompositingMode = [Drawing.Drawing2D.CompositingMode]::SourceCopy
  for ($i = 0; $i -lt $sequence.Order.Count; $i++) {
    $file = Join-Path $Source ('{0}/{1}/frame-{2:D2}.png' -f $sequence.Name,$sequence.Folder,$sequence.Order[$i])
    $frame = [Drawing.Image]::FromFile($file)
    $graphics.DrawImageUnscaled($frame, $i * $item.cellWidth, 0)
    $frame.Dispose()
  }
  $buffer = [IO.MemoryStream]::new()
  $atlas.Save($buffer, [Drawing.Imaging.ImageFormat]::Png)
  $png = [Convert]::ToBase64String($buffer.ToArray())
  # Exact sRGB luminance/gamma transfer validated in preview-red.html; alpha unchanged.
  $svg = @"
<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="$width" height="$height" viewBox="0 0 $width $height"><defs><filter id="red" color-interpolation-filters="sRGB" x="0" y="0" width="100%" height="100%"><feColorMatrix type="matrix" values="0.2126 0.7152 0.0722 0 0 0.2126 0.7152 0.0722 0 0 0.2126 0.7152 0.0722 0 0 0 0 0 1 0"/><feComponentTransfer><feFuncR type="gamma" amplitude="0.65" exponent="1.6" offset="0.32"/><feFuncG type="gamma" amplitude="0.10" exponent="1.6" offset="0.015"/><feFuncB type="gamma" amplitude="0.14" exponent="1.6" offset="0.04"/><feFuncA type="identity"/></feComponentTransfer></filter></defs><image width="$width" height="$height" filter="url(#red)" xlink:href="data:image/png;base64,$png"/></svg>
"@
  [IO.File]::WriteAllText((Join-Path $destination ($sequence.Role + '.svg')), $svg)
  $buffer.Dispose(); $graphics.Dispose(); $atlas.Dispose()
  Write-Output "$($sequence.Role): $($sequence.Order.Count) active frames, $width x $height"
}
