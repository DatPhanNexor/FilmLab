$ErrorActionPreference = 'Continue'
if ([string]::IsNullOrWhiteSpace($env:GITGUARDIAN_API_KEY)) {
  Write-Host '[pre-commit] GITGUARDIAN_API_KEY not set; Gitleaks hook still enforces local secret protection.'
  exit 0
}
& python -m ggshield secret scan pre-commit --show-secrets=false
exit $LASTEXITCODE
