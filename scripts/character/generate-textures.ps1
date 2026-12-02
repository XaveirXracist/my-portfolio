$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Drawing

$outDir = Join-Path $PSScriptRoot "textures"
if (-not (Test-Path $outDir)) {
  New-Item -ItemType Directory -Path $outDir -Force | Out-Null
}

function New-RoundedRectPath {
  param([float]$x, [float]$y, [float]$w, [float]$h, [float]$r)
  $path = New-Object System.Drawing.Drawing2D.GraphicsPath
  $d = $r * 2
  $path.AddArc($x, $y, $d, $d, 180, 90)
  $path.AddArc($x + $w - $d, $y, $d, $d, 270, 90)
  $path.AddArc($x + $w - $d, $y + $h - $d, $d, $d, 0, 90)
  $path.AddArc($x, $y + $h - $d, $d, $d, 90, 90)
  $path.CloseFigure()
  return $path
}

function New-Canvas {
  $bmp = New-Object System.Drawing.Bitmap(128, 128, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.Clear([System.Drawing.Color]::Transparent)
  return @($bmp, $g)
}

function Save-Canvas {
  param($bmp, $g, [string]$filename)
  $fullPath = Join-Path $outDir $filename
  $bmp.Save($fullPath, [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose()
  $bmp.Dispose()
}

# 1. Bandage plaster (128x128 with plaster strip centered vertically, ~2.14:1 aspect)
$bmp, $g = New-Canvas
$bx = 4.0; $by = 34.0; $bw = 120.0; $bh = 60.0; $br = 22.0
$bandPath = New-RoundedRectPath $bx $by $bw $bh $br
$bandBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
  [System.Drawing.PointF]::new(0, $by),
  [System.Drawing.PointF]::new(0, $by + $bh),
  [System.Drawing.Color]::FromArgb(255, 240, 206, 172),
  [System.Drawing.Color]::FromArgb(255, 217, 174, 134)
)
$g.FillPath($bandBrush, $bandPath)

# Subtle gauze pad in center
$padPath = New-RoundedRectPath 38 40 52 48 8
$padBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(75, 255, 238, 215))
$g.FillPath($padBrush, $padPath)
$padPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(70, 168, 125, 88), 1.5)
$g.DrawPath($padPen, $padPath)

# Micropores on left and right wings
$poreBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(85, 160, 118, 82))
$wingXs = @(15, 24, 32, 95, 103, 111)
$wingYs = @(46, 56, 66, 76)
foreach ($px in $wingXs) {
  foreach ($py in $wingYs) {
    # Skip corners outside rounded cap
    if (($px -eq 15 -or $px -eq 111) -and ($py -eq 46 -or $py -eq 76)) { continue }
    $g.FillEllipse($poreBrush, [float]($px - 1.5), [float]($py - 1.5), 3.0, 3.0)
  }
}

# Crisp "X" mark in center
$xPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(215, 152, 108, 74), 4.5)
$xPen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
$xPen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
$g.DrawLine($xPen, 54.0, 54.0, 74.0, 74.0)
$g.DrawLine($xPen, 74.0, 54.0, 54.0, 74.0)

# Subtle dark outline around plaster
$outPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(140, 155, 112, 78), 2.2)
$g.DrawPath($outPen, $bandPath)

$bandPath.Dispose(); $bandBrush.Dispose(); $padPath.Dispose(); $padBrush.Dispose()
$padPen.Dispose(); $poreBrush.Dispose(); $xPen.Dispose(); $outPen.Dispose()
Save-Canvas $bmp $g "bandage.png"

# 2. Figma logo sticker (128x128)
$bmp, $g = New-Canvas
$u = 34.0
$ox = 64.0 - $u
$oy = 64.0 - ($u * 1.5)

# Helper for capsule / circle parts
function Fill-RoundedPart {
  param($g, [System.Drawing.Color]$col, [float]$x, [float]$y, [float]$w, [float]$h, [float]$tl, [float]$tr, [float]$br, [float]$bl)
  $p = New-Object System.Drawing.Drawing2D.GraphicsPath
  if ($tl -gt 0) { $p.AddArc($x, $y, $tl*2, $tl*2, 180, 90) } else { $p.AddLine($x, $y, $x, $y) }
  if ($tr -gt 0) { $p.AddArc($x + $w - $tr*2, $y, $tr*2, $tr*2, 270, 90) } else { $p.AddLine($x + $w, $y, $x + $w, $y) }
  if ($br -gt 0) { $p.AddArc($x + $w - $br*2, $y + $h - $br*2, $br*2, $br*2, 0, 90) } else { $p.AddLine($x + $w, $y + $h, $x + $w, $y + $h) }
  if ($bl -gt 0) { $p.AddArc($x, $y + $h - $bl*2, $bl*2, $bl*2, 90, 90) } else { $p.AddLine($x, $y + $h, $x, $y + $h) }
  $p.CloseFigure()
  $b = New-Object System.Drawing.SolidBrush($col)
  $g.FillPath($b, $p)
  $b.Dispose(); $p.Dispose()
}

