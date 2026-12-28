$ErrorActionPreference = 'Stop'

Add-Type -AssemblyName System.Drawing

$repositoryDirectory = Split-Path -Parent $PSScriptRoot
$mobileAssets = Join-Path $repositoryDirectory 'mobile\assets'
$desktopAssets = Join-Path $repositoryDirectory 'desktop\assets'
New-Item -ItemType Directory -Path $mobileAssets,$desktopAssets -Force | Out-Null

$size = 1024
$bitmap = [System.Drawing.Bitmap]::new($size, $size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$graphics = [System.Drawing.Graphics]::FromImage($bitmap)
$graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
$graphics.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality

try {
  $background = [System.Drawing.Drawing2D.LinearGradientBrush]::new(
    [System.Drawing.Rectangle]::new(0, 0, $size, $size),
    [System.Drawing.Color]::FromArgb(255, 35, 31, 48),
    [System.Drawing.Color]::FromArgb(255, 16, 17, 24),
    70.0
  )
  $graphics.FillRectangle($background, 0, 0, $size, $size)
  $background.Dispose()

  $glowPath = [System.Drawing.Drawing2D.GraphicsPath]::new()
  $glowPath.AddEllipse(160, 125, 700, 750)
  $glow = [System.Drawing.Drawing2D.PathGradientBrush]::new($glowPath)
  $glow.CenterColor = [System.Drawing.Color]::FromArgb(70, 113, 91, 164)
  $glow.SurroundColors = @([System.Drawing.Color]::FromArgb(0, 25, 21, 36))
  $graphics.FillPath($glow, $glowPath)
  $glow.Dispose()
  $glowPath.Dispose()

  $orbitPen = [System.Drawing.Pen]::new([System.Drawing.Color]::FromArgb(255, 232, 194, 117), 17)
  $orbitPen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
  $orbitPen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
  $orbitState = $graphics.Save()
  $graphics.TranslateTransform(512, 510)
  $graphics.RotateTransform(-28)
  $graphics.DrawEllipse($orbitPen, -326, -225, 652, 450)
  $graphics.Restore($orbitState)
  $orbitPen.Dispose()

  $knight = [System.Drawing.Drawing2D.GraphicsPath]::new()
  $knight.StartFigure()
  $knight.AddLine(337, 738, 686, 738)
  $knight.AddBezier(686, 738, 679, 696, 671, 661, 645, 628)
  $knight.AddBezier(645, 628, 619, 600, 587, 577, 575, 538)
  $knight.AddBezier(575, 538, 605, 520, 623, 500, 635, 478)
  $knight.AddBezier(635, 478, 675, 468, 701, 443, 698, 416)
  $knight.AddBezier(698, 416, 678, 396, 651, 402, 626, 393)
  $knight.AddBezier(626, 393, 598, 383, 584, 347, 578, 311)
  $knight.AddBezier(578, 311, 570, 270, 532, 232, 490, 218)
  $knight.AddBezier(490, 218, 464, 254, 437, 274, 406, 280)
  $knight.AddBezier(406, 280, 385, 259, 363, 245, 340, 243)
  $knight.AddBezier(340, 243, 307, 276, 297, 322, 304, 362)
  $knight.AddBezier(304, 362, 309, 398, 335, 430, 359, 452)
  $knight.AddBezier(359, 452, 388, 481, 412, 515, 410, 551)
  $knight.AddBezier(410, 551, 407, 596, 377, 625, 355, 662)
  $knight.AddBezier(355, 662, 338, 691, 330, 716, 337, 738)
  $knight.CloseFigure()

  $knightFill = [System.Drawing.Drawing2D.LinearGradientBrush]::new(
    [System.Drawing.Rectangle]::new(290, 210, 430, 540),
    [System.Drawing.Color]::FromArgb(255, 224, 214, 255),
    [System.Drawing.Color]::FromArgb(255, 144, 129, 214),
    20.0
  )
  $graphics.FillPath($knightFill, $knight)
  $outline = [System.Drawing.Pen]::new([System.Drawing.Color]::FromArgb(255, 79, 69, 112), 12)
  $outline.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round
  $graphics.DrawPath($outline, $knight)
  $knightFill.Dispose()
  $outline.Dispose()
  $knight.Dispose()

  $eyeBrush = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(255, 39, 34, 55))
  $graphics.FillEllipse($eyeBrush, 594, 351, 20, 20)
  $eyeBrush.Dispose()

  $manePen = [System.Drawing.Pen]::new([System.Drawing.Color]::FromArgb(255, 118, 101, 177), 17)
  $manePen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
  $manePen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
  $graphics.DrawLine($manePen, 369, 319, 414, 353)
  $graphics.DrawLine($manePen, 357, 371, 411, 401)
  $graphics.DrawLine($manePen, 377, 424, 421, 450)
  $manePen.Dispose()

  $baseBrush = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(255, 233, 198, 125))
  $basePath = [System.Drawing.Drawing2D.GraphicsPath]::new()
  $basePath.AddArc(342, 719, 36, 36, 180, 90)
  $basePath.AddArc(648, 719, 36, 36, 270, 90)
  $basePath.AddArc(648, 722, 36, 36, 0, 90)
  $basePath.AddArc(342, 722, 36, 36, 90, 90)
  $basePath.CloseFigure()
  $graphics.FillPath($baseBrush, $basePath)
  $basePath.Dispose()
  $baseBrush.Dispose()

  $starBrush = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(255, 255, 226, 158))
  $graphics.FillEllipse($starBrush, 211, 465, 30, 30)
  $graphics.FillEllipse($starBrush, 778, 532, 23, 23)
  $graphics.FillEllipse($starBrush, 744, 280, 15, 15)
  $starBrush.Dispose()

  $mobileIcon = Join-Path $mobileAssets 'orbit-chess-icon.png'
  $bitmap.Save($mobileIcon, [System.Drawing.Imaging.ImageFormat]::Png)

  Copy-Item -LiteralPath $mobileIcon -Destination (Join-Path $desktopAssets 'orbit-chess-icon.png') -Force
  $smallBitmap = [System.Drawing.Bitmap]::new(256, 256, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $smallGraphics = [System.Drawing.Graphics]::FromImage($smallBitmap)
  $smallGraphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
  $smallGraphics.DrawImage($bitmap, 0, 0, 256, 256)
  $pngStream = [System.IO.MemoryStream]::new()
  $smallBitmap.Save($pngStream, [System.Drawing.Imaging.ImageFormat]::Png)
  $pngBytes = $pngStream.ToArray()
  $iconPath = Join-Path $desktopAssets 'orbit-chess-icon.ico'
  $fileStream = [System.IO.File]::Create($iconPath)
  $writer = [System.IO.BinaryWriter]::new($fileStream)
  $writer.Write([UInt16]0)
  $writer.Write([UInt16]1)
  $writer.Write([UInt16]1)
  $writer.Write([Byte]0)
  $writer.Write([Byte]0)
  $writer.Write([Byte]0)
  $writer.Write([Byte]0)
  $writer.Write([UInt16]1)
  $writer.Write([UInt16]32)
  $writer.Write([UInt32]$pngBytes.Length)
  $writer.Write([UInt32]22)
  $writer.Write($pngBytes)
  $writer.Dispose()
  $fileStream.Dispose()
  $pngStream.Dispose()
  $smallGraphics.Dispose()
  $smallBitmap.Dispose()

  Write-Host "Created mobile icon: $mobileIcon"
  Write-Host "Created Windows icon: $iconPath"
} finally {
  $graphics.Dispose()
  $bitmap.Dispose()
}
