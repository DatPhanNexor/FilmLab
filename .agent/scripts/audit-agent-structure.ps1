[CmdletBinding()]
param()
$ErrorActionPreference = 'Stop'

$agentRoot = Split-Path -Parent $PSScriptRoot
$repoRoot = Split-Path -Parent $agentRoot
$requiredDirs = @('rules', 'skills', 'workflows', 'docs', 'agents', 'evals', 'scripts')
$forbiddenDupes = @('subagents', 'skills-copy', 'skills-new', 'skills-v2', 'rules-backup', 'agent-agent')

$errors = 0
foreach ($d in $requiredDirs) {
  $p = Join-Path $agentRoot $d
  if (-not (Test-Path -LiteralPath $p -PathType Container)) {
    Write-Host "MISSING_DIR: .agent/$d" -ForegroundColor Red
    $errors++
  }
}
foreach ($fd in $forbiddenDupes) {
  $p = Join-Path $agentRoot $fd
  if (Test-Path -LiteralPath $p) {
    Write-Host "FORBIDDEN_DUPLICATE_DIR: .agent/$fd" -ForegroundColor Red
    $errors++
  }
}
if (-not (Test-Path -LiteralPath (Join-Path $agentRoot 'README.md'))) {
  Write-Host 'MISSING_FILE: .agent/README.md' -ForegroundColor Red
  $errors++
}

$agentIds = @{}
$agentFiles = Get-ChildItem -Path (Join-Path $agentRoot 'agents') -Filter '*.md' -File | Sort-Object Name
$dupeAgents = 0
foreach ($af in $agentFiles) {
  $id = $af.BaseName
  if ($agentIds.ContainsKey($id)) { $dupeAgents++ } else { $agentIds[$id] = $af.FullName }
}

$nestedGit = Get-ChildItem -Path $agentRoot -Force -Recurse -ErrorAction SilentlyContinue | Where-Object { $_.Name -eq '.git' }
$badAgentDirs = Get-ChildItem -Path $agentRoot -Directory | Where-Object { $_.Name -notmatch '^[a-z0-9-]+$' }
$approvedRepoTopDirs = @(
  '.agent',
  '.git',
  '.github',
  '.vscode',
  'backend',
  'docs',
  'frontend',
  'infrastructure',
  'mobile',
  'node_modules',
  'research',
  'scripts',
  'security',
  'testing'
)
$badRepoDirs = Get-ChildItem -Path $repoRoot -Force -Directory | Where-Object { $approvedRepoTopDirs -notcontains $_.Name }
$invalidTopDirCount = $badAgentDirs.Count + $badRepoDirs.Count

Write-Host "REPO_ROOT=$repoRoot"
Write-Host "RULES_COUNT=$((Get-ChildItem -Path (Join-Path $agentRoot 'rules') -Filter '*.md' -File).Count)"
Write-Host "WORKFLOW_RUNBOOKS_COUNT=$((Get-ChildItem -Path (Join-Path $agentRoot 'workflows') -Filter '*.md' -File).Count)"
Write-Host "CUSTOM_AGENT_SPECS_COUNT=$($agentFiles.Count)"
Write-Host "DUPLICATE_AGENT_IDENTIFIER_COUNT=$dupeAgents"
Write-Host "NESTED_GIT_COUNT=$($nestedGit.Count)"
Write-Host "INVALID_TOP_DIR_NAMES=$invalidTopDirCount"
if ($errors -gt 0 -or $dupeAgents -gt 0 -or $nestedGit.Count -gt 0 -or $invalidTopDirCount -gt 0) { exit 1 }
exit 0
