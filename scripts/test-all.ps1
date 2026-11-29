$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $PSScriptRoot

Write-Host "=== 1. Backend: typecheck + lint + build:all + test ===" -ForegroundColor Cyan
Push-Location (Join-Path $Root 'backend')
& npm.cmd run typecheck; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
& npm.cmd run lint; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
& npm.cmd run build:all; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
& npm.cmd test; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
Pop-Location

Write-Host "=== 2. Frontend: typecheck + lint + build + test ===" -ForegroundColor Cyan
Push-Location (Join-Path $Root 'frontend')
& npm.cmd run typecheck; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
& npm.cmd run lint; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
& npm.cmd run build; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
& npm.cmd test; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
Pop-Location

Write-Host "=== 3. Mobile (Flutter): analyze + test ===" -ForegroundColor Cyan
Push-Location (Join-Path $Root 'mobile')
& flutter analyze; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
& flutter test; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
Pop-Location

Write-Host "=== ALL CODE & AUTOMATED TEST SUITES PASSED ===" -ForegroundColor Green
