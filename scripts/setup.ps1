$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $PSScriptRoot
Write-Host "[FilmLab] Installing dependencies (backend + frontend + mobile)..." -ForegroundColor Cyan

if (-not (Test-Path (Join-Path $Root '.env'))) {
  Copy-Item (Join-Path $Root '.env.example') (Join-Path $Root '.env')
  Write-Host "[FilmLab] Created .env from .env.example." -ForegroundColor Yellow
}

Push-Location (Join-Path $Root 'backend')
& npm.cmd ci --no-audit --no-fund
& npm.cmd run prisma:generate:core
Pop-Location

Push-Location (Join-Path $Root 'frontend')
& npm.cmd ci --no-audit --no-fund
Pop-Location

if (Get-Command flutter -ErrorAction SilentlyContinue) {
  Push-Location (Join-Path $Root 'mobile')
  & flutter pub get
  Pop-Location
}

Write-Host "[FilmLab] Setup completed." -ForegroundColor Green
