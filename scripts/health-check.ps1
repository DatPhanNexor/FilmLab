$ErrorActionPreference = 'Continue'
$Root = Split-Path -Parent $PSScriptRoot
$gwPort = if ($env:GATEWAY_HOST_PORT) { $env:GATEWAY_HOST_PORT } else { '3000' }
$fePort = if ($env:FRONTEND_HOST_PORT) { $env:FRONTEND_HOST_PORT } else { '5173' }

Write-Host "=== Docker Compose Project: film-lab ===" -ForegroundColor Cyan
docker compose --project-directory $Root -p film-lab -f (Join-Path $Root 'docker-compose.yml') -f (Join-Path $Root 'infrastructure\compose\full.yml') ps

foreach ($ep in @(
  @{ Name = 'API Gateway'; Url = "http://127.0.0.1:$gwPort/health" },
  @{ Name = 'Swagger Docs'; Url = "http://127.0.0.1:$gwPort/docs" },
  @{ Name = 'Frontend Web'; Url = "http://127.0.0.1:$fePort/healthz" }
)) {
  try {
    $res = Invoke-WebRequest -Uri $ep.Url -TimeoutSec 4 -UseBasicParsing
    Write-Host "[UP]   $($ep.Name) ($($ep.Url)) -> HTTP $($res.StatusCode)" -ForegroundColor Green
  } catch {
    Write-Host "[DOWN] $($ep.Name) ($($ep.Url))" -ForegroundColor Red
  }
}
