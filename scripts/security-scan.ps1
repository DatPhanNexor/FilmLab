[CmdletBinding()]
param(
  [ValidateSet('Quick', 'Full', 'Container', 'Secrets', 'Cloud', 'CI')]
  [string]$Mode = 'Full'
)

$ErrorActionPreference = 'Stop'
$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$ReportDir = Join-Path $RepoRoot 'testing\reports\security'
$SbomDir = Join-Path $ReportDir 'sbom'
New-Item -ItemType Directory -Force -Path $ReportDir, $SbomDir | Out-Null

# Ensure winget / Python user scripts are discoverable in current shell
$env:Path = [System.Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' +
            [System.Environment]::GetEnvironmentVariable('Path', 'User') + ';' +
            "$env:LOCALAPPDATA\Microsoft\WinGet\Links;" +
            "$env:APPDATA\Python\Python310\Scripts"

$Results = [System.Collections.Generic.List[object]]::new()
function Record-Check {
  param([string]$Name, [string]$Status, [string]$Detail, [string]$Artifact = '')
  $Results.Add([pscustomobject]@{
    check = $Name
    status = $Status
    detail = $Detail
    artifact = $Artifact
  })
  $color = switch ($Status) { 'PASS' { 'Green' } 'FAIL' { 'Red' } 'WARN' { 'Yellow' } 'BLOCKED' { 'Yellow' } default { 'Cyan' } }
  Write-Host ("[{0}] {1} - {2}" -f $Status, $Name, $Detail) -ForegroundColor $color
}

function Invoke-Native {
  param([scriptblock]$Command)
  $prev = $ErrorActionPreference
  $ErrorActionPreference = 'Continue'
  try {
    & $Command
    return $LASTEXITCODE
  } finally {
    $ErrorActionPreference = $prev
  }
}

function Invoke-NpmAudit {
  foreach ($scope in @('backend', 'frontend')) {
    $dir = Join-Path $RepoRoot $scope
    $outFile = Join-Path $ReportDir "$scope-audit-prod.json"
    Push-Location $dir
    try {
      $raw = $null
      $exit = Invoke-Native {
        $script:__npmOut = & npm.cmd audit --omit=dev --json 2>$null
      }
      $raw = $script:__npmOut
      $text = ($raw -join "`n")
      [System.IO.File]::WriteAllText($outFile, $text, (New-Object System.Text.UTF8Encoding $false))
      $parsed = $text | ConvertFrom-Json -ErrorAction SilentlyContinue
      $meta = $parsed.metadata.vulnerabilities
      if ($exit -eq 0 -and ($meta.critical -eq 0) -and ($meta.high -eq 0)) {
        Record-Check "npm-audit-$scope-prod" 'PASS' "crit=$($meta.critical) high=$($meta.high) mod=$($meta.moderate) low=$($meta.low)" $outFile
      } else {
        Record-Check "npm-audit-$scope-prod" 'FAIL' "exit=$exit crit=$($meta.critical) high=$($meta.high)" $outFile
      }
    } finally {
      Pop-Location
    }
  }
}

function Invoke-Gitleaks {
  param([bool]$History = $true)
  $hasNative = Get-Command gitleaks -ErrorAction SilentlyContinue

  # Working-tree scan (always executes cleanly even before initial commit)
  $dirSarif = Join-Path $ReportDir 'gitleaks-dir.sarif'
  $dirExit = Invoke-Native {
    if ($hasNative) {
      & gitleaks dir $RepoRoot --no-banner --redact --report-format sarif --report-path $dirSarif 2>&1 | Out-Host
    } else {
      & docker run --rm -v "${RepoRoot}:/repo" zricethezav/gitleaks:latest dir /repo --no-banner --redact --report-format sarif --report-path /repo/testing/reports/security/gitleaks-dir.sarif 2>&1 | Out-Host
    }
  }
  Record-Check 'gitleaks-dir' ($(if ($dirExit -eq 0) { 'PASS' } else { 'FAIL' })) "exit=$dirExit" $dirSarif

  if ($History) {
    $hasCommits = (Invoke-Native { & git -C $RepoRoot rev-parse --verify HEAD 2>$null | Out-Null }) -eq 0
    if (-not $hasCommits) {
      Record-Check 'gitleaks-git-history' 'PASS' '0 commits in repository yet (working-tree dir scan clean)' $dirSarif
      return
    }
    $gitSarif = Join-Path $ReportDir 'gitleaks-history.sarif'
    $gitExit = Invoke-Native {
      if ($hasNative) {
        & gitleaks git $RepoRoot --no-banner --redact --report-format sarif --report-path $gitSarif 2>&1 | Out-Host
      } else {
        & docker run --rm -v "${RepoRoot}:/repo" zricethezav/gitleaks:latest git /repo --no-banner --redact --report-format sarif --report-path /repo/testing/reports/security/gitleaks-history.sarif 2>&1 | Out-Host
      }
    }
    Record-Check 'gitleaks-git-history' ($(if ($gitExit -eq 0) { 'PASS' } else { 'FAIL' })) "exit=$gitExit" $gitSarif
  }
}

function Invoke-Semgrep {
  param([bool]$QuickOnly = $false)
  $testExit = Invoke-Native {
    & docker run --rm -v "${RepoRoot}:/src" -w /src semgrep/semgrep:latest `
      semgrep --test --config /src/testing/security/semgrep/filmlab-security-rules.yml /src/testing/security/semgrep/rule-tests.ts 2>&1 | Out-Host
  }
  Record-Check 'semgrep-custom-rule-tests' ($(if ($testExit -eq 0) { 'PASS' } else { 'FAIL' })) "exit=$testExit" 'testing/security/semgrep/filmlab-security-rules.yml'

  if (-not $QuickOnly) {
    $sarifPath = Join-Path $ReportDir 'semgrep.sarif'
    $scanExit = Invoke-Native {
      $shScript = @'
set -e
mkdir -p /tmp/scan/backend /tmp/scan/frontend /tmp/scan/mobile /tmp/rules
cp -r /host/backend/apps /tmp/scan/backend/
cp -r /host/backend/libs /tmp/scan/backend/
cp -r /host/frontend/src /tmp/scan/frontend/
cp -r /host/mobile/lib /tmp/scan/mobile/
cp -r /host/infrastructure /tmp/scan/
python3 - <<'PY'
import urllib.request
for slug in ["typescript", "owasp-top-ten", "security-audit"]:
    req = urllib.request.Request(f"https://semgrep.dev/c/p/{slug}", headers={"User-Agent": "FilmLab-DevSecOps"})
    with urllib.request.urlopen(req, timeout=20) as r:
        data = r.read()
    with open(f"/tmp/rules/p-{slug}.yml", "wb") as f:
        f.write(data)
PY
cd /tmp/scan
semgrep scan --metrics=off --no-git-ignore -j 4 \
  --config /host/testing/security/semgrep/filmlab-security-rules.yml \
  --config /tmp/rules/p-typescript.yml \
  --config /tmp/rules/p-owasp-top-ten.yml \
  --config /tmp/rules/p-security-audit.yml \
  --error --sarif --sarif-output=/out/semgrep.sarif .
'@ -replace "`r`n", "`n"
      $b64 = [Convert]::ToBase64String([System.Text.Encoding]::UTF8.GetBytes($shScript))
      & docker run --rm -v "${RepoRoot}:/host:ro" -v "${ReportDir}:/out:rw" semgrep/semgrep:latest sh -c "echo $b64 | base64 -d | sh" 2>&1 | Out-Host
    }
    $parsed = Get-Content $sarifPath -Raw -ErrorAction SilentlyContinue | ConvertFrom-Json -ErrorAction SilentlyContinue
    $count = if ($parsed -and $parsed.runs -and $parsed.runs.Count -gt 0 -and $null -ne $parsed.runs[0].results) { $parsed.runs[0].results.Count } else { -1 }
    Record-Check 'semgrep-sast' ($(if ($scanExit -eq 0 -and $count -eq 0) { 'PASS' } else { 'FAIL' })) "findings=$count exit=$scanExit" $sarifPath
  }
}

