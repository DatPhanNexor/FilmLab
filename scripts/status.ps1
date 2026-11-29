$ErrorActionPreference = 'Continue'
$Root = Split-Path -Parent $PSScriptRoot
$ComposeCore = Join-Path $Root 'docker-compose.yml'
$ComposeFull = Join-Path $Root 'infrastructure\compose\full.yml'

Write-Host ""
Write-Host "FILMLAB ENTERPRISE PLATFORM" -ForegroundColor Cyan
Write-Host "Compose Project: film-lab" -ForegroundColor Cyan
Write-Host ""

$psRaw = docker compose -p film-lab -f $ComposeCore -f $ComposeFull ps -a --format json 2>$null
$containers = @{}
if ($psRaw) {
  foreach ($line in $psRaw) {
    if (-not $line.Trim()) { continue }
    $obj = $line | ConvertFrom-Json
    $containers[$obj.Service] = $obj
  }
}

$statsMap = @{}
$ids = docker compose -p film-lab -f $ComposeCore -f $ComposeFull ps -q 2>$null
if ($ids) {
  $statsRaw = docker stats --no-stream --format "{{.Name}}|{{.CPUPerc}}|{{.MemUsage}}" $ids 2>$null
  foreach ($line in $statsRaw) {
    $parts = $line -split '\|'
    if ($parts.Length -ge 3) {
      $statsMap[$parts[0]] = @{ Cpu = $parts[1]; Mem = ($parts[2] -split '/')[0].Trim() }
    }
  }
}

function Parse-MiB([string]$memStr) {
  if ($memStr -match '([\d\.]+)\s*GiB') { return [double]$Matches[1] * 1024 }
  if ($memStr -match '([\d\.]+)\s*MiB') { return [double]$Matches[1] }
  if ($memStr -match '([\d\.]+)\s*KiB') { return [double]$Matches[1] / 1024 }
  return 0.0
}

function Parse-Cpu([string]$cpuStr) {
  if ($cpuStr -match '([\d\.]+)%') { return [double]$Matches[1] }
  return 0.0
}

function Get-HealthState($svcObj) {
  if (-not $svcObj) { return 'MISSING' }
  if ($svcObj.State -ne 'running') { return 'STOPPED' }
  if ($svcObj.Health -eq 'healthy') { return 'HEALTHY' }
  if ($svcObj.Health -eq 'unhealthy') { return 'UNHEALTHY' }
  return 'DEGRADED'
}

$appRows = @(
  @{ Id = '00'; Name = 'API Gateway';          Svc = 'api-gateway';         Port = '3000'; Biz = $false },
  @{ Id = '01'; Name = 'Profile Service';      Svc = 'profile';             Port = '3001'; Biz = $true },
  @{ Id = '02'; Name = 'Lab Service';          Svc = 'lab';                 Port = '3002'; Biz = $true },
  @{ Id = '03'; Name = 'Order Service';        Svc = 'order';               Port = '3003'; Biz = $true },
  @{ Id = '04'; Name = 'Workflow Service';     Svc = 'workflow';            Port = '3004'; Biz = $true },
  @{ Id = '05'; Name = 'Media Service';        Svc = 'media';               Port = '3005'; Biz = $true },
  @{ Id = '06'; Name = 'Payment Service';      Svc = 'payment';             Port = '3006'; Biz = $true },
  @{ Id = '07'; Name = 'Logistics Service';    Svc = 'logistics';           Port = '3007'; Biz = $true },
  @{ Id = '08'; Name = 'Marketplace Service';  Svc = 'marketplace';         Port = '3008'; Biz = $true },
  @{ Id = '09'; Name = 'Community Service';    Svc = 'community';           Port = '3009'; Biz = $true },
  @{ Id = '10'; Name = 'Review Service';       Svc = 'review';              Port = '3010'; Biz = $true },
  @{ Id = '11'; Name = 'AI Service';           Svc = 'ai';                  Port = '3011'; Biz = $true },
  @{ Id = '12'; Name = 'Notification Service'; Svc = 'notification';        Port = '3012'; Biz = $true },
  @{ Id = '13'; Name = 'Platform Operations';  Svc = 'platform-operations'; Port = '3013'; Biz = $true }
)

