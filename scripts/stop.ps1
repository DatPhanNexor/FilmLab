$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $PSScriptRoot
Push-Location $Root
docker compose --project-directory $Root -p film-lab -f docker-compose.yml -f infrastructure/compose/full.yml down
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
Pop-Location
Write-Host "[FilmLab] Stopped project 'film-lab' safely (volumes & other Docker projects preserved)." -ForegroundColor Green
