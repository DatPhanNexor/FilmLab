---
description: Activates Ponytail Full and Karpathy Guidelines for minimal, surgical, zero-bloat engineering without weakening safety.
---

# Code Simplicity Policy (Ponytail Full × Karpathy)

- Default policy: **Ponytail Full** ([`.agent/skills/ponytail/SKILL.md`](../skills/ponytail/SKILL.md)) paired with **Karpathy Guidelines** ([`.agent/skills/karpathy-guidelines/SKILL.md`](../skills/karpathy-guidelines/SKILL.md)). Never apply `ultra` automatically unless explicitly requested.
- Because Antigravity does not provide a native `/ponytail` slash command, this rule + workspace skill discovery enforce Ponytail Full cleanly across engineering tasks.
- Always: read before editing, trace callers/references, reuse existing helpers/components, prefer the smallest complete fix, avoid speculative abstractions/wrappers/duplicates, and leave verification evidence.
- Non-cut invariants: NEVER sacrifice validation, auth/RBAC, security, accessibility, tests, scientific honesty, or `filmlab-*` protection rules to save lines.
- Deferrals (when unavoidable) require an explicit `shortcut: <ceiling>, <upgrade path>` comment audited via `ponytail-debt`.
