$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $PSScriptRoot
Push-Location $Root
Write-Host "[FilmLab] Applying idempotent SQL migrations to film-lab postgres..." -ForegroundColor Cyan

$envMap = @{}
if (Test-Path ".env") {
    Get-Content ".env" | ForEach-Object {
        $t = $_.Trim()
        if ($t -and -not $t.StartsWith('#') -and $t.Contains('=')) {
            $idx = $t.IndexOf('=')
            $envMap[$t.Substring(0, $idx).Trim()] = $t.Substring($idx + 1).Trim()
        }
    }
}
$pgUser = if ($env:POSTGRES_USER) { $env:POSTGRES_USER } elseif ($envMap['POSTGRES_USER']) { $envMap['POSTGRES_USER'] } else { 'filmlab' }
$pgDb   = if ($env:POSTGRES_DB) { $env:POSTGRES_DB } elseif ($envMap['POSTGRES_DB']) { $envMap['POSTGRES_DB'] } else { 'filmlab' }
$envPw  = if ($env:POSTGRES_PASSWORD) { $env:POSTGRES_PASSWORD } else { $envMap['POSTGRES_PASSWORD'] }
$servicePw = if ($envPw) { $envPw } else { 'filmlab_local_dev' }
$escapedPw = $servicePw -replace "'", "''"

Get-Content "backend\database\migrations\001_init_core_schemas.sql" -Raw | docker compose -p film-lab exec -T postgres psql -U $pgUser -d $pgDb -v ON_ERROR_STOP=1
Get-Content "backend\database\migrations\002_init_phase2_schemas.sql" -Raw | docker compose -p film-lab exec -T postgres psql -U $pgUser -d $pgDb -v ON_ERROR_STOP=1
Get-Content "backend\database\migrations\003_align_prisma_enums.sql" -Raw | docker compose -p film-lab exec -T postgres psql -U $pgUser -d $pgDb -v ON_ERROR_STOP=1
Get-Content "backend\database\migrations\004_security_least_privilege.sql" -Raw | docker compose -p film-lab exec -T postgres psql -U $pgUser -d $pgDb -v ON_ERROR_STOP=1

$migration005 = "SET filmlab.service_password = '$escapedPw';`n" + (Get-Content "backend\database\migrations\005_service_runtime_users.sql" -Raw)
$migration005 | docker compose -p film-lab exec -T postgres psql -U $pgUser -d $pgDb -v ON_ERROR_STOP=1
Get-Content "backend\database\migrations\006_supabase_cloud_least_privilege.sql" -Raw | docker compose -p film-lab exec -T postgres psql -U $pgUser -d $pgDb -v ON_ERROR_STOP=1
Get-Content "backend\database\migrations\007_v10_geo_and_product_extensions.sql" -Raw | docker compose -p film-lab exec -T postgres psql -U $pgUser -d $pgDb -v ON_ERROR_STOP=1
Get-Content "backend\database\migrations\008_vnext_kafka_and_idempotency.sql" -Raw | docker compose -p film-lab exec -T postgres psql -U $pgUser -d $pgDb -v ON_ERROR_STOP=1

Pop-Location
Write-Host "[FilmLab] Migrations applied (001-008, including 13 least-privilege svc_* roles, V10 tables & Kafka idempotency/DLQ)." -ForegroundColor Green
