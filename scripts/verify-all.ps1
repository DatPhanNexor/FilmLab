$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $PSScriptRoot

& (Join-Path $PSScriptRoot 'test-all.ps1')
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "=== 4. Docker Compose Config Validation (All 4 Modes: film-lab) ===" -ForegroundColor Cyan
Push-Location $Root
docker compose --project-directory $Root -p film-lab config --quiet
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
docker compose --project-directory $Root -p film-lab -f docker-compose.yml -f infrastructure/compose/full.yml config --quiet
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
docker compose --project-directory $Root -p film-lab -f docker-compose.yml -f infrastructure/compose/full.yml -f infrastructure/compose/debug.yml config --quiet
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
docker compose --project-directory $Root -p film-lab -f docker-compose.yml -f infrastructure/compose/full.yml -f infrastructure/compose/cloud.yml config --quiet
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
Pop-Location

Write-Host "=== 5. Live Health Check ===" -ForegroundColor Cyan
& (Join-Path $PSScriptRoot 'status.ps1')
