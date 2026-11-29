$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $PSScriptRoot
Write-Host "[FilmLab] Starting Phase 1 Core Runtime under Docker Compose project 'film-lab'..." -ForegroundColor Cyan

docker info *> $null
if ($LASTEXITCODE -ne 0) { throw "Docker Desktop daemon is not running." }

Push-Location $Root
docker compose --project-directory $Root -p film-lab -f docker-compose.yml up -d --build --wait
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
Pop-Location
Write-Host "[FilmLab] Core Runtime UP! Swagger: http://localhost:3000/docs | Web: http://localhost:5173" -ForegroundColor Green
