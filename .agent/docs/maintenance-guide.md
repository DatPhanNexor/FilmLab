# Agent Workspace Maintenance Guide

## 1. Adding or Updating Rules
- Add domain rules inside `.agent/rules/` using numeric prefix `NN-lowercase-kebab.md`.
- Keep rules concise (`< 30` lines per file) and check aggregate token budget (`20,000` tokens across `AGENTS.md` + `.agent/rules/*.md`).
- Never invent unsupported YAML frontmatter keys (`docs/rules.md` confirms optional `description:` only).

## 2. Managing Skills
- Install third-party skills strictly inside `.agent/skills/<skill-name>/` with `LICENSE` and `SOURCE.txt` provenance.
- Never rename skill directories inconsistently with `SKILL.md` frontmatter `name:`.
- Verify zero duplicate `name:` values or broken relative asset links:
  ```powershell
  powershell -NoProfile -ExecutionPolicy Bypass -File .\.agent\scripts\validate-skills.ps1
  ```

## 3. Keeping Root Clean & Canonical Docs Single-Sourced
- Never create duplicate `*-backup`, `*-copy`, `*-v2`, or root report drafts alongside canonical files in `docs/`.
- Always check scripts and CI (`.github/workflows/`, `testing/scripts/`) before moving any root Markdown or config file.
- Update `docs/06-project-management/{PROJECT_STATUS.md,PROJECT_TREE.txt,CHANGELOG.md}` via `scripts/generate-tree.ps1` after completed batches.
