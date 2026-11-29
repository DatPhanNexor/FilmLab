# FilmLab — Google Gemini API Integration Guide (RAG, Embeddings & Free-Tier Safety)

**Document Status:** V7 Live Verified (`gemini-3.5-flash-lite` chat HTTP `200`, `gemini-embedding-2` 768-dim embedding HTTP `200`, paid fallback blocked via `AI_DISABLE_PAID_FALLBACK=true`).

---

## 1. Current AI Provider Architecture (`backend/apps/ai`)

The AI Service (`:3011`) implements `ConfigurableAiProvider` (`backend/apps/ai/src/providers/ai-provider.ts`):

- **Free-Tier Anti-Paid-Fallback:** `AI_DISABLE_PAID_FALLBACK=true` rejects any non-Gemini paid provider configuration (`PAID_PROVIDER_BLOCKED`), degrading honestly to deterministic extractive fallback (`provider: "offline-grounded-fallback"`, `degraded: true`) rather than billing paid APIs.
- **Rate & Retry Controls:** Bounded sliding window rate limiter (`GEMINI_MAX_RPM=12`), max 2 retries on HTTP `429`/`503` with bounded backoff, `8000ms` timeout, key sent strictly in `x-goog-api-key` header (never query string), and automatic secret scrubbing (`AIza*`, `AQ.*`, `sb_secret_*`, JWTs) on outputs.
- **Dimension Isolation (`768d` vs `64d`):**
  - Live `GEMINI_EMBEDDING_MODEL_ID=gemini-embedding-2` calls `:embedContent` with `outputDimensionality: 768` and stores vectors in PostgreSQL `ai.knowledge_chunks.embedding vector(768)`.
  - Offline fallback computes `64d` hashed n-gram vectors in `embedding_vec` and NEVER compares `64d` and `768d` vectors together.
- **Honest Metrics:** Real-world RAG accuracy remains labeled `NOT_EVALUATED`.

---

## 2. Verified Free-Tier Configuration (`.env`)

Model IDs must always come from environment variables (`GEMINI_MODEL_ID`, `GEMINI_EMBEDDING_MODEL_ID`), never hardcoded:

```env
AI_PROVIDER=gemini
AI_DISABLE_PAID_FALLBACK=true
GEMINI_API_KEY=<YOUR_GEMINI_API_KEY>
GEMINI_MODEL_ID=gemini-3.5-flash-lite
GEMINI_EMBEDDING_MODEL_ID=gemini-embedding-2
GEMINI_MAX_RPM=12
```

> **Note:** Legacy model `gemini-2.5-flash` returns HTTP `404 NOT_FOUND` on new Free Tier keys and `gemini-3.8-flash` timed out (>15s) during V6/V7 verification. Live probes verified `gemini-3.5-flash-lite`, `gemini-3.1-flash-lite`, `gemini-flash-lite-latest`, `gemini-3-flash-preview`, and `gemini-embedding-2` returning HTTP `200`.

---

## 3. Security & Privacy Guardrails

- **Consent Enforcement:** Private scan CV checks (`/api/v1/ai/cv/scan-quality`) return `403 Forbidden` whenever `aiConsent !== true`.
- **Prompt Injection Defense:** Both incoming queries and KB ingestion docs run through `detectPromptInjection` (including zero-width control stripping) and `<UNTRUSTED_RETRIEVED_CONTEXT>` separation.
- **No PII in Probes:** Health/smoke tests use only synthetic non-PII photography prompts (e.g., Kodak Portra 400 C-41 temperature).
