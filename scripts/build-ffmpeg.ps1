# Builds the FFmpeg bundled with Reelcrest: LGPL 2.1 or later, with only the libraries the app needs.
# Usage: pwsh scripts/build-ffmpeg.ps1 [-ReleaseTag v0.1.0] [-OutDir dist-ffmpeg]
# Requires Docker. Writes two archives, the binaries and their sources, and pins the first in sidecars.lock.json:
# publish both as assets of the GitHub release named by -ReleaseTag. The build is reproducible: same recipe, same files.
[CmdletBinding()]
param(
    [string]$ReleaseTag,
    [string]$OutDir
)
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$root = Split-Path -Parent $PSScriptRoot
$recipe = Join-Path $PSScriptRoot 'ffmpeg'
$appVersion = (Get-Content (Join-Path $root 'package.json') -Raw | ConvertFrom-Json).version
if (-not $ReleaseTag) { $ReleaseTag = "v$appVersion" }
if (-not $OutDir) { $OutDir = Join-Path $root 'dist-ffmpeg' }
$OutDir = [IO.Path]::GetFullPath($OutDir, (Get-Location).Path)

$context = Join-Path ([IO.Path]::GetTempPath()) "reelcrest-ffmpeg-$([guid]::NewGuid().ToString('N'))"
$sources = Join-Path $context 'sources'
New-Item -ItemType Directory -Force $sources, $OutDir | Out-Null
try {
    foreach ($line in Get-Content (Join-Path $recipe 'sources.txt')) {
        $sha256, $url = $line -split ' ', 2
        $file = Join-Path $sources ([IO.Path]::GetFileName($url))
        # A generic client name: SourceForge sends browsers to a web page instead of the file.
        Invoke-WebRequest -Uri $url -OutFile $file -UserAgent 'curl/8' -TimeoutSec 300
        if ((Get-FileHash $file).Hash -ne $sha256) { throw "SHA-256 mismatch for $url" }
        Write-Host "verified $([IO.Path]::GetFileName($url))"
    }
    Copy-Item (Join-Path $recipe 'Dockerfile'), (Join-Path $recipe 'build.sh') $context
    docker build --progress=plain --output "type=local,dest=$context/out" $context
    if ($LASTEXITCODE -ne 0) { throw 'the FFmpeg build failed' }

    $version = [regex]::Match((Get-Content (Join-Path $recipe 'sources.txt') -Raw), 'ffmpeg-([\d.]+)\.tar').Groups[1].Value
    $name = "ffmpeg-$version-win64-lgpl"
    $built = Join-Path $context "out/$name"
    New-Item -ItemType Directory $built | Out-Null
    Move-Item "$context/out/bin", "$context/out/LICENSE.txt", "$context/out/LIBRARIES-LICENSES.txt" $built
    $zip = Join-Path $OutDir "$name.zip"
    Compress-Archive -Path $built -DestinationPath $zip -Force
    Copy-Item (Join-Path $recipe 'sources.txt'), $PSCommandPath $context
    Compress-Archive -Path $sources, "$context/Dockerfile", "$context/build.sh", "$context/sources.txt", "$context/build-ffmpeg.ps1" `
        -DestinationPath (Join-Path $OutDir "$name-sources.zip") -Force

    $lockFile = Join-Path $root 'src-tauri\sidecars.lock.json'
    $lock = Get-Content $lockFile -Raw | ConvertFrom-Json -AsHashtable
    $entry = $lock.sidecars | Where-Object name -EQ 'ffmpeg'
    $entry.version = $version
    $entry.source = [ordered]@{
        repo = 'Kei333x/Reelcrest'
        tag  = $ReleaseTag
        url  = "https://github.com/Kei333x/Reelcrest/releases/download/$ReleaseTag/$name.zip"
    }
    $entry.archive.sha256 = (Get-FileHash $zip).Hash.ToLowerInvariant()
    $entry.binaries = @(Get-ChildItem $built -Recurse -File | Sort-Object Name | ForEach-Object {
            $inZip = [IO.Path]::GetRelativePath($built, $_.FullName).Replace('\', '/')
            [ordered]@{ file = "ffmpeg/$($_.Name)"; entry = "*/$inZip"; sha256 = (Get-FileHash $_).Hash.ToLowerInvariant() }
        })
    ($lock | ConvertTo-Json -Depth 10) + "`n" | Set-Content $lockFile -Encoding utf8NoBOM -NoNewline

    # Install it right away: the address in the lock file works only once the release is published.
    $installed = Join-Path $root 'src-tauri\binaries\ffmpeg'
    if (Test-Path $installed) { Remove-Item $installed -Recurse -Force }
    New-Item -ItemType Directory $installed | Out-Null
    Get-ChildItem $built -Recurse -File | Copy-Item -Destination $installed
    Write-Host "FFmpeg $version built, pinned and installed. Archives in $OutDir" -ForegroundColor Green
} finally {
    Remove-Item $context -Recurse -Force -ErrorAction SilentlyContinue
}