Write-Host ("{0,-4} {1,-22} {2,-6} {3,-10} {4,-8} {5,-10}" -f 'ID','SERVICE','PORT','HEALTH','CPU','RAM')
Write-Host ('-' * 64)

$bizHealthy = 0
$appHealthy = 0
$runningTotal = 0
$totalCpu = 0.0
$totalMemMiB = 0.0

foreach ($r in $appRows) {
  $c = $containers[$r.Svc]
  $state = Get-HealthState $c
  $st = if ($c -and $statsMap.ContainsKey($c.Name)) { $statsMap[$c.Name] } else { @{ Cpu = '-'; Mem = '-' } }
  if ($c -and $c.State -eq 'running') {
    $runningTotal++
    $totalCpu += Parse-Cpu $st.Cpu
    $totalMemMiB += Parse-MiB $st.Mem
  }
  if ($state -eq 'HEALTHY') {
    $appHealthy++
    if ($r.Biz) { $bizHealthy++ }
  }
  $color = if ($state -eq 'HEALTHY') { 'Green' } elseif ($state -eq 'STOPPED' -or $state -eq 'MISSING') { 'Yellow' } else { 'Red' }
  Write-Host ("{0,-4} {1,-22} {2,-6} {3,-10} {4,-8} {5,-10}" -f $r.Id, $r.Name, $r.Port, $state, $st.Cpu, $st.Mem) -ForegroundColor $color
}

Write-Host ""
Write-Host "INFRASTRUCTURE" -ForegroundColor Cyan
Write-Host ('-' * 64)
foreach ($inf in @(
  @{ Name = 'Frontend (Web)'; Svc = 'frontend'; Port = '5173' },
  @{ Name = 'PostgreSQL';     Svc = 'postgres'; Port = '5432' },
  @{ Name = 'RabbitMQ';       Svc = 'rabbitmq'; Port = '5672' }
)) {
  $c = $containers[$inf.Svc]
  $state = Get-HealthState $c
  $st = if ($c -and $statsMap.ContainsKey($c.Name)) { $statsMap[$c.Name] } else { @{ Cpu = '-'; Mem = '-' } }
  if ($c -and $c.State -eq 'running') {
    $runningTotal++
    $totalCpu += Parse-Cpu $st.Cpu
    $totalMemMiB += Parse-MiB $st.Mem
  }
  $color = if ($state -eq 'HEALTHY') { 'Green' } else { 'Yellow' }
  Write-Host ("{0,-4} {1,-22} {2,-6} {3,-10} {4,-8} {5,-10}" -f '--', $inf.Name, $inf.Port, $state, $st.Cpu, $st.Mem) -ForegroundColor $color
}

# Check Cloud integrations from .env without printing secrets
$envFile = Join-Path $Root '.env'
$envVals = @{}
if (Test-Path $envFile) {
  foreach ($l in (Get-Content $envFile)) {
    if ($l -match '^\s*([A-Z0-9_]+)\s*=\s*(.*)$') { $envVals[$Matches[1]] = $Matches[2].Trim() }
  }
}
$supaConfigured = ($envVals['SUPABASE_URL'] -and ($envVals['SUPABASE_URL'] -notmatch 'YOUR_PROJECT_REF'))
$geminiConfigured = ($envVals['GEMINI_API_KEY'] -and $envVals['GEMINI_API_KEY'].Length -gt 10)
$cloudSummary = "Supabase=" + ($(if ($supaConfigured) { 'CONFIGURED' } else { 'BLOCKED(missing)' })) + ", Gemini=" + ($(if ($geminiConfigured) { 'CONFIGURED' } else { 'BLOCKED(missing)' }))

Write-Host ""
Write-Host "Business Services:     $bizHealthy/13"
Write-Host "Application Processes: $appHealthy/14"
Write-Host "Running Containers:    $runningTotal/17"
Write-Host ("Total CPU:             {0:N2}%" -f $totalCpu)
Write-Host ("Total RAM:             {0:N1} MiB ({1:N2} GiB)" -f $totalMemMiB, ($totalMemMiB / 1024.0))
Write-Host "Cloud Integrations:    $cloudSummary"
Write-Host ""
