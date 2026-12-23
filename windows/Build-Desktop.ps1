[CmdletBinding()]
param(
    [string]$Web = (Join-Path (Split-Path -Parent $PSScriptRoot) 'timebook'),
    [string]$Destination = $PSScriptRoot,
    [string]$Archive,
    [string]$Scratch,
    [switch]$DesktopShortcut,
    [switch]$Fixture
)
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
$utf8 = [Text.UTF8Encoding]::new($false)
if ($Fixture -and ($Archive -or $DesktopShortcut)) { throw 'Test builds cannot be distributed.' }
if (!$Scratch) { $Scratch = Join-Path $Destination '.build' }
$work = [IO.Directory]::CreateDirectory([IO.Path]::GetFullPath($Scratch)).FullName
$dest = [IO.Directory]::CreateDirectory([IO.Path]::GetFullPath($Destination)).FullName
$root = (Resolve-Path -LiteralPath $Web).Path
$csc = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if (!(Test-Path -LiteralPath $csc)) { $csc = Join-Path $env:WINDIR 'Microsoft.NET\Framework\v4.0.30319\csc.exe' }
if (!(Test-Path -LiteralPath $csc)) { throw 'Missing .NET Framework C# compiler.' }
$files = [ordered]@{}
$names = @('index.html','app.js','ledger.js','ui.css','sync.js','icon-192.png','icon-512.png','icon.svg','app.webmanifest','sw.js','art.svg','favicon.ico')
foreach ($name in $names) {
    $path = Join-Path $root $name
    if (Test-Path -LiteralPath $path -PathType Leaf) {
        if ((Get-Item -LiteralPath $path).Attributes -band [IO.FileAttributes]::ReparsePoint) { throw "No linked assets: $name" }
        $files[$name] = $path
    }
}
foreach ($name in @('index.html','app.js','ui.css','icon-512.png')) {
    if (!$files.Contains($name)) { throw "Missing asset: $name" }
}
$vendor = Join-Path $root 'vendor'
if (Test-Path -LiteralPath $vendor -PathType Container) {
    if ((Get-Item -LiteralPath $vendor).Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'No linked directories.' }
    foreach ($f in (Get-ChildItem -LiteralPath $vendor -File | Sort-Object Name)) {
        if ($f.Name -cnotmatch '^[a-zA-Z0-9_-][a-zA-Z0-9_.-]*\.js$') { continue }
        if ($f.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw "No linked dependencies: $($f.Name)" }
        $files['vendor/' + $f.Name] = $f.FullName
    }
}
$html = [IO.File]::ReadAllText($files['index.html'])
if (!$html.Contains('</body>')) { throw 'Missing </body> in index.html.' }
if ($html.Contains('desktop-session.js')) { throw 'Desktop script already injected.' }
foreach ($found in [regex]::Matches($html, '(?:src|href)="(?:\./)?([\w-]+(?:/[\w.-]+)*(?:\.(?:js|css|webmanifest|png|ico|svg)))(?:\?[^"]*)?"')) {
    if (!$files.Contains($found.Groups[1].Value)) { throw ('Add missing file to asset list: ' + $found.Groups[1].Value) }
}
$html = $html.Replace('</body>', '<script src="./desktop-session.js"></script></body>')
$files['index.html'] = Join-Path $work 'index.html'
[IO.File]::WriteAllText($files['index.html'], $html, $utf8)
$files['desktop-session.js'] = Join-Path $PSScriptRoot 'desktop-session.js'
# Bundle each asset as a read-only assembly resource.
$resourceOptions = @()
$catalog = ''
foreach ($name in $files.Keys) {
    $path = $files[$name]
    $catalog += $name + '=' + (Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash + [Environment]::NewLine
    $resourceOptions += "/resource:$path,app/$name"
}
[IO.File]::WriteAllText((Join-Path $work 'assets.txt'), $catalog, $utf8)
$sha = [Security.Cryptography.SHA256]::Create()
try { $digest = [BitConverter]::ToString($sha.ComputeHash($utf8.GetBytes($catalog))).Replace('-','').ToLower().Substring(0,24) }
finally { $sha.Dispose() }
# ICO accepts multiple PNG images. Use a reduced set of sizes for Explorer and high-DPI screens.
Add-Type -AssemblyName System.Drawing
$icon = Join-Path $work 'timebook.ico'
$image = [Drawing.Image]::FromFile($files['icon-512.png'])
try {
    $sizes = @(16,24,32,48,64,128,256)
    $images = [Collections.Generic.List[byte[]]]::new()
    foreach($n in $sizes) {
        $bitmap = [Drawing.Bitmap]::new($n,$n,[Drawing.Imaging.PixelFormat]::Format32bppArgb)
        $g = [Drawing.Graphics]::FromImage($bitmap)
        $mem = [IO.MemoryStream]::new()
        try {
            $g.CompositingMode = [Drawing.Drawing2D.CompositingMode]::SourceCopy
            $g.InterpolationMode = [Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
            $g.PixelOffsetMode = [Drawing.Drawing2D.PixelOffsetMode]::HighQuality
            $g.DrawImage($image, 0, 0, $n, $n)
            $bitmap.Save($mem,[Drawing.Imaging.ImageFormat]::Png)
            $images.Add($mem.ToArray())
        } finally { $mem.Dispose(); $g.Dispose(); $bitmap.Dispose() }
    }
} finally { $image.Dispose() }
$writer = [IO.BinaryWriter]::new([IO.File]::Create($icon))
try {
    $writer.Write([UInt16]0); $writer.Write([UInt16]1); $writer.Write([UInt16]$sizes.Count)
    $offset=6+16*$sizes.Count
    for ($i=0; $i -lt $sizes.Count; $i++) {
        $dimension=$sizes[$i] % 256
        $writer.Write([byte]$dimension); $writer.Write([byte]$dimension)
        $writer.Write([UInt16]0); $writer.Write([UInt16]1); $writer.Write([UInt16]32)
        $writer.Write([int]$images[$i].Length); $writer.Write([int]$offset)
        $offset += $images[$i].Length
    }
    foreach ($bytes in $images) { $writer.Write([byte[]]$bytes) }
} finally { $writer.Dispose() }
$port = 17377
$idleSeconds = 180
if ($Fixture) { $port = 17378; $idleSeconds = 4 }
$constants = "namespace ShiJi { internal static class Build { public const int Port=$port, IdleSeconds=$idleSeconds; public const string Digest=""$digest""; } }"
$settings = Join-Path $work 'Build.cs'
[IO.File]::WriteAllText($settings, $constants, $utf8)
$compiled = Join-Path $work 'ShiJi.exe'
$source = Join-Path $PSScriptRoot 'Launcher.cs'
& $csc /nologo /optimize+ /target:winexe /platform:anycpu /codepage:65001 /reference:System.Windows.Forms.dll "/win32icon:$icon" "/out:$compiled" $resourceOptions $source $settings
if($LASTEXITCODE -ne 0) { throw 'Windows build failed.' }
$exe = Join-Path $dest '时迹.exe'
Copy-Item -LiteralPath $compiled -Destination $exe -Force
if ($DesktopShortcut) {
    $desktop = [Environment]::GetFolderPath('Desktop')
    $link = Join-Path $desktop '时迹.lnk'
    $shell = New-Object -ComObject WScript.Shell
    $sc = $shell.CreateShortcut($link)
    if ((Test-Path -LiteralPath $link) -and $sc.TargetPath -ne $exe) { throw '已有其他同名桌面快捷方式，未覆盖。' }
    $sc.TargetPath = $exe
    $sc.WorkingDirectory = $dest
    $sc.IconLocation = "$exe,0"
    $sc.Description = '时迹 · 北京时间日常时间记录'
    $sc.Save()
    $verify = $shell.CreateShortcut($link)
    if ($verify.TargetPath -ne $exe) { throw 'Shortcut verification failed.' }
    Write-Output ("Shortcut: " + $link)
}
if ($Archive) {
    $archiveFile = [IO.Path]::GetFullPath($Archive)
    Add-Type -AssemblyName System.IO.Compression
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $staged = Join-Path $work 'release.zip'
    $package = [IO.Compression.ZipArchive]::new([IO.File]::Create($staged),[IO.Compression.ZipArchiveMode]::Create,$false,[Text.Encoding]::UTF8)
    try {
        $distribute = [ordered]@{'时迹.exe'=$exe;'使用说明.txt'=(Join-Path $PSScriptRoot '使用说明.txt')}
        if(Test-Path -LiteralPath (Join-Path $root 'LICENSE')) { $distribute['LICENSE.txt'] = Join-Path $root 'LICENSE' }
        if(Test-Path -LiteralPath $vendor) {
            foreach($li in (Get-ChildItem -LiteralPath $vendor -File)) {
                if($li.Name -match 'license|notice|copyright') { $distribute['licenses/'+$li.Name]=$li.FullName }
            }
        }
        foreach($name in $distribute.Keys) {
            [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($package, $distribute[$name], $name)
        }
    } finally { $package.Dispose() }
    Copy-Item -LiteralPath $staged -Destination $archiveFile -Force
    Write-Output ("Archive: " + $archiveFile)
}
Write-Output ("App: " + $exe)
Write-Output ("Asset ID: " + $digest)
Write-Output ($files.Keys -join ', ')
