param([string]$Service = '')
$Root = Split-Path -Parent $PSScriptRoot
Push-Location $Root
if ($Service) {
  docker compose --project-directory $Root -p film-lab -f docker-compose.yml -f infrastructure/compose/full.yml logs --tail=100 $Service
} else {
  docker compose --project-directory $Root -p film-lab -f docker-compose.yml -f infrastructure/compose/full.yml logs --tail=30
}
Pop-Location
