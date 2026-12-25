param([string]$Source = 'C:\Users\nguye\Downloads\ilou 11-12')
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$destination = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\assets\photos\story'))
$groups = @(
    @('DSC_0008.JPG','DSC_0047.JPG','DSC_0118.JPG','DSC_0150.JPG','DSC_0180.JPG'),
    @('DSC_0258.JPG','DSC_0274.JPG','DSC_0299.JPG','DSC_0325.JPG','DSC_0355.JPG'),
    @('DSC_0370.JPG','DSC_0385.JPG','DSC_0401.JPG','DSC_0419.JPG','DSC_0425.JPG'),
    @('DSC_0445.jpg','DSC_0478.jpg','DSC_0490.jpg','DSC_0604.jpg','DSC_0624.jpg'),
    @('DSC_0630.jpg','DSC_0645.jpg','DSC_0651.jpg','DSC_0685.jpg','DSC_0702.jpg'),
    @('DSC_0725.jpg','DSC_0745.jpg','DSC_0780.jpg','DSC_0855.jpg','DSC_0924.jpg')
)
$codec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object MimeType -eq 'image/jpeg'
$manifest = @()
$sheet = [Drawing.Bitmap]::new(1000, 6 * 205)
$sheetGraphics = [Drawing.Graphics]::FromImage($sheet)
$sheetGraphics.Clear([Drawing.Color]::FromArgb(245,244,239))
$font = [Drawing.Font]::new('Arial',10)
try {
    for ($g = 0; $g -lt $groups.Count; $g++) {
        $folder = '{0:D2}' -f ($g + 1)
        $target = Join-Path $destination $folder
        New-Item -ItemType Directory -Force -Path (Join-Path $target 'thumbs') | Out-Null
        for ($p = 0; $p -lt 5; $p++) {
            $name = '{0:D2}.jpg' -f ($p + 1)
            $original = [Drawing.Image]::FromFile((Join-Path $Source $groups[$g][$p]))
            try {
                if ($original.PropertyIdList -contains 274) {
                    switch ([BitConverter]::ToUInt16($original.GetPropertyItem(274).Value,0)) {
                        3 { $original.RotateFlip([Drawing.RotateFlipType]::Rotate180FlipNone) }
                        6 { $original.RotateFlip([Drawing.RotateFlipType]::Rotate90FlipNone) }
                        8 { $original.RotateFlip([Drawing.RotateFlipType]::Rotate270FlipNone) }
                    }
                }
                foreach ($size in @(1800,420)) {
                    $ratio = [Math]::Min(1.0, $size / [double][Math]::Max($original.Width,$original.Height))
                    $bitmap = [Drawing.Bitmap]::new([int]($original.Width*$ratio),[int]($original.Height*$ratio))
                    $graphics = [Drawing.Graphics]::FromImage($bitmap)
                    $parameters = [Drawing.Imaging.EncoderParameters]::new(1)
                    try {
                        $graphics.InterpolationMode = [Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
                        $graphics.DrawImage($original,0,0,$bitmap.Width,$bitmap.Height)
                        $quality = if ($size -eq 1800) {86} else {78}
                        $parameters.Param[0] = [Drawing.Imaging.EncoderParameter]::new([Drawing.Imaging.Encoder]::Quality,[long]$quality)
                        $out = if ($size -eq 1800) {Join-Path $target $name} else {Join-Path (Join-Path $target 'thumbs') $name}
                        $bitmap.Save($out,$codec,$parameters)
                        if ($size -eq 420) {
                            $scale = [Math]::Min(188 / [double]$bitmap.Width,170 / [double]$bitmap.Height)
                            $width = [int]($bitmap.Width*$scale); $height = [int]($bitmap.Height*$scale)
                            $sheetGraphics.DrawImage($bitmap,[int]($p*200+(200-$width)/2),[int]($g*205),$width,$height)
                            $sheetGraphics.DrawString("$folder/$name - $($groups[$g][$p])",$font,[Drawing.Brushes]::Black,[single]($p*200+4),[single]($g*205+176))
                        }
                    } finally { $parameters.Dispose(); $graphics.Dispose(); $bitmap.Dispose() }
                }
                $manifest += [ordered]@{ milestone=$g+1; slot=$p+1; source=$groups[$g][$p]; image="assets/photos/story/$folder/$name"; thumbnail="assets/photos/story/$folder/thumbs/$name" }
            } finally { $original.Dispose() }
        }
        Write-Output "Milestone $folder : 5 photos and 5 thumbnails prepared"
    }
    $manifest | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $destination 'manifest.json') -Encoding UTF8
    $sheet.Save((Join-Path $PSScriptRoot '..\design-preview\story-contact.jpg'),[Drawing.Imaging.ImageFormat]::Jpeg)
} finally { $sheetGraphics.Dispose(); $sheet.Dispose(); $font.Dispose() }
