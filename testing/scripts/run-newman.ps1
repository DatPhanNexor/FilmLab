[CmdletBinding()]
param(
  [string]$Collection = 'testing\postman\FilmLab.Full.postman_collection.json',
  [string]$Environment = 'testing\postman\FilmLab.Local.postman_environment.json',
  [string]$ReportPath = 'testing\reports\postman\newman-full-report.json'
)

$ErrorActionPreference = 'Stop'
$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$CollectionPath = if ([System.IO.Path]::IsPathRooted($Collection)) { $Collection } else { Join-Path $RepoRoot $Collection }
$EnvironmentPath = if ([System.IO.Path]::IsPathRooted($Environment)) { $Environment } else { Join-Path $RepoRoot $Environment }
$OutputPath = if ([System.IO.Path]::IsPathRooted($ReportPath)) { $ReportPath } else { Join-Path $RepoRoot $ReportPath }
$OutputDir = Split-Path -Parent $OutputPath
New-Item -ItemType Directory -Force -Path $OutputDir | Out-Null

Write-Host "[FilmLab] Running Newman suite cleanly with post-run JWT redaction..." -ForegroundColor Cyan
Push-Location $RepoRoot
try {
  $prev = $ErrorActionPreference
  $ErrorActionPreference = 'Continue'
  & npx.cmd newman run $CollectionPath -e $EnvironmentPath --reporters cli,json --reporter-json-export $OutputPath
  $newmanExit = $LASTEXITCODE
  $ErrorActionPreference = $prev

  if (Test-Path $OutputPath) {
    $raw = [System.IO.File]::ReadAllText($OutputPath, [System.Text.Encoding]::UTF8)
    # Redact any JWS JWTs (header.payload.signature) immediately before leaving the script
    $redacted = [regex]::Replace($raw, 'eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}', '[REDACTED_DEV_JWT]')
    [System.IO.File]::WriteAllText($OutputPath, $redacted, (New-Object System.Text.UTF8Encoding $false))

    if ($redacted -match 'eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.') {
      throw "Unredacted JWT pattern detected inside $OutputPath after sanitization!"
    }
    Write-Host "[FilmLab] Sanitized Newman report written to $OutputPath (0 unredacted JWTs)." -ForegroundColor Green
  }

  if ($newmanExit -ne 0) {
    exit $newmanExit
  }
} finally {
  Pop-Location
}
