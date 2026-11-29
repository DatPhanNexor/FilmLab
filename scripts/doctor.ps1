$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $PSScriptRoot
Write-Host "[FilmLab Doctor] Checking workstation prerequisites..." -ForegroundColor Cyan

$tools = @('node', 'npm.cmd', 'git', 'docker', 'flutter', 'dart')
foreach ($t in $tools) {
  $found = Get-Command $t -ErrorAction SilentlyContinue
  if ($found) { Write-Host "[OK]   $t -> $($found.Source)" -ForegroundColor Green }
  else { Write-Host "[MISS] $t" -ForegroundColor Red }
}

docker info --format "Docker Engine: {{.ServerVersion}}" 2>&1 | Write-Host
Write-Host "Checking port conflicts (3000, 5173, 5432, 5672, 15672)..." -ForegroundColor Cyan
Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue |
  Where-Object { @(3000, 5173, 5432, 5672, 15672) -contains $_.LocalPort } |
  Select-Object LocalAddress, LocalPort, OwningProcess | Format-Table -AutoSize
