# Protected Paths Reference

Unless explicitly unlocked for a scoped engineering batch, the following paths are **READ-ONLY / PROTECTED**:

- **Backend Microservices & API Gateway:** `backend/` (`apps/*`, `libs/*`, `database/`, `test/`, `tsconfig*`, `package*.json`)
- **Frontend Domain, API, Auth & Theme Lock:** `frontend/src/api/`, `frontend/src/auth/`, `frontend/src/types/domain.ts`, `frontend/src/theme/colors.css`
- **Mobile Application:** `mobile/`
- **Infrastructure & Containers:** `infrastructure/`, `docker-compose.yml`, `.env*`
- **AI / RBL Research & Evaluation:** `research/`
- **Operational Scripts & Automated QA Harnesses:** `scripts/`, `testing/`
- **CI/CD & Issue Templates:** `.github/workflows/`, `.github/ISSUE_TEMPLATE/`, `.github/PULL_REQUEST_TEMPLATE.md`, `.github/dependabot.yml`
- **Root Toolchain & Security Configs:** `.editorconfig`, `.gitattributes`, `.gitignore`, `docs/ASSET_LICENSES.md`, `security/.gitguardian.yaml`, `security/.pre-commit-config.yaml`, `security/.semgrepignore`, `security/.snyk`

## Automated Verification
Run read-only SHA-256 baseline or git touch verification:
```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\.agent\scripts\verify-protected-paths.ps1
```
