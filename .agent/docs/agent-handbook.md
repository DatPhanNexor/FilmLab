# Agent Engineering Handbook

Operational handbook for engineers and AI coding agents operating inside `D:\Project\FilmLab`.

## 1. Antigravity Discovery & Priority Model

Per Antigravity customization specifications (`agy-customizations`):
1. **Workspace Rules (`AGENTS.md` + `.agent/rules/*.md`):** Automatically discovered when walking from CWD up to repository root. Keep rule files focused and concise (`< 24 KB` per file; `20,000`-token aggregate cap).
2. **Workspace Skills (`.agent/skills/<name>/SKILL.md`):** Discovered with progressive disclosure (`name` and `description` loaded first; full `SKILL.md` read when relevant).
3. **Custom Subagents (`.agent/agents/*.md`):** Antigravity does not auto-load static `.agent/subagents/` or `.agent/agents.json`. Role definitions in `.agent/agents/` serve as canonical specifications for runtime `define_subagent` registration.
4. **Workflows (`.agent/workflows/*.md`):** Structured runbooks referenced explicitly in task execution; Antigravity executes Skills natively rather than legacy Markdown workflow triggers.
5. **MCP Servers (`EMPTY`):** Host checks `~/.gemini/config/mcp_config.json` and plugin `mcp_config.json`. Global config currently declares zero external MCP servers; no database, Supabase, or private cloud credentials are exposed via workspace config.

## 2. Standard Execution Discipline

1. Read [AGENTS.md](../../AGENTS.md) and task-relevant rules before editing.
2. Snapshot baseline status / protected hashes when working under protected boundaries.
3. Read target code, callers, schemas, and tests before modifying.
4. Apply minimal complete edits (`ponytail` Full + `karpathy-guidelines`) without removing validation, security, accessibility, or test coverage.
5. Verify builds/tests/scripts cleanly after the final edit; never mark unrun gates `PASS`.
6. Stop cleanly once acceptance criteria pass.

## 3. Explorer Visibility vs File Existence

Root tool configs (`.editorconfig`, `.env`, `.env.example`, `.gitattributes`, `.gitignore`, `docker-compose.yml`, `render.yaml`) stay at repository root while `docs/ASSET_LICENSES.md` and `security/` house licenses and security scanner configs. Explorer hiding does **not** move files or enforce security boundaries.
