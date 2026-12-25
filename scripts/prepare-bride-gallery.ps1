param([switch]$Preview)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$source = 'C:\Users\nguye\Downloads\ilou 11-12'
$root = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
function Read-Photo([string]$path) {
    $picture = [Drawing.Image]::FromFile($path)
    if ($picture.PropertyIdList -contains 274) {
        switch ([BitConverter]::ToUInt16($picture.GetPropertyItem(274).Value,0)) {
            3 {$picture.RotateFlip([Drawing.RotateFlipType]::Rotate180FlipNone)}
            6 {$picture.RotateFlip([Drawing.RotateFlipType]::Rotate90FlipNone)}
            8 {$picture.RotateFlip([Drawing.RotateFlipType]::Rotate270FlipNone)}
        }
    }
    return $picture
}
if ($Preview) {
    $photos = @(Get-ChildItem -LiteralPath $source -File | Where-Object {
        $_.BaseName -match '^DSC_(04[3-6][0-9]|98[2-9][0-9])$'
    } | Sort-Object Name)
    $columns = 10; $cell = 160; $rowHeight = 215
    $sheet = [Drawing.Bitmap]::new($columns*$cell,[int][Math]::Ceiling($photos.Count/10.0)*$rowHeight)
    $graphics = [Drawing.Graphics]::FromImage($sheet)
    $font = [Drawing.Font]::new('Arial',10)
    try {
        $graphics.Clear([Drawing.Color]::White)
        $graphics.InterpolationMode = [Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
        for ($i=0; $i -lt $photos.Count; $i++) {
            $picture = Read-Photo $photos[$i].FullName
            try {
                $scale = [Math]::Min(154.0/$picture.Width,185.0/$picture.Height)
                $w = [int]($picture.Width*$scale); $h = [int]($picture.Height*$scale)
                $x = ($i%10)*$cell; $y = [int][Math]::Floor($i/10.0)*$rowHeight
                $graphics.DrawImage($picture,[int]($x+($cell-$w)/2),$y,$w,$h)
                $graphics.DrawString($photos[$i].BaseName,$font,[Drawing.Brushes]::Black,[single]($x+20),[single]($y+189))
            } finally {$picture.Dispose()}
        }
        $sheet.Save((Join-Path $root 'design-preview\bride-gallery-options.jpg'),[Drawing.Imaging.ImageFormat]::Jpeg)
        Write-Output "Prepared $($photos.Count) candidates"
    } finally {$font.Dispose();$graphics.Dispose();$sheet.Dispose()}
    exit
}

# Explicitly curated solo portraits; beach photographs lead the collection.
$selected = @(464,449,455,461,445,465,454,459,452,457,458,443,444,447,448,9871,9828,9833,9838,9843,9848,9853,9858,9864,9876,9881,9886,9820,9831,9846)
$target = Join-Path $root 'assets\photos\bride-gallery'
New-Item -ItemType Directory -Force -Path (Join-Path $target 'thumbs') | Out-Null
$codec = [Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object MimeType -eq 'image/jpeg'
$manifest = @()
for ($i=0; $i -lt $selected.Count; $i++) {
    $file = Get-Item -LiteralPath (Join-Path $source ('DSC_{0:0000}.jpg' -f $selected[$i]))
    $picture = Read-Photo $file.FullName
    try {
        $name = '{0:00}.jpg' -f ($i+1)
        foreach ($size in @(1600,600)) {
            $scale = [Math]::Min(1.0,$size/[double][Math]::Max($picture.Width,$picture.Height))
            $bitmap = [Drawing.Bitmap]::new([int]($picture.Width*$scale),[int]($picture.Height*$scale))
            $graphics = [Drawing.Graphics]::FromImage($bitmap)
            $parameters = [Drawing.Imaging.EncoderParameters]::new(1)
            try {
                $graphics.InterpolationMode = [Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
                $graphics.DrawImage($picture,0,0,$bitmap.Width,$bitmap.Height)
                $quality = if ($size -eq 1600) {86} else {82}
                $parameters.Param[0] = [Drawing.Imaging.EncoderParameter]::new([Drawing.Imaging.Encoder]::Quality,[long]$quality)
                $destination = if ($size -eq 1600) {Join-Path $target $name} else {Join-Path $target "thumbs\$name"}
                $bitmap.Save($destination,$codec,$parameters)
            } finally {$parameters.Dispose();$graphics.Dispose();$bitmap.Dispose()}
        }
        $manifest += [ordered]@{file=$name;source=$file.Name;setting=$(if ($selected[$i] -lt 1000) {'beach'} else {'studio'});width=$picture.Width;height=$picture.Height}
    } finally {$picture.Dispose()}
}
$manifest | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $target 'manifest.json') -Encoding UTF8
Write-Output "Prepared $($manifest.Count) solo bridal photographs and thumbnails"
