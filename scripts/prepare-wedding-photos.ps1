$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$source = 'C:\Users\nguye\Downloads\ilou 11-12'
$destination = Join-Path $PSScriptRoot '..\assets\photos'
New-Item -ItemType Directory -Force -Path $destination | Out-Null
$selected = [ordered]@{
    'hero'='DSC_0283.JPG'; 'groom'='DSC_0207.JPG'; 'bride'='DSC_0242.JPG'
    'together'='DSC_0176.JPG'; 'embrace'='DSC_0336.JPG'; 'veil'='DSC_0408.JPG'
    'sunset'='DSC_0581.jpg'; 'seaside'='DSC_0520.jpg'; 'kiss'='DSC_0684.jpg'
    'walk'='DSC_0671.jpg'; 'flowers'='DSC_0110.JPG'; 'forever'='DSC_0926.jpg'
    'portrait'='DSC_0376.JPG'; 'vows'='DSC_0635.jpg'
}
$codec=[System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object MimeType -eq 'image/jpeg'
foreach($entry in $selected.GetEnumerator()) {
    $original=[System.Drawing.Image]::FromFile((Join-Path $source $entry.Value))
    if($original.PropertyIdList -contains 274) {
        $orientation=[BitConverter]::ToUInt16($original.GetPropertyItem(274).Value,0)
        switch($orientation) {
            3 {$original.RotateFlip([System.Drawing.RotateFlipType]::Rotate180FlipNone)}
            6 {$original.RotateFlip([System.Drawing.RotateFlipType]::Rotate90FlipNone)}
            8 {$original.RotateFlip([System.Drawing.RotateFlipType]::Rotate270FlipNone)}
        }
    }
    $limit=if($entry.Key -in @('hero','seaside','forever','sunset')) {2000} else {1400}
    $ratio=[Math]::Min(1.0,([double]$limit/[Math]::Max($original.Width,$original.Height)))
    $bitmap=[System.Drawing.Bitmap]::new([int]($original.Width*$ratio),[int]($original.Height*$ratio))
    $graphics=[System.Drawing.Graphics]::FromImage($bitmap)
    $graphics.InterpolationMode=[System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $graphics.DrawImage($original,0,0,$bitmap.Width,$bitmap.Height)
    $parameters=New-Object System.Drawing.Imaging.EncoderParameters 1
    $parameters.Param[0]=New-Object System.Drawing.Imaging.EncoderParameter ([System.Drawing.Imaging.Encoder]::Quality),([long]86)
    $bitmap.Save((Join-Path $destination ($entry.Key+'.jpg')),$codec,$parameters)
    $graphics.Dispose();$bitmap.Dispose();$parameters.Dispose();$original.Dispose()
    Write-Output ($entry.Key+' <- '+$entry.Value)
}
