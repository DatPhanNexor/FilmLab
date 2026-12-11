# FilmLab Agent Engineering Workspace (`.agent/`)

Canonical workspace for all AI engineering customizations in `D:\Project\FilmLab`.

## Directory Layout

| Directory | Purpose | Antigravity Host Discovery Status |
| --- | --- | --- |
| `.agent/rules/` | Ordered engineering rules (`00`–`08`) | **Auto-discovered** (workspace rules up to `20,000`-token budget) |
| `.agent/skills/` | `62` skill bundles (`.agent/skills/<name>/SKILL.md`) | **Auto-discovered** (progressive disclosure by `name` + `description`) |
| `.agent/workflows/` | `8` execution runbooks (Markdown) | **Reference runbooks** (loaded on demand by path; host uses Skills rather than legacy `.agent/workflows` slash execution) |
| `.agent/agents/` | `8` custom subagent specifications | **Reference blueprints** for runtime `define_subagent` (host does not auto-load `.agent/subagents/` or `.agent/agents.json`) |
| `.agent/docs/` | Agent handbook, architecture map, skill registry, protected boundaries, debt, maintenance & migration report | On-demand documentation |
| `.agent/evals/` | Agent governance rubric & regression scenarios (separate from `research/ai/evaluation/`) | Reference benchmarks |
| `.agent/scripts/` | Idempotent PowerShell validation & audit scripts (`audit-agent-structure.ps1`, `validate-skills.ps1`, `verify-protected-paths.ps1`) | Explicit CLI utilities |

## Code Simplicity Policy (Ponytail Full × Karpathy)

- Default policy is **Ponytail Full** (`.agent/skills/ponytail/SKILL.md`) paired with **Karpathy Guidelines** (`.agent/skills/karpathy-guidelines/SKILL.md`), activated across Antigravity via [`.agent/rules/08-code-simplicity.md`](rules/08-code-simplicity.md) and [`AGENTS.md`](../AGENTS.md).
- FilmLab protection skills (`filmlab-microservices-guard`, `filmlab-research-integrity`, `filmlab-3d-analog-ux`, `filmlab-vivid-media-art-direction`) strictly outrank general simplification rules.

## MCP Configuration Status

- Standalone workspace `.agent/mcp_config.json` is intentionally **not** created empty because Antigravity natively discovers MCP servers from user global `~/.gemini/config/mcp_config.json` or enabled `.agent/plugins/<name>/mcp_config.json` bundles (per built-in `agy-customizations` documentation).
- Host global status: `~/.gemini/config/mcp_config.json` (`EMPTY`, 0 servers configured).

## Re-Showing Explorer-Hidden Root Files

`.vscode/settings.json` hides root dotfiles, `node_modules`, and `ASSET_LICENSES.md` from VS Code / Antigravity Explorer clutter while leaving every file intact on disk for Git, Docker Compose, Snyk, Semgrep, GitGuardian, and CI (`testing/scripts/audit-image-assets.mjs`):

1. Open [`.vscode/settings.json`](../.vscode/settings.json).
2. Remove or set to `false` any entry under `"files.exclude"` (or press `Ctrl+Shift+P` → `File: Open File...` / Quick Open `Ctrl+P` to jump directly to any hidden file without changing settings).
3. Never modify `.gitignore` to alter Explorer visibility.
