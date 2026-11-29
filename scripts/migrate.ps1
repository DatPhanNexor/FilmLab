$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $PSScriptRoot
Push-Location $Root
Write-Host "[FilmLab] Applying idempotent SQL migrations to film-lab postgres..." -ForegroundColor Cyan

$envPw = $env:POSTGRES_PASSWORD
if ([string]::IsNullOrWhiteSpace($envPw) -and (Test-Path ".env")) {
    Get-Content ".env" | ForEach-Object {
        $t = $_.Trim()
        if ($t -and -not $t.StartsWith('#') -and $t.StartsWith('POSTGRES_PASSWORD=')) {
            $envPw = $t.Substring('POSTGRES_PASSWORD='.Length).Trim()
        }
    }
}
$servicePw = if ($envPw) { $envPw } else { 'filmlab_local_dev' }
$escapedPw = $servicePw -replace "'", "''"

Get-Content "backend\database\migrations\001_init_core_schemas.sql" -Raw | docker compose -p film-lab exec -T postgres psql -U filmlab -d filmlab -v ON_ERROR_STOP=1
Get-Content "backend\database\migrations\002_init_phase2_schemas.sql" -Raw | docker compose -p film-lab exec -T postgres psql -U filmlab -d filmlab -v ON_ERROR_STOP=1
Get-Content "backend\database\migrations\003_align_prisma_enums.sql" -Raw | docker compose -p film-lab exec -T postgres psql -U filmlab -d filmlab -v ON_ERROR_STOP=1
Get-Content "backend\database\migrations\004_security_least_privilege.sql" -Raw | docker compose -p film-lab exec -T postgres psql -U filmlab -d filmlab -v ON_ERROR_STOP=1

$migration005 = "SET filmlab.service_password = '$escapedPw';`n" + (Get-Content "backend\database\migrations\005_service_runtime_users.sql" -Raw)
$migration005 | docker compose -p film-lab exec -T postgres psql -U filmlab -d filmlab -v ON_ERROR_STOP=1
Get-Content "backend\database\migrations\006_supabase_cloud_least_privilege.sql" -Raw | docker compose -p film-lab exec -T postgres psql -U filmlab -d filmlab -v ON_ERROR_STOP=1
Get-Content "backend\database\migrations\007_v10_geo_and_product_extensions.sql" -Raw | docker compose -p film-lab exec -T postgres psql -U filmlab -d filmlab -v ON_ERROR_STOP=1

Pop-Location
Write-Host "[FilmLab] Migrations applied (001-007, including 13 least-privilege svc_* runtime roles & V10 geo/product tables)." -ForegroundColor Green