function Invoke-TrivyConfigAndFs {
  param([bool]$IncludeFs = $true, [bool]$GenerateSbom = $true)
  $hasTrivy = Get-Command trivy -ErrorAction SilentlyContinue
  $iacOut = Join-Path $ReportDir 'trivy-config.json'
  $cfgExit = Invoke-Native {
    if ($hasTrivy) {
      & trivy config "$RepoRoot\infrastructure" --severity HIGH,CRITICAL --exit-code 1 --format json --output $iacOut 2>&1 | Out-Host
    } else {
      & docker run --rm -v "${RepoRoot}:/src" -w /src ghcr.io/aquasecurity/trivy:latest `
        config /src/infrastructure --severity HIGH,CRITICAL --exit-code 1 --format json --output /src/testing/reports/security/trivy-config.json 2>&1 | Out-Host
    }
  }
  Record-Check 'trivy-iac-config' ($(if ($cfgExit -eq 0) { 'PASS' } else { 'FAIL' })) "HIGH/CRITICAL gate exit=$cfgExit" $iacOut

  if ($IncludeFs) {
    $fsOut = Join-Path $ReportDir 'trivy-fs.json'
    $fsExit = Invoke-Native {
      if ($hasTrivy) {
        & trivy fs $RepoRoot --scanners vuln,misconfig,secret --severity HIGH,CRITICAL --exit-code 1 `
          --skip-dirs node_modules --skip-dirs dist --skip-dirs build --skip-dirs .dart_tool --skip-dirs backend/prisma `
          --format json --output $fsOut 2>&1 | Out-Host
      } else {
        & docker run --rm -v "${RepoRoot}:/src" -w /src ghcr.io/aquasecurity/trivy:latest `
          fs /src --scanners vuln,misconfig,secret --severity HIGH,CRITICAL --exit-code 1 `
          --skip-dirs node_modules --skip-dirs dist --skip-dirs build --skip-dirs .dart_tool --skip-dirs backend/prisma `
          --format json --output /src/testing/reports/security/trivy-fs.json 2>&1 | Out-Host
      }
    }
    Record-Check 'trivy-fs' ($(if ($fsExit -eq 0) { 'PASS' } else { 'FAIL' })) "HIGH/CRITICAL gate exit=$fsExit" $fsOut
  }

  if ($GenerateSbom) {
    $sbomRepo = Join-Path $SbomDir 'filmlab-fs-cyclonedx.json'
    $sbomExit = Invoke-Native {
      if ($hasTrivy) {
        & trivy fs $RepoRoot --skip-dirs node_modules --skip-dirs dist --skip-dirs build --skip-dirs .dart_tool --skip-dirs backend/prisma `
          --format cyclonedx --output $sbomRepo 2>&1 | Out-Null
      } else {
        & docker run --rm -v "${RepoRoot}:/src" -w /src ghcr.io/aquasecurity/trivy:latest `
          fs /src --skip-dirs node_modules --skip-dirs dist --skip-dirs build --skip-dirs .dart_tool --skip-dirs backend/prisma `
          --format cyclonedx --output /src/testing/reports/security/sbom/filmlab-fs-cyclonedx.json 2>&1 | Out-Null
      }
    }
    Record-Check 'sbom-fs-cyclonedx' ($(if ($sbomExit -eq 0) { 'PASS' } else { 'FAIL' })) 'CycloneDX repo SBOM generated' $sbomRepo
  }
}

function Invoke-TrivyContainers {
  $hasTrivy = Get-Command trivy -ErrorAction SilentlyContinue
  $images = Invoke-Native { $script:__imgs = & docker ps --filter 'label=com.docker.compose.project=film-lab' --format '{{.Image}}' | Sort-Object -Unique } | Out-Null
  $images = $script:__imgs
  if (-not $images) {
    Record-Check 'trivy-containers' 'BLOCKED' 'No running film-lab containers found'
    return
  }
  foreach ($img in $images) {
    $safeName = ($img -replace '[^a-zA-Z0-9._-]', '_')
    $outJson = Join-Path $ReportDir "trivy-img-$safeName.json"
    $sbomImg = Join-Path $SbomDir "sbom-$safeName.cdx.json"
    $scanExit = Invoke-Native {
      if ($hasTrivy) {
        & trivy image $img --scanners vuln --severity HIGH,CRITICAL --format json --output $outJson 2>&1 | Out-Null
        if ($safeName -in @('film-lab-api-gateway', 'film-lab-frontend', 'filmlab-postgres_pg16-patched', 'filmlab-rabbitmq_3.13-alpine-patched', 'pgvector_pgvector_pg16', 'rabbitmq_3.13-management-alpine')) {
          & trivy image $img --scanners vuln --format cyclonedx --output $sbomImg 2>&1 | Out-Null
        }
      } else {
        & docker run --rm -v /var/run/docker.sock:/var/run/docker.sock -v "${RepoRoot}:/src" ghcr.io/aquasecurity/trivy:latest `
          image $img --scanners vuln --severity HIGH,CRITICAL --format json --output "/src/testing/reports/security/trivy-img-$safeName.json" 2>&1 | Out-Null
      }
    }
    $parsed = Get-Content $outJson -Raw -ErrorAction SilentlyContinue | ConvertFrom-Json -ErrorAction SilentlyContinue
    $vulnCount = 0
    if ($parsed -and $parsed.Results) {
      foreach ($r in $parsed.Results) {
        if ($r.Vulnerabilities) { $vulnCount += $r.Vulnerabilities.Count }
      }
    }
    $status = if ($scanExit -ne 0) { 'FAIL' } elseif ($vulnCount -eq 0) { 'PASS' } else { 'WARN' }
    Record-Check "trivy-image-$safeName" $status "HIGH/CRITICAL=$vulnCount" $outJson
  }
}

