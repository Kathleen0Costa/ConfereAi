Add-Type -AssemblyName System.Drawing
$iconRoot = Join-Path $PSScriptRoot "../public"
foreach ($size in @(192, 512)) {
    $bitmap = [System.Drawing.Bitmap]::new($size, $size)
    $canvas = [System.Drawing.Graphics]::FromImage($bitmap)
    $canvas.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $canvas.ScaleTransform($size / 100.0, $size / 100.0)
    $canvas.Clear([System.Drawing.ColorTranslator]::FromHtml("#644362"))
    $ink = [System.Drawing.ColorTranslator]::FromHtml("#F7EDF6")
    $pen = [System.Drawing.Pen]::new($ink, 4)
    $pen.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round
    $outer = [System.Drawing.PointF[]]@(
        [System.Drawing.PointF]::new(50, 23), [System.Drawing.PointF]::new(74, 36),
        [System.Drawing.PointF]::new(74, 64), [System.Drawing.PointF]::new(50, 77),
        [System.Drawing.PointF]::new(26, 64), [System.Drawing.PointF]::new(26, 36)
    )
    $canvas.DrawPolygon($pen, $outer)
    $canvas.DrawLine($pen, 26, 36, 50, 49)
    $canvas.DrawLine($pen, 74, 36, 50, 49)
    $canvas.DrawLine($pen, 50, 49, 50, 77)
    $bitmap.Save((Join-Path $iconRoot "confere-$size.png"), [System.Drawing.Imaging.ImageFormat]::Png)
    $pen.Dispose()
    $canvas.Dispose()
    $bitmap.Dispose()
}
