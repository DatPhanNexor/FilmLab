$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $PSScriptRoot
$Ignore = @('node_modules', '.git', 'dist', 'generated', 'coverage', '.dart_tool', 'build', '.gradle', '.idea', '.ci-reports')

function Get-TreeLines {
  param([string]$Path, [string]$Prefix = '')
  $entries = Get-ChildItem -LiteralPath $Path -Force |
    Where-Object {
      ($Ignore -notcontains $_.Name) -and
      ($_.FullName -notmatch '[/\\]infrastructure[/\\]maps[/\\](data|fonts|\.tools)([/\\]|$)')
    } |
    Sort-Object { -not $_.PSIsContainer }, Name
  $count = $entries.Count
  $i = 0
  foreach ($entry in $entries) {
    $i++
    $isLast = ($i -eq $count)
    $branch = if ($isLast) { '\-- ' } else { '|-- ' }
    "$Prefix$branch$($entry.Name)"
    if ($entry.PSIsContainer) {
      $childPrefix = if ($isLast) { "$Prefix    " } else { "$Prefix|   " }
      Get-TreeLines -Path $entry.FullName -Prefix $childPrefix
    }
  }
}

$outDir = Join-Path $Root 'docs\06-project-management'
New-Item -ItemType Directory -Force -Path $outDir | Out-Null
$outFile = Join-Path $outDir 'PROJECT_TREE.txt'
$lines = @('FilmLab/') + (Get-TreeLines -Path $Root)
[System.IO.File]::WriteAllText($outFile, ($lines -join "`n") + "`n", (New-Object System.Text.UTF8Encoding $false))
Write-Host "[FilmLab] Updated docs/06-project-management/PROJECT_TREE.txt ($($lines.Count) lines)." -ForegroundColor Green
