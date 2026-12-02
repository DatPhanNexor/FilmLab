$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $PSScriptRoot
$EnvFile = Join-Path $Root '.env'

$envMap = @{}
if (Test-Path $EnvFile) {
    Get-Content $EnvFile | ForEach-Object {
        $line = $_.Trim()
        if ($line -and -not $line.StartsWith('#') -and $line.Contains('=')) {
            $idx = $line.IndexOf('=')
            $k = $line.Substring(0, $idx).Trim()
            $v = $line.Substring($idx + 1).Trim()
            $envMap[$k] = $v
        }
    }
}

function Get-Cfg([string]$key) {
    $envVal = [Environment]::GetEnvironmentVariable($key)
    if ($envVal) { return $envVal }
    if ($envMap.ContainsKey($key)) { return $envMap[$key] }
    return ''
}

function Get-Status([string]$key, [string]$kind) {
    $val = Get-Cfg $key
    if ([string]::IsNullOrWhiteSpace($val)) { return 'MISSING' }
    if ($val -match 'YOUR_PROJECT_REF|CHANGE_ME|YOUR_SUPABASE|YOUR_KEY|YOUR_REAL_KEY|YOUR_') { return 'INVALID (Placeholder)' }
    if ($kind -eq 'url' -and -not ($val -match '^https?://')) { return 'INVALID (Malformed URL)' }
    if ($kind -eq 'pg' -and -not ($val -match '^postgresql://')) { return 'INVALID (Malformed Postgres URI)' }
    if ($kind -eq 'secret' -and $val.Length -lt 16) { return 'INVALID (Too Short)' }
    if ($key -eq 'DATABASE_URL' -and $val -match 'filmlab_local_dev') { return 'CONFIGURED (Local Dev Default)' }
    return 'CONFIGURED'
}

Write-Host "`nFilmLab Environment & External Integration Status (Secret Values Masked)`n" -ForegroundColor Cyan
Write-Host (".env present: " + (Test-Path $EnvFile))

$checks = @(
    @{ Category='Core'; Key='NODE_ENV'; Kind='str'; Req='Recommended' },
    @{ Category='Core'; Key='INTERNAL_SERVICE_SECRET'; Kind='secret'; Req='Required (Prod >=32 chars)' },
    @{ Category='Core'; Key='MEDIA_SIGNING_SECRET'; Kind='secret'; Req='Recommended' },
    @{ Category='Core'; Key='TRUST_PROXY_HOPS'; Kind='str'; Req='Local Default 0' },
    @{ Category='Core'; Key='DATABASE_URL'; Kind='pg'; Req='Local/Host Postgres' },
    @{ Category='Core'; Key='KAFKA_BROKERS'; Kind='str'; Req='Required for Apache Kafka' },
    @{ Category='Supabase'; Key='SUPABASE_DATABASE_URL'; Kind='pg'; Req='Required for Mode 4 Cloud' },
    @{ Category='Supabase'; Key='SUPABASE_URL'; Kind='url'; Req='Required for Supabase' },
    @{ Category='Supabase'; Key='SUPABASE_PUBLISHABLE_KEY'; Kind='secret'; Req='Required for Supabase' },
    @{ Category='Supabase'; Key='SUPABASE_SECRET_KEY'; Kind='secret'; Req='Required for Storage Upload' },
    @{ Category='Supabase'; Key='SUPABASE_SERVICE_ROLE_KEY'; Kind='secret'; Req='Optional Legacy Service Key' },
    @{ Category='Supabase'; Key='SUPABASE_JWKS_URL'; Kind='url'; Req='Required for ES256 JWKS' },
    @{ Category='Supabase'; Key='SUPABASE_AUDIENCE'; Kind='str'; Req='Recommended (authenticated)' },
    @{ Category='Supabase'; Key='SUPABASE_STORAGE_BUCKET_SCANS'; Kind='str'; Req='Required (film-scans-private)' },
    @{ Category='Frontend'; Key='VITE_SUPABASE_URL'; Kind='url'; Req='Required for Live Web Auth' },
    @{ Category='Frontend'; Key='VITE_SUPABASE_PUBLISHABLE_KEY'; Kind='secret'; Req='Required for Live Web Auth' },
    @{ Category='Gemini AI'; Key='AI_PROVIDER'; Kind='str'; Req='Default gemini' },
    @{ Category='Gemini AI'; Key='AI_DISABLE_PAID_FALLBACK'; Kind='str'; Req='Recommended true' },
    @{ Category='Gemini AI'; Key='GEMINI_API_KEY'; Kind='secret'; Req='Required for Live LLM' },
    @{ Category='Gemini AI'; Key='GEMINI_MODEL_ID'; Kind='str'; Req='Env-configured Chat Model' },
    @{ Category='Gemini AI'; Key='GEMINI_EMBEDDING_MODEL_ID'; Kind='str'; Req='Env-configured Embedding Model' },
    @{ Category='DevSecOps'; Key='SNYK_TOKEN'; Kind='secret'; Req='CI Secret / Optional Local' },
    @{ Category='DevSecOps'; Key='SEMGREP_APP_TOKEN'; Kind='secret'; Req='CI Secret / Optional Local' },
    @{ Category='DevSecOps'; Key='GITGUARDIAN_API_KEY'; Kind='secret'; Req='CI Secret / Optional Local' }
)

$rows = $checks | ForEach-Object {
    [PSCustomObject]@{
        Category = $_.Category
        Variable = $_.Key
        Requirement = $_.Req
        Status = (Get-Status $_.Key $_.Kind)
    }
}
$rows | Format-Table -AutoSize
