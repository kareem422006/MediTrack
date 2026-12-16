# Profile Picture HTTP Test Assets

This folder holds small sample files referenced by `../ProfilePicture.http`.

- `not-an-image.png`: Included (plain text disguised as `.png` to test content-based image validation -> 400).
- `avatar.png`: Valid PNG (>= 64x64, <= 1 MiB) for upload tests.
- `tiny.png`: Valid 32x32 PNG (< `MinInputSizePx` = 64) for dimension rejection testing (-> 400).
- `big.jpg`: Oversized file (> 1,048,576 bytes) for size-limit rejection testing (-> 400). **Do not commit files larger than 1 MiB.**

## Generating missing local test files (PowerShell on Windows)

Run from `MediTrack/Http/TestAssets/`:

```powershell
# 1. Oversized file (> 1 MiB)
fsutil file createnew big.jpg 1200000

# 2. Valid 128x128 PNG (avatar.png) and 32x32 PNG (tiny.png) using .NET System.Drawing
Add-Type -AssemblyName System.Drawing
foreach ($spec in @(@{ Name = "avatar.png"; Size = 128 }, @{ Name = "tiny.png"; Size = 32 })) {
    $bmp = New-Object System.Drawing.Bitmap($spec.Size, $spec.Size)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.Clear([System.Drawing.Color]::SteelBlue)
    $bmp.Save((Join-Path $PWD $spec.Name), [System.Drawing.Imaging.ImageFormat]::Png)
    $g.Dispose(); $bmp.Dispose()
}
```
