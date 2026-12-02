# Downloads and verifies compact self-hosted map assets (PMTiles + OFL Noto Sans glyphs + v4 sprites)
# for TP.HCM, Hanoi, and Da Nang so Lab Discovery works offline with zero external CDN reliance.
[CmdletBinding()]
param(
  [switch]$VerifyOnly
)

$ErrorActionPreference = 'Stop'
$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$MapsDir = Join-Path $RepoRoot 'infrastructure\maps'
$ManifestPath = Join-Path $MapsDir 'MANIFEST.json'
$Manifest = Get-Content -Path $ManifestPath -Raw | ConvertFrom-Json

$PmtilesDst = Join-Path $MapsDir 'data\filmlab-vn-metro.pmtiles'
$FontsDir = Join-Path $MapsDir 'fonts'
$SpritesDir = Join-Path $MapsDir 'sprites\v4'
$RegionFile = Join-Path $MapsDir 'region-vn-metro.geojson'

New-Item -ItemType Directory -Force -Path (Split-Path $PmtilesDst -Parent), $FontsDir, $SpritesDir | Out-Null

if (-not $VerifyOnly) {
  # 1. Extract or refresh filmlab-vn-metro.pmtiles using pinned Protomaps build
  $NeedExtract = $true
  if (Test-Path $PmtilesDst) {
    $ExistingHash = (Get-FileHash -Path $PmtilesDst -Algorithm SHA256).Hash.ToLowerInvariant()
    if ($ExistingHash -eq $Manifest.pmtiles.sha256) {
      Write-Host "[OK] Regional PMTiles already verified ($($Manifest.pmtiles.fileName))"
      $NeedExtract = $false
    }
  }

  if ($NeedExtract) {
    $TempCache = Join-Path $env:TEMP 'filmlab-vn-metro.pmtiles'
    if (Test-Path $TempCache) {
      $TempHash = (Get-FileHash -Path $TempCache -Algorithm SHA256).Hash.ToLowerInvariant()
      if ($TempHash -eq $Manifest.pmtiles.sha256 -or -not $Manifest.pmtiles.sha256) {
        Copy-Item -Path $TempCache -Destination $PmtilesDst -Force
        Write-Host "[OK] Populated PMTiles from verified local extract cache."
        $NeedExtract = $false
      }
    }
  }

  if ($NeedExtract) {
    $BinDir = Join-Path $env:TEMP 'go-pmtiles-bin'
    $PmExe = Join-Path $BinDir 'pmtiles.exe'
    if (-not (Test-Path $PmExe)) {
      New-Item -ItemType Directory -Force -Path $BinDir | Out-Null
      $ZipFile = Join-Path $env:TEMP 'go-pmtiles.zip'
      Invoke-WebRequest -Uri $Manifest.tooling.goPmtilesWindowsUrl -OutFile $ZipFile
      Expand-Archive -Path $ZipFile -DestinationPath $BinDir -Force
    }
    Write-Host "[INFO] Extracting pinned Protomaps $($Manifest.pmtiles.sourceBuild)..."
    & $PmExe extract $Manifest.pmtiles.sourceUrl $PmtilesDst --region=$RegionFile --maxzoom=$($Manifest.pmtiles.maxZoom)
    if ($LASTEXITCODE -ne 0) { throw "pmtiles extract failed with exit code $LASTEXITCODE" }
  }

  # 2. Extract Noto Sans Regular/Medium/Italic SDF fonts + v4 sprites from Protomaps basemaps-assets
  $AssetsZip = Join-Path $env:TEMP 'basemaps-assets.zip'
  if (-not (Test-Path $AssetsZip)) {
    Write-Host "[INFO] Downloading Protomaps basemaps-assets fonts & sprites..."
    Invoke-WebRequest -Uri $Manifest.assetsArchive.url -OutFile $AssetsZip
  }
  Add-Type -AssemblyName System.IO.Compression.FileSystem
  $Archive = [System.IO.Compression.ZipFile]::OpenRead($AssetsZip)
  try {
    foreach ($Entry in $Archive.Entries) {
      if ($Entry.FullName -match '^basemaps-assets-main/(fonts/(Noto Sans Regular|Noto Sans Medium|Noto Sans Italic)/.*\.pbf|fonts/OFL\.txt|sprites/v4/(light|dark)(@2x)?\.(json|png))$') {
        $RelSub = $Matches[1] -replace '/', '\'
        $OutFile = Join-Path $MapsDir $RelSub
        $OutParent = Split-Path $OutFile -Parent
        if (-not (Test-Path $OutParent)) { New-Item -ItemType Directory -Force -Path $OutParent | Out-Null }
        [System.IO.Compression.ZipFileExtensions]::ExtractToFile($Entry, $OutFile, $true)
      }
    }
  } finally {
    $Archive.Dispose()
  }
  Write-Host "[OK] Extracted local Noto Sans glyphs & Light/Dark v4 sprites."
}

# Verification checks
if (-not (Test-Path $PmtilesDst)) { throw "Missing regional PMTiles: $PmtilesDst" }
$ActualSha = (Get-FileHash -Path $PmtilesDst -Algorithm SHA256).Hash.ToLowerInvariant()
$ActualSize = (Get-Item $PmtilesDst).Length
if ($Manifest.pmtiles.sha256 -and $ActualSha -ne $Manifest.pmtiles.sha256) {
  throw "SHA-256 mismatch for $PmtilesDst (expected $($Manifest.pmtiles.sha256), got $ActualSha)"
}
foreach ($GlyphCheck in @('Noto Sans Regular\0-255.pbf', 'Noto Sans Regular\7680-7935.pbf', 'Noto Sans Medium\7680-7935.pbf')) {
  $PathCheck = Join-Path $FontsDir $GlyphCheck
  if (-not (Test-Path $PathCheck)) { throw "Missing Vietnamese/Latin glyph block: $PathCheck" }
}
foreach ($SpriteCheck in @('light.json', 'light.png', 'dark.json', 'dark.png')) {
  $PathCheck = Join-Path $SpritesDir $SpriteCheck
  if (-not (Test-Path $PathCheck)) { throw "Missing v4 map sprite: $PathCheck" }
}

Write-Host "[PASS] Local map assets verified ($ActualSize bytes, SHA-256=$ActualSha)."
