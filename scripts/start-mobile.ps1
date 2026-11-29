$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $PSScriptRoot
$ApiUrl = if ($env:MOBILE_API_BASE_URL) { $env:MOBILE_API_BASE_URL } else { 'http://10.0.2.2:3000/api/v1' }
Write-Host "[FilmLab] Launching Flutter Mobile with API_BASE_URL=$ApiUrl..." -ForegroundColor Cyan
Push-Location (Join-Path $Root 'mobile')
& flutter pub get
& flutter run --dart-define="API_BASE_URL=$ApiUrl"
Pop-Location
