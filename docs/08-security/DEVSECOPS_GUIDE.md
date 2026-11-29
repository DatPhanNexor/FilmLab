# FilmLab — Enterprise DevSecOps Guide (VS Code IDE, Local Scanners, Pre-Commit & Cloud Dashboards)

**Target Architecture:** 13 Business Microservices (`:3001`–`:3013`) + 1 API Gateway (`:3000`)
**Security Target:** OWASP ASVS 5.0.0 Level 2 Target + OWASP API Security Top 10 (2023)

---

## 1. Unified Local Security Runner (`scripts/security-scan.ps1`)

Run local security checks cleanly from PowerShell (`D:\Project\FilmLab`):

```powershell
# Fast pre-push check (npm audit --omit=dev + Gitleaks dir + custom Semgrep rule tests + Trivy IaC config)
powershell -ExecutionPolicy Bypass -File .\scripts\security-scan.ps1 -Mode Quick

# Full DevSecOps sweep (Gitleaks git history + Semgrep SAST + Trivy FS + SBOM + Container Images + Cloud checks)
powershell -ExecutionPolicy Bypass -File .\scripts\security-scan.ps1 -Mode Full

# Container & IaC audit only (running film-lab containers + CycloneDX SBOMs)
powershell -ExecutionPolicy Bypass -File .\scripts\security-scan.ps1 -Mode Container

# Secrets audit only (Gitleaks + optional ggshield)
powershell -ExecutionPolicy Bypass -File .\scripts\security-scan.ps1 -Mode Secrets

# Cloud scanners only (requires SNYK_TOKEN, SEMGREP_APP_TOKEN, and/or GITGUARDIAN_API_KEY)
powershell -ExecutionPolicy Bypass -File .\scripts\security-scan.ps1 -Mode Cloud

# Sanitized Newman Full Contract & Security Suite (automatically redacts JWTs on disk)
powershell -ExecutionPolicy Bypass -File .\testing\scripts\run-newman.ps1
```

Reports and SBOMs are written to `testing/reports/security/` and `testing/reports/security/sbom/`.

---

## 2. VS Code Security Extensions Setup (Manual Account Sign-In Required)

Recommended security extensions are tracked in `.vscode/extensions.json`:
- **Snyk Security** (`snyk-security.snyk-vulnerability-scanner`) — Policy: `.snyk`
- **Semgrep** (`Semgrep.semgrep`) — Ignore config: `.semgrepignore`, Custom rules: `testing/security/semgrep/filmlab-security-rules.yml`
- **GitGuardian** (`gitguardian-secret-security.gitguardian`) — Config: `.gitguardian.yaml`

### Developer Onboarding Steps
1. Open `D:\Project\FilmLab` in VS Code and accept **Install Recommended Extensions** (or run `code --install-extension snyk-security.snyk-vulnerability-scanner Semgrep.semgrep gitguardian-secret-security.gitguardian`).
2. **Snyk:** Open the Snyk side-panel and sign in via browser OAuth (`app.snyk.io`), or run `snyk auth` interactively. Never commit `.snyk` broad ignore rules or Snyk tokens.
3. **Semgrep:** Open the Semgrep extension and sign in to Semgrep AppSec Platform (`semgrep.dev`) for org sync, or run local offline CLI scans with `docker run --rm -v "${PWD}:/src" -w /src semgrep/semgrep:latest semgrep scan ...`.
4. **GitGuardian (`ggshield`):** Create a Personal Access Token (`scan` scope) in `dashboard.gitguardian.com` and run `ggshield auth login` or set `$env:GITGUARDIAN_API_KEY` locally for interactive IDE/CLI scanning.

---

## 3. GitHub Actions CI/CD & Cloud Dashboards (`.github/workflows/devsecops-2026.yml`)

All third-party workflow actions are pinned by **immutable full 40-character commit SHA** and enforce least-privilege top-level `permissions: contents: read` with fork PR secret isolation.

### GitHub Repository Secrets Checklist
Configure in **GitHub Repository Settings -> Secrets and variables -> Actions**:
- `SNYK_TOKEN` *(optional — enables `snyk test` in `sca-and-sbom` on non-fork events)*
- `SEMGREP_APP_TOKEN` *(optional — enables `semgrep ci` AppSec Cloud sync in `sast-semgrep` on non-fork events; falls back cleanly to offline OSS + custom rules when unset)*
- `GITGUARDIAN_API_KEY` *(optional — enables `ggshield secret scan ci` in `secrets-audit` on non-fork events)*

When optional cloud secrets are absent, CI runs **100% of open-source security gates** automatically:
- Gitleaks git-history secret scan (`ghcr.io/gitleaks/gitleaks:v8.30.1`)
- Semgrep SAST + custom FilmLab rules regression suite (`semgrep --test` & `semgrep scan --error`) + SARIF upload
- `npm audit --omit=dev --audit-level=high` (Backend & Frontend)
- Trivy filesystem (`vuln,misconfig,secret`), IaC config (`infrastructure/`), & container image scans (`CRITICAL,HIGH` gate) + CycloneDX SBOM generation
- Full Backend Jest & Frontend Vitest security regression suites

---

## 4. Pre-Commit Hooks Setup (`.pre-commit-config.yaml`)

```powershell
python -m pre_commit install --install-hooks
python -m pre_commit run --all-files
```

Hooks block merge conflicts, malformed JSON/YAML, oversized binaries (> 2 MB), private keys, Gitleaks secret patterns, Semgrep custom security rules (`semgrep-custom-rules`), conditional GitGuardian `ggshield` scans, and broken TypeScript compilation before commits enter git history.

> **Developer IDE Note:** `.vscode/extensions.json` recommends `snyk-security.snyk-vulnerability-scanner`, `Semgrep.semgrep`, and `gitguardian-secret-security.gitguardian`, which must be installed and authenticated manually by each developer (verified `NOT_INSTALLED` / `NOT_SIGNED_IN` by default).

---

## 5. Ephemeral OWASP ZAP DAST Baseline Usage (Authorized Local Target Only)

Run strictly against your local FilmLab Docker Compose network (`film-lab_filmlab-net`) without adding any persistent scanner container:

```powershell
docker run --rm --network film-lab_filmlab-net `
  -v "${PWD}\testing\reports\security:/zap/wrk:rw" `
  ghcr.io/zaproxy/zaproxy:stable zap-baseline.py `
  -t http://api-gateway:3000/api/v1/labs -J zap-gateway-baseline.json -I
```
