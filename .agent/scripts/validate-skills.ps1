[CmdletBinding()]
param()
$ErrorActionPreference = 'Stop'

$agentRoot = Split-Path -Parent $PSScriptRoot
$skillsRoot = Join-Path $agentRoot 'skills'
$skillDirs = Get-ChildItem -LiteralPath $skillsRoot -Directory | Sort-Object Name

$seenNames = @{}
$dupes = 0
$invalid = 0
$brokenLinks = 0

foreach ($dir in $skillDirs) {
  $skillMd = Join-Path $dir.FullName 'SKILL.md'
  if (-not (Test-Path -LiteralPath $skillMd)) {
    Write-Host "MISSING_SKILL_MD: $($dir.Name)" -ForegroundColor Red
    $invalid++
    continue
  }
  $raw = Get-Content -LiteralPath $skillMd -Raw -Encoding UTF8
  $nameMatch = [regex]::Match($raw, '(?m)^name:\s*(.+)$')
  $hasDesc = $raw -match '(?m)^description:'
  if (-not $nameMatch.Success -or -not $hasDesc) {
    Write-Host "INVALID_FRONTMATTER: $($dir.Name)" -ForegroundColor Red
    $invalid++
    continue
  }
  $fmName = $nameMatch.Groups[1].Value.Trim().Trim('"').Trim("'")
  if ($fmName -ne $dir.Name) {
    Write-Host "NAME_MISMATCH: dir=$($dir.Name) frontmatter=$fmName" -ForegroundColor Red
    $invalid++
  }
  if ($seenNames.ContainsKey($fmName)) {
    Write-Host "DUPLICATE_SKILL_NAME: $fmName" -ForegroundColor Red
    $dupes++
  } else {
    $seenNames[$fmName] = $dir.FullName
  }

  $links = [regex]::Matches($raw, '\[[^\]]+\]\(([^)#]+)(#[^)]*)?\)')
  foreach ($m in $links) {
    $rel = $m.Groups[1].Value.Trim()
    if ($rel -match '^(https?:|mailto:|file:|conversation:)') { continue }
    if (-not (Test-Path -LiteralPath (Join-Path $dir.FullName $rel))) {
      Write-Host "BROKEN_SKILL_REF: $($dir.Name) -> $rel" -ForegroundColor Red
      $brokenLinks++
    }
  }
}

Write-Host "SKILLS_TOTAL=$($skillDirs.Count)"
Write-Host "DUPLICATE_ACTIVE_SKILL_COUNT=$dupes"
Write-Host "INVALID_SKILL_COUNT=$invalid"
Write-Host "BROKEN_SKILL_LINKS_COUNT=$brokenLinks"
if ($dupes -gt 0 -or $invalid -gt 0 -or $brokenLinks -gt 0) { exit 1 }
exit 0
