# FilmLab Security Tooling & Scanner Configuration

This directory centralizes static analysis, dependency policy, secret-scanning, and local pre-commit configurations referenced by CI/CD and developer tooling.

## Indexed Configurations

| File | Tool | Usage / Notes |
| --- | --- | --- |
| [`.gitguardian.yaml`](.gitguardian.yaml) | GitGuardian (`ggshield`) | Bind-mounted to `/data/.gitguardian.yaml` by [`.github/workflows/devsecops-2026.yml`](../.github/workflows/devsecops-2026.yml). |
| [`.semgrepignore`](.semgrepignore) | Semgrep SAST | Copied to repo root inside ephemeral CI runners before `semgrep ci` / `semgrep scan`. |
| [`.snyk`](.snyk) | Snyk Open Source & CLI | Referenced explicitly via `--policy-path=../security/.snyk` in CI. |
| [`.pre-commit-config.yaml`](.pre-commit-config.yaml) | `pre-commit` | Local hook bundle (`pre-commit run --config security/.pre-commit-config.yaml`). |

## Governance & Vulnerability Disclosure

- Security policy, disclosure instructions, and security architecture gates live in [`.github/SECURITY.md`](../.github/SECURITY.md).
