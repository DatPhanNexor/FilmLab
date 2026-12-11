---
name: filmlab-devsecops-appsec
description: Perform AppSec & DevSecOps audits for FilmLab: OWASP API Top 10, Supabase JWT/RBAC/RLS tenant isolation, VNPay HMAC-SHA512 webhook hardening, AI prompt-injection defense, and Snyk/Semgrep/GitGuardian triage.
---
# FilmLab DevSecOps & AppSec Standard
1. **Multi-Tenant Authorization (BOLA/IDOR Prevention)**: Verify every endpoint in all 13 NestJS services enforces Supabase JWT signature validation, 5-role RBAC (CUSTOMER, LAB_OWNER, STAFF, EXPERT, DELIVERY_PARTNER, ADMIN), and strict labId/userId ownership checks backed by Postgres RLS.
2. **Secrets & Payment Hardening**: Zero hardcoded keys (VNP_HASH_SECRET, GEMINI_API_KEY, SUPABASE_SERVICE_ROLE_KEY). Enforce timing-safe HMAC-SHA512 comparison + idempotency checks on VNPay IPN and strict DTO ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }).
3. **AI & Media Safety**: Enforce prompt-injection guardrails, PII redaction warnings before LLM calls, MIME/magic-byte validation + size caps on scan uploads, and short-lived signed URLs for private Digital Film Archives.
4. **Scanner Hygiene (security/)**: Keep .snyk, .semgrepignore, .gitguardian.yaml, and .pre-commit-config.yaml synced with .github/workflows/devsecops-2026.yml; never suppress genuine High/Critical findings without documented mitigation.
