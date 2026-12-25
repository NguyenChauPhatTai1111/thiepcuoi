param([string]$Photo = '')
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$source = 'C:\Users\nguye\Downloads\ilou 11-12'
$root = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
function Read-OrientedPhoto([string]$path) {
    $picture=[Drawing.Image]::FromFile($path)
    if ($picture.PropertyIdList -contains 274) {
        switch ([BitConverter]::ToUInt16($picture.GetPropertyItem(274).Value,0)) {
            3 {$picture.RotateFlip([Drawing.RotateFlipType]::Rotate180FlipNone)}
            6 {$picture.RotateFlip([Drawing.RotateFlipType]::Rotate90FlipNone)}
            8 {$picture.RotateFlip([Drawing.RotateFlipType]::Rotate270FlipNone)}
        }
    }
    return $picture
}
if ($Photo) {
    $picture=Read-OrientedPhoto (Join-Path $source $Photo)
    $scale=[Math]::Min(1.0,1600/[double][Math]::Max($picture.Width,$picture.Height))
    $bitmap=[Drawing.Bitmap]::new([int]($picture.Width*$scale),[int]($picture.Height*$scale))
    $graphics=[Drawing.Graphics]::FromImage($bitmap)
    $parameters=[Drawing.Imaging.EncoderParameters]::new(1)
    try {
        $graphics.InterpolationMode=[Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
        $graphics.DrawImage($picture,0,0,$bitmap.Width,$bitmap.Height)
        $parameters.Param[0]=[Drawing.Imaging.EncoderParameter]::new([Drawing.Imaging.Encoder]::Quality,[long]88)
        $codec=[Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object MimeType -eq 'image/jpeg'
        $bitmap.Save((Join-Path $root 'assets\photos\bride-front.jpg'),$codec,$parameters)
        Write-Output "bride-front.jpg <- $Photo ($($bitmap.Width)x$($bitmap.Height))"
    } finally {$parameters.Dispose();$graphics.Dispose();$bitmap.Dispose();$picture.Dispose()}
} else {
    $photos=Get-ChildItem -LiteralPath $source -File | Where-Object { $_.BaseName -match '^DSC_02[0-5][0-9]$' } | Sort-Object Name
    $columns=10; $rows=[int][Math]::Ceiling($photos.Count/[double]$columns)
    $sheet=[Drawing.Bitmap]::new($columns*150,$rows*205)
    $graphics=[Drawing.Graphics]::FromImage($sheet)
    $font=[Drawing.Font]::new('Arial',10)
    try {
        $graphics.Clear([Drawing.Color]::FromArgb(245,244,239))
        $graphics.InterpolationMode=[Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
        for($i=0;$i -lt $photos.Count;$i++) {
            $picture=Read-OrientedPhoto $photos[$i].FullName
            try {
                $scale=[Math]::Min(145/[double]$picture.Width,175/[double]$picture.Height)
                $width=[int]($picture.Width*$scale);$height=[int]($picture.Height*$scale)
                $x=($i%$columns)*150;$y=[int][Math]::Floor($i/[double]$columns)*205
                $graphics.DrawImage($picture,[int]($x+(150-$width)/2),$y,$width,$height)
                $graphics.DrawString($photos[$i].Name,$font,[Drawing.Brushes]::Black,[single]($x+18),[single]($y+179))
            } finally {$picture.Dispose()}
        }
        $sheet.Save((Join-Path $root 'design-preview\bride-options.jpg'),[Drawing.Imaging.ImageFormat]::Jpeg)
        Write-Output "Prepared $($photos.Count) portrait candidates"
    } finally {$font.Dispose();$graphics.Dispose();$sheet.Dispose()}
}
