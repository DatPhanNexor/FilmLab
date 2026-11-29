$ErrorActionPreference = 'Continue'
$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
docker info *> $null
if ($LASTEXITCODE -ne 0) {
  Write-Host '[pre-commit] Docker daemon unavailable; skipping container Semgrep hook.'
  exit 0
}
& docker run --rm -v "${RepoRoot}:/src:ro" -w /src semgrep/semgrep:latest `
  semgrep --test --config /src/testing/security/semgrep/filmlab-security-rules.yml /src/testing/security/semgrep/rule-tests.ts
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

$shScript = @'
set -e
mkdir -p /tmp/pc/backend /tmp/pc/frontend
cp -r /host/backend/apps /tmp/pc/backend/
cp -r /host/backend/libs /tmp/pc/backend/
cp -r /host/frontend/src /tmp/pc/frontend/
cp -r /host/infrastructure /tmp/pc/
cd /tmp/pc
semgrep scan --metrics=off --no-git-ignore --config /host/testing/security/semgrep/filmlab-security-rules.yml --error .
'@ -replace "`r`n", "`n"
$b64 = [Convert]::ToBase64String([System.Text.Encoding]::UTF8.GetBytes($shScript))
& docker run --rm -v "${RepoRoot}:/host:ro" semgrep/semgrep:latest sh -c "echo $b64 | base64 -d | sh"
exit $LASTEXITCODE