function Invoke-CloudScanners {
  if ([string]::IsNullOrWhiteSpace($env:SNYK_TOKEN)) {
    Record-Check 'snyk-cloud-sca' 'BLOCKED' 'SNYK_TOKEN environment variable not set'
  } else {
    $snykOut = Join-Path $ReportDir 'snyk-backend.json'
    $snykFrontendOut = Join-Path $ReportDir 'snyk-frontend.json'
    $snykExit = Invoke-Native {
      & docker run --rm -e SNYK_TOKEN -v "${RepoRoot}:/project" -w /project/backend snyk/snyk:node snyk test --severity-threshold=high --json | Out-File -FilePath $snykOut -Encoding utf8
    }
    $snykFeExit = Invoke-Native {
      & docker run --rm -e SNYK_TOKEN -v "${RepoRoot}:/project" -w /project/frontend snyk/snyk:node snyk test --severity-threshold=high --json | Out-File -FilePath $snykFrontendOut -Encoding utf8
    }
    $bothOk = ($snykExit -eq 0 -and $snykFeExit -eq 0)
    Record-Check 'snyk-cloud-sca' ($(if ($bothOk) { 'PASS' } else { 'FAIL' })) "backend_exit=$snykExit frontend_exit=$snykFeExit" $snykOut
  }

  if ([string]::IsNullOrWhiteSpace($env:SEMGREP_APP_TOKEN)) {
    Record-Check 'semgrep-appsec-cloud' 'BLOCKED' 'SEMGREP_APP_TOKEN environment variable not set (local OSS SAST active)'
  } else {
    $semgrepCloudOut = Join-Path $ReportDir 'semgrep-cloud.sarif'
    $sgCloudExit = Invoke-Native {
      & docker run --rm -e SEMGREP_APP_TOKEN -v "${RepoRoot}:/src" -w /src semgrep/semgrep:latest semgrep ci --sarif --sarif-output=/src/testing/reports/security/semgrep-cloud.sarif 2>&1 | Out-Host
    }
    Record-Check 'semgrep-appsec-cloud' ($(if ($sgCloudExit -eq 0) { 'PASS' } else { 'FAIL' })) "exit=$sgCloudExit" $semgrepCloudOut
  }

  if ([string]::IsNullOrWhiteSpace($env:GITGUARDIAN_API_KEY)) {
    Record-Check 'gitguardian-ggshield' 'BLOCKED' 'GITGUARDIAN_API_KEY environment variable not set'
  } else {
    $ggOut = Join-Path $ReportDir 'ggshield-report.json'
    $ggCmd = Get-Command ggshield -ErrorAction SilentlyContinue
    $ggExit = Invoke-Native {
      if ($ggCmd) {
        & ggshield secret scan path $RepoRoot --recursive --yes --json --output $ggOut 2>&1 | Out-Host
      } else {
        & docker run --rm --entrypoint ggshield -e GITGUARDIAN_API_KEY -v "${RepoRoot}:/data" -w /data gitguardian/ggshield:latest secret scan path . --recursive --yes --json | Out-File -FilePath $ggOut -Encoding utf8
      }
    }
    Record-Check 'gitguardian-ggshield' ($(if ($ggExit -eq 0) { 'PASS' } else { 'FAIL' })) "exit=$ggExit" $ggOut
  }
}

