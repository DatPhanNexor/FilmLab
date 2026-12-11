[CmdletBinding()]
param(
  [string]$BaselineCsvPath
)
$ErrorActionPreference = 'Stop'

$agentRoot = Split-Path -Parent $PSScriptRoot
$repoRoot = Split-Path -Parent $agentRoot
Set-Location $repoRoot

if ($BaselineCsvPath) {
  if (-not (Test-Path -LiteralPath $BaselineCsvPath)) { throw "Baseline CSV not found: $BaselineCsvPath" }
  $rows = Import-Csv -LiteralPath $BaselineCsvPath
  $missing = 0
  $mismatches = 0
  foreach ($r in $rows) {
    if (-not (Test-Path -LiteralPath $r.Path)) {
      Write-Host "PROTECTED_MISSING: $($r.Path)" -ForegroundColor Red
      $missing++
    } else {
      $now = (Get-FileHash -LiteralPath $r.Path -Algorithm SHA256).Hash
      if ($now -ne $r.Hash) {
        Write-Host "PROTECTED_HASH_MISMATCH: $($r.Path)" -ForegroundColor Red
        $mismatches++
      }
    }
  }
  Write-Host "PROTECTED_BASELINE_COUNT=$($rows.Count)"
  Write-Host "PROTECTED_MISSING_COUNT=$missing"
  Write-Host "PROTECTED_HASH_MISMATCH_COUNT=$mismatches"
  if ($missing -gt 0 -or $mismatches -gt 0) { exit 1 }
  exit 0
}

$protectedPrefixes = @('backend/', 'frontend/', 'mobile/', 'infrastructure/', 'research/', 'scripts/', 'testing/', '.github/workflows/', 'docker-compose.yml')
$statusLines = git status --porcelain=v1 -uall
$touched = 0
foreach ($line in $statusLines) {
  $p = $line.Substring(3).Trim().Replace('\', '/')
  foreach ($pref in $protectedPrefixes) {
    if ($p -eq $pref -or $p.StartsWith($pref)) {
      Write-Host "PROTECTED_GIT_CHANGE: $line" -ForegroundColor Red
      $touched++
    }
  }
}
Write-Host "PROTECTED_GIT_TOUCH_COUNT=$touched"
if ($touched -gt 0) { exit 1 }
exit 0
