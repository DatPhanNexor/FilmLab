# Repository Architecture & Agent Engineering Consolidation Report

**Date:** `2026-12-09`
**FilmLab Application Baseline:** `v2.2.0` (preserved unchanged — zero Phase 6, zero runtime/UI edits)
**External Backup Path:** `D:\Project\_filmlab-backups\agent-consolidation-20261209-151442` (zero `.env*` secrets included)
**Protected SHA-256 Manifest:** `D:\Project\_filmlab-backups\agent-consolidation-20261209-151442\protected-sha256-baseline.csv` (`428` files)
**Agent SHA-256 Baseline Manifest:** `D:\Project\_filmlab-backups\agent-consolidation-20261209-151442\agent-sha256-baseline.csv` (`2,121` files)

---

## 1. Root Document Migration & Disposition Manifest

| Old Path | Action | New / Final Path | Content Integrity (SHA-256 Prefix) | References Updated |
| --- | --- | --- | --- | --- |
| `CODE_OF_CONDUCT.md` | Physical move | `.github/CODE_OF_CONDUCT.md` | `DF6E0E74A6BCC583` -> `DF6E0E74A6BCC583` (`BIT_IDENTICAL`) | `README.md`, `AGENTS.md`, `CHANGELOG.md` |
| `CONTRIBUTING.md` | Physical move + link update | `.github/CONTRIBUTING.md` | `FD3D245561440FAD` -> `E1A6B79F651F23AC` (`DESIGN.md` link updated) | `README.md`, `AGENTS.md`, `CHANGELOG.md` |
| `SECURITY.md` | Physical move | `.github/SECURITY.md` | `4BFA7A2F65AF7A69` -> `4BFA7A2F65AF7A69` (`BIT_IDENTICAL`) | `README.md`, `AGENTS.md`, `OWASP_ASVS_MATRIX.md` |
| `CHANGELOG.md` | Physical move + relative link rebase | `docs/06-project-management/CHANGELOG.md` | `21BE24855A4CA09A` -> `D915E704019A505E` (links rebased to `docs/06-project-management/`) | `AGENTS.md`, `README.md` |
| `FILMLAB_UI_UX_FINAL_REPORT.md` | Physical move | `docs/06-project-management/FILMLAB_UI_UX_FINAL_REPORT.md` | `56AE372283D394D5` -> `56AE372283D394D5` (`BIT_IDENTICAL`) | `PROJECT_STATUS.md`, `README.md` |
| `DESIGN.md` | Physical move | `docs/03-system-design/DESIGN.md` | `C58D07E9FD21B422` -> `C58D07E9FD21B422` (`BIT_IDENTICAL`) | `AGENTS.md`, `README.md`, `UI_UX_DESIGN_SYSTEM.md`, `.github/CONTRIBUTING.md`, `.agent/skills/filmlab-3d-analog-ux/SKILL.md` |
| `ASSET_LICENSES.md` | **Kept at root + Explorer-hidden** | `ASSET_LICENSES.md` (hidden in `.vscode/settings.json`) | `058F3E54B2BC92EC` (unchanged) | CI script `testing/scripts/audit-image-assets.mjs` requires root path (`ci.yml` line 50) |

### Root Configuration Files Kept Physically at Root
Retained at root (tool discovery contracts) and hidden cleanly in `.vscode/settings.json` (`files.exclude`):
`.editorconfig`, `.env`, `.env.example`, `.gitattributes`, `.gitguardian.yaml`, `.gitignore`, `.pre-commit-config.yaml`, `.semgrepignore`, `.snyk`, `ASSET_LICENSES.md`, `.git/`, `node_modules/`, `**/node_modules/`.
Kept visible at root: `AGENTS.md`, `README.md`, `docker-compose.yml`, `.agent/`, `.github/`, `.vscode/`, `backend/`, `docs/`, `frontend/`, `infrastructure/`, `mobile/`, `research/`, `scripts/`, `testing/`.

---

## 2. Canonical `.agent/` Engineering Consolidation

- **`.agent/rules/` (`9` ordered rules):** `00-project-governance.md` through `08-code-simplicity.md` (auto-discovered natively by Antigravity workspace rule traversal).
- **`.agent/skills/` (`62` verified skills):** Preserved all valid FilmLab, UI/UX, React, Karpathy, Ponytail (`6` skills from `github.com/dietrichgebert/ponytail` commit `ebd8654c2c627f721eb8f9c0d1bd4090a29f9e10`, `MIT`), R3F, and Three.js bundles without duplicate copies.
- **`.agent/workflows/` (`8` Markdown runbooks):** Reference runbooks (host uses `.agent/skills/` for automatic skill loading rather than legacy Markdown workflow triggers).
- **`.agent/agents/` (`8` custom agent specs):** Single canonical directory (`principal-architect.md`, `frontend-engineer.md`, `ui-ux-designer.md`, `threejs-gpu-engineer.md`, `backend-reviewer.md`, `security-reviewer.md`, `qa-engineer.md`, `ai-research-reviewer.md`) mapped cleanly to runtime `define_subagent` registration (no duplicate `subagents/` or unconsumed `agents.json`).
- **`.agent/evals/` (`3` files) & `.agent/scripts/` (`3` PowerShell checks):** Separated cleanly from `research/ai/evaluation/` and root `scripts/`.
- **MCP Status:** Standalone `.agent/mcp_config.json` omitted intentionally because Antigravity checks global `~/.gemini/config/mcp_config.json` (`EMPTY`, 0 servers) or plugin `mcp_config.json` rather than empty root workspace configs.

---

## 3. Rollback Instructions

To revert every moved or edited governance/workspace file back to its pre-consolidation state from `D:\Project\_filmlab-backups\agent-consolidation-20261209-151442`:

```powershell
$backup = 'D:\Project\_filmlab-backups\agent-consolidation-20261209-151442'
$repo   = 'D:\Project\FilmLab'

# 1. Restore root files and .vscode/settings.json + docs/
Copy-Item -LiteralPath (Join-Path $backup '*') -Destination $repo -Recurse -Force -Exclude 'protected-sha256-baseline.csv','agent-sha256-baseline.csv','git-status-baseline.txt'

# 2. Remove relocated copies only after confirming restored root copies exist
Remove-Item -LiteralPath (Join-Path $repo '.github\CODE_OF_CONDUCT.md'), `
                        (Join-Path $repo '.github\CONTRIBUTING.md'), `
                        (Join-Path $repo '.github\SECURITY.md'), `
                        (Join-Path $repo 'docs\06-project-management\CHANGELOG.md'), `
                        (Join-Path $repo 'docs\06-project-management\FILMLAB_UI_UX_FINAL_REPORT.md'), `
                        (Join-Path $repo 'docs\03-system-design\DESIGN.md') -ErrorAction SilentlyContinue

# 3. Remove newly added .agent governance subdirectories (preserving .agent/skills/)
Remove-Item -LiteralPath (Join-Path $repo '.agent\rules'), `
                        (Join-Path $repo '.agent\workflows'), `
                        (Join-Path $repo '.agent\agents'), `
                        (Join-Path $repo '.agent\docs'), `
                        (Join-Path $repo '.agent\evals'), `
                        (Join-Path $repo '.agent\scripts'), `
                        (Join-Path $repo '.agent\README.md') -Recurse -Force -ErrorAction SilentlyContinue
```

*(Note: Never use `git reset --hard` or `git clean` so existing `frontend/` v2.2.0 changes remain intact.)*