switch ($Mode) {
  'Quick' {
    Invoke-NpmAudit
    Invoke-Gitleaks -History:$false
    Invoke-Semgrep -QuickOnly:$true
    Invoke-TrivyConfigAndFs -IncludeFs:$false -GenerateSbom:$false
  }
  'Secrets' {
    Invoke-Gitleaks -History:$true
    Invoke-CloudScanners
  }
  'Container' {
    Invoke-TrivyConfigAndFs -IncludeFs:$false -GenerateSbom:$false
    Invoke-TrivyContainers
  }
  'Cloud' {
    Invoke-CloudScanners
  }
  'CI' {
    Invoke-NpmAudit
    Invoke-Gitleaks -History:$true
    Invoke-Semgrep -QuickOnly:$false
    Invoke-TrivyConfigAndFs -IncludeFs:$true -GenerateSbom:$true
  }
  'Full' {
    Invoke-NpmAudit
    Invoke-Gitleaks -History:$true
    Invoke-Semgrep -QuickOnly:$false
    Invoke-TrivyConfigAndFs -IncludeFs:$true -GenerateSbom:$true
    Invoke-TrivyContainers
    Invoke-CloudScanners
  }
}

$summaryPath = Join-Path $ReportDir 'security-scan-summary.json'
$summaryObj = [pscustomobject]@{
  mode = $Mode
  timestamp = (Get-Date).ToString('o')
  results = $Results
}
[System.IO.File]::WriteAllText($summaryPath, ($summaryObj | ConvertTo-Json -Depth 5), (New-Object System.Text.UTF8Encoding $false))
Write-Host "`nSecurity summary saved to $summaryPath"
$failed = @($Results | Where-Object { $_.status -eq 'FAIL' })
if ($failed.Count -gt 0) {
  exit 1
}
