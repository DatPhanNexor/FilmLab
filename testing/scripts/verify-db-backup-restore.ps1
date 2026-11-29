<#
.SYNOPSIS
  FilmLab PostgreSQL Backup & Restore Drill (Directive V3 - Section 10)
  1. Dumps live `filmlab` DB from `film-lab-postgres-1` using `pg_dump --format=custom`.
  2. Creates isolated temporary database `filmlab_restore_test`.
  3. Restores dump into `filmlab_restore_test` using `pg_restore`.
  4. Compares total persisted row counts across all 13 FilmLab schemas between `filmlab` and `filmlab_restore_test`.
  5. Drops ONLY `filmlab_restore_test` and saves verification JSON report.
#>
$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$ReportDir = Join-Path $Root 'testing\reports\database'
$BackupDir = Join-Path $Root 'testing\reports\database\backups'
New-Item -ItemType Directory -Force -Path $ReportDir | Out-Null
New-Item -ItemType Directory -Force -Path $BackupDir | Out-Null

$timestamp = (Get-Date).ToString('yyyyMMdd-HHmmss')
$dumpFileContainer = "/tmp/filmlab_backup_$timestamp.dump"
$dumpFileHost = Join-Path $BackupDir "filmlab_backup_$timestamp.dump"

Write-Host "[DB Drill] 1. Running pg_dump --format=custom on film-lab-postgres-1..." -ForegroundColor Cyan
docker compose -p film-lab exec -T postgres pg_dump -U filmlab -d filmlab --format=custom --file=$dumpFileContainer
if ($LASTEXITCODE -ne 0) { throw "pg_dump failed with exit code $LASTEXITCODE" }

# Copy dump artifact to host report folder for evidence
docker cp "film-lab-postgres-1:$dumpFileContainer" "$dumpFileHost"
$dumpSize = (Get-Item $dumpFileHost).Length
Write-Host "[DB Drill] Dump created: $dumpFileHost ($dumpSize bytes)" -ForegroundColor Green

Write-Host "[DB Drill] 2. Creating isolated temp DB filmlab_restore_test..." -ForegroundColor Cyan
docker compose -p film-lab exec -T postgres psql -U filmlab -d postgres -v ON_ERROR_STOP=1 -c "DROP DATABASE IF EXISTS filmlab_restore_test;" -c "CREATE DATABASE filmlab_restore_test;"
if ($LASTEXITCODE -ne 0) { throw "Failed to create filmlab_restore_test" }

Write-Host "[DB Drill] 3. Restoring dump into filmlab_restore_test via pg_restore..." -ForegroundColor Cyan
docker compose -p film-lab exec -T postgres pg_restore -U filmlab -d filmlab_restore_test --no-owner --no-privileges $dumpFileContainer
if ($LASTEXITCODE -ne 0) { throw "pg_restore failed with exit code $LASTEXITCODE" }

$countQuery = @"
SELECT table_schema || '|' || COUNT(*) AS schema_tables
FROM information_schema.tables
WHERE table_schema IN ('profiles','labs','orders','workflows','media','payments','logistics','marketplace','community','reviews','ai','notifications','platform_operations')
  AND table_type = 'BASE TABLE'
GROUP BY table_schema
ORDER BY table_schema;
"@

$rowCountSql = @"
DO `$`$
DECLARE
  r RECORD;
  cnt BIGINT;
BEGIN
  CREATE TEMP TABLE IF NOT EXISTS _counts (schema_name TEXT, total_rows BIGINT);
  TRUNCATE _counts;
  FOR r IN
    SELECT DISTINCT table_schema
    FROM information_schema.tables
    WHERE table_schema IN ('profiles','labs','orders','workflows','media','payments','logistics','marketplace','community','reviews','ai','notifications','platform_operations')
      AND table_type = 'BASE TABLE'
    ORDER BY table_schema
  LOOP
    INSERT INTO _counts(schema_name, total_rows)
    SELECT r.table_schema, 0;
  END LOOP;
  FOR r IN
    SELECT table_schema, table_name
    FROM information_schema.tables
    WHERE table_schema IN ('profiles','labs','orders','workflows','media','payments','logistics','marketplace','community','reviews','ai','notifications','platform_operations')
      AND table_type = 'BASE TABLE'
  LOOP
    EXECUTE format('SELECT count(*) FROM %I.%I', r.table_schema, r.table_name) INTO cnt;
    UPDATE _counts SET total_rows = total_rows + cnt WHERE schema_name = r.table_schema;
  END LOOP;
END `$`$;
SELECT schema_name || '=' || total_rows FROM _counts ORDER BY schema_name;
"@

Write-Host "[DB Drill] 4. Comparing 13-schema row counts between filmlab and filmlab_restore_test..." -ForegroundColor Cyan
$srcRows = ($rowCountSql | docker compose -p film-lab exec -T postgres psql -U filmlab -d filmlab -At) | Where-Object { $_ -match '=' }
$dstRows = ($rowCountSql | docker compose -p film-lab exec -T postgres psql -U filmlab -d filmlab_restore_test -At) | Where-Object { $_ -match '=' }

$srcMap = @{}
foreach ($line in $srcRows) { $p = $line.Split('='); $srcMap[$p[0]] = [int64]$p[1] }
$dstMap = @{}
foreach ($line in $dstRows) { $p = $line.Split('='); $dstMap[$p[0]] = [int64]$p[1] }

$comparison = @()
$allMatch = $true
foreach ($schema in ($srcMap.Keys | Sort-Object)) {
    $s = $srcMap[$schema]
    $d = if ($dstMap.ContainsKey($schema)) { $dstMap[$schema] } else { -1 }
    $match = ($s -eq $d)
    if (-not $match) { $allMatch = $false }
    $comparison += [PSCustomObject]@{ schema = $schema; sourceRows = $s; restoredRows = $d; match = $match }
}

Write-Host "[DB Drill] 5. Cleaning up temp DB filmlab_restore_test and container temp dump..." -ForegroundColor Cyan
docker compose -p film-lab exec -T postgres psql -U filmlab -d postgres -v ON_ERROR_STOP=1 -c "DROP DATABASE IF EXISTS filmlab_restore_test;"
docker compose -p film-lab exec -T postgres rm -f $dumpFileContainer

$report = [PSCustomObject]@{
    timestamp = (Get-Date).ToString('o')
    status = if ($allMatch -and $comparison.Count -eq 13) { 'PASS' } else { 'FAIL' }
    schemasVerified = $comparison.Count
    dumpBytes = $dumpSize
    dumpFile = "testing/reports/database/backups/filmlab_backup_$timestamp.dump"
    allSchemasMatched = $allMatch
    tempDbCleaned = $true
    schemas = $comparison
}

$reportPath = Join-Path $ReportDir 'backup-restore-report.json'
[System.IO.File]::WriteAllText($reportPath, ($report | ConvertTo-Json -Depth 5), (New-Object System.Text.UTF8Encoding $false))

$comparison | Format-Table -AutoSize
if (-not $allMatch -or $comparison.Count -ne 13) {
    throw "Backup/restore drill failed: mismatch detected across schemas!"
}
Write-Host "[DB Drill] PASS - 13/13 schemas restored with exact row-count parity and temp DB cleaned." -ForegroundColor Green