$r = $u / 2.0
# Top-left red-orange
Fill-RoundedPart $g ([System.Drawing.Color]::FromArgb(255, 242, 78, 30)) $ox $oy $u $u $r 0 0 $r
# Top-right coral
Fill-RoundedPart $g ([System.Drawing.Color]::FromArgb(255, 255, 114, 98)) ($ox + $u) $oy $u $u 0 $r $r 0
# Mid-left purple
Fill-RoundedPart $g ([System.Drawing.Color]::FromArgb(255, 162, 89, 255)) $ox ($oy + $u) $u $u $r 0 0 $r
# Mid-right cyan circle
Fill-RoundedPart $g ([System.Drawing.Color]::FromArgb(255, 26, 188, 254)) ($ox + $u) ($oy + $u) $u $u $r $r $r $r
# Bottom-left green teardrop
Fill-RoundedPart $g ([System.Drawing.Color]::FromArgb(255, 10, 207, 131)) $ox ($oy + $u * 2) $u $u $r 0 $r $r
Save-Canvas $bmp $g "sticker-figma.png"

# Helper for Adobe tiles (Pr / Ae)
function Make-AdobeTile {
  param([string]$label, [string]$filename)
  $bmp, $g = New-Canvas
  $tilePath = New-RoundedRectPath 12 12 104 104 22
  $bgBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 0, 0, 91))
  $g.FillPath($bgBrush, $tilePath)
  $borderPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(220, 153, 153, 255), 3.0)
  $g.DrawPath($borderPen, $tilePath)

  $font = New-Object System.Drawing.Font("Segoe UI", 42, [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
  $textBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 153, 153, 255))
  $sf = New-Object System.Drawing.StringFormat
  $sf.Alignment = [System.Drawing.StringAlignment]::Center
  $sf.LineAlignment = [System.Drawing.StringAlignment]::Center
  $rect = New-Object System.Drawing.RectangleF(12, 14, 104, 104)
  $g.DrawString($label, $font, $textBrush, $rect, $sf)

  $tilePath.Dispose(); $bgBrush.Dispose(); $borderPen.Dispose()
  $font.Dispose(); $textBrush.Dispose(); $sf.Dispose()
  Save-Canvas $bmp $g $filename
}

# 3. Premiere "Pr" tile
Make-AdobeTile "Pr" "sticker-pr.png"

# 4. After Effects "Ae" tile
Make-AdobeTile "Ae" "sticker-ae.png"

# 5. Claude starburst (orange #d97757)
$bmp, $g = New-Canvas
$cx = 64.0; $cy = 64.0
$rayPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 224, 116, 78), 7.5)
$rayPen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
$rayPen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
$numRays = 12
for ($i = 0; $i -lt $numRays; $i++) {
  $angle = ($i * 2.0 * [Math]::PI) / $numRays + 0.14
  $len = if ($i % 2 -eq 0) { 46.0 } else { 37.0 }
  $x2 = $cx + [Math]::Cos($angle) * $len
  $y2 = $cy + [Math]::Sin($angle) * $len
  $g.DrawLine($rayPen, [float]$cx, [float]$cy, [float]$x2, [float]$y2)
}
$coreBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 224, 116, 78))
$g.FillEllipse($coreBrush, $cx - 11.0, $cy - 11.0, 22.0, 22.0)
$rayPen.Dispose(); $coreBrush.Dispose()
Save-Canvas $bmp $g "sticker-claude.png"

# 6. Antigravity black rounded tile with white A-chevron
$bmp, $g = New-Canvas
$agPath = New-RoundedRectPath 12 12 104 104 24
$agBg = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 22, 19, 27))
$g.FillPath($agBg, $agPath)
$agBorder = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(140, 255, 255, 255), 2.0)
$g.DrawPath($agBorder, $agPath)

# Crisp white Antigravity A-chevron arch
$chevPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 248, 248, 255), 11.5)
$chevPen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
$chevPen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
$chevPen.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round
$pts = [System.Drawing.PointF[]]@(
  [System.Drawing.PointF]::new(36, 86),
  [System.Drawing.PointF]::new(64, 38),
  [System.Drawing.PointF]::new(92, 86)
)
$g.DrawLines($chevPen, $pts)
# Subtle inner floating arc bar like Antigravity A-mark
$barPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 248, 248, 255), 7.5)
$barPen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
$barPen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
$g.DrawArc($barPen, 44, 65, 40, 18, 200, 140)

$agPath.Dispose(); $agBg.Dispose(); $agBorder.Dispose(); $chevPen.Dispose(); $barPen.Dispose()
Save-Canvas $bmp $g "sticker-antigravity.png"

# 7. Soft radial blush alpha texture (white RGB + smooth radial alpha so material baseColor tints it #ff7aa8)
$bmp = New-Object System.Drawing.Bitmap(128, 128, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
for ($y = 0; $y -lt 128; $y++) {
  for ($x = 0; $x -lt 128; $x++) {
    $dx = ($x - 63.5) / 60.0
    $dy = ($y - 63.5) / 60.0
    $d = [Math]::Sqrt($dx * $dx + $dy * $dy)
    $t = [Math]::Max(0.0, 1.0 - $d)
    # Smooth cubic falloff
    $alpha = [int][Math]::Round(255.0 * ($t * $t * (3.0 - 2.0 * $t)) * 0.85)
    $bmp.SetPixel($x, $y, [System.Drawing.Color]::FromArgb($alpha, 255, 255, 255))
  }
}
$bmp.Save((Join-Path $outDir "blush.png"), [System.Drawing.Imaging.ImageFormat]::Png)
$bmp.Dispose()

Write-Host "Generated 7 character textures in $outDir"
