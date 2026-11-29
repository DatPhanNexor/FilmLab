$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $PSScriptRoot
Write-Host "[FilmLab] Starting Full 13-Microservice Runtime under Docker Compose project 'film-lab'..." -ForegroundColor Cyan

docker info *> $null
if ($LASTEXITCODE -ne 0) { throw "Docker Desktop daemon is not running." }

Push-Location $Root
docker compose --project-directory $Root -p film-lab -f docker-compose.yml -f infrastructure/compose/full.yml up -d --build --wait
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
Pop-Location
Write-Host "[FilmLab] Full 13-Microservice Runtime UP! Swagger: http://localhost:3000/docs | Web: http://localhost:5173" -ForegroundColor Green
