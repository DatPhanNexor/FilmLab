# FilmLab AI/ML Modules Validation & Scientific Honesty Report

**Evaluation Timestamp:** `2026-12-02T04:14:36.528Z`
**Harness:** [run-eval.mjs](../../research/ai/evaluation/run-eval.mjs)
**Raw Evidence:** [synthetic-eval-results.json](../../testing/reports/ai/synthetic-eval-results.json) · [manifest.json](../../research/ai/datasets/manifest.json) · [SCAN_QUALITY_MODEL_CARD.md](../../research/ai/model-card/SCAN_QUALITY_MODEL_CARD.md)

---

## 1. Scientific Honesty Boundaries

- **Synthetic Technical Fixtures vs Real Benchmarks:** Automated metrics below (`Precision@1`, `Recall@3`, `HitRate@3`, `NDCG@3`, `MRR`) verify **pipeline, constraint, and retrieval correctness** strictly against explicitly labeled `SYNTHETIC_TECHNICAL_FIXTURE` inputs.
- **Unmeasured Research Claims Marked Explicitly:** `realWorldResearchBenchmarkStatus = "NOT_EVALUATED"` and `onnxDeepLearningStatus = "NOT_EVALUATED"`. No accuracy numbers from unrun deep learning models or human-annotated real-world photography datasets are fabricated.

---

## 2. All 5 FilmLab AI Modules — Architecture & Live Verification

| Module | Endpoint(s) | Live Mode & Implementation | Live Verification Result (`SYNTHETIC_TECHNICAL_FIXTURE`) | Research / DL Status |
|---|---|---|---|---|
| **1. RAG Photography Assistant** | `POST /api/v1/ai/assistant/ask` | Approved-only PostgreSQL + in-memory chunks + live Kafka `filmlab.ai.knowledge.events.v1` ingestion (`ai.community-kb-indexer`); Gemini (`gemini`) via `x-goog-api-key` + `<UNTRUSTED_RETRIEVED_CONTEXT>` prompt-injection defense | `groundedQuestionStatus: 201`, `groundedCitationsCount: 3`, `providerMode: "gemini"`, `promptInjectionBlocked: true` | **NOT_EVALUATED** (Human eval pending) |
| **2. Lab Recommender** | `POST /api/v1/ai/recommendations/labs` | Hard-constraint filtering (`filmFormat`, `processType`, max price) executed BEFORE ranking across `popularity`, `rule`, `content`, `hybrid` baselines | All 4 baselines `httpStatus: 201`, `excludedIncompatibleCount: 2`, `precisionAt1: 1`, `ndcgAt3: 1`, `mrr: 1` | **NOT_EVALUATED** (User preference study pending) |
| **3. Hybrid Semantic Search** | `POST /api/v1/ai/semantic-search` | `768d` Gemini `pgvector` cosine similarity + per-row `64d` normalized fallback for un-embedded rows + tokenized lexical overlap bonus (`0.25`) | `sampleSize: 4`, **`meanPrecisionAt1: 1`, `meanRecallAt3: 1`, `meanHitRateAt3: 1`, `meanNdcgAt3: 1`, `mrr: 1`** *(bug fixed: mixed-row `embedding IS NULL` fallback added in `ai/src/app.module.ts` + verified by new Jest unit test)* | **NOT_EVALUATED** (Real corpus benchmark pending) |
| **4. Knowledge Graph** | `GET /api/v1/ai/knowledge-graph/graph`, `/neighbors` | Canonical PostgreSQL tables `ai.kg_entities` (`16` entities) & `ai.kg_relations` (`25` relations) | `graphHttpStatus: 200`, `entityCount: 16`, `relationCount: 25`, `portraProcessedByC41: true`, `hp5ProcessedByBw: true` | Canonical specs (not learned embeddings) |
| **5. Scan Quality CV** | `POST /api/v1/ai/cv/scan-quality` | Consent-gated (`403` when `aiConsent: false`); deterministic sharpness/luminance/contrast heuristics (`HEURISTIC_IMAGE_PROCESSING`) | `consentFalseHttpStatus: 403`, `consentTrueHttpStatus: 201`, `methodology: HEURISTIC_IMAGE_PROCESSING`, `onnxModelStatus: NOT_EVALUATED` | **`ONNX_MODEL_INFERENCE: NOT_EVALUATED`** |

---

## 3. Architectural Deviation Transparency (`pgvector` vs Legacy OpenSearch Proposals)

Legacy concept notes mentioned standalone OpenSearch/Elasticsearch. Consistent with `ADR-003` and `ADR-008`, FilmLab consolidates semantic vector retrieval directly inside PostgreSQL `pgvector` (`ai.knowledge_chunks` with `embedding vector(768)` + `embedding_vec float8[]`), keeping memory overhead under `53 MiB` for `ai` and `50 MiB` for PostgreSQL while supporting live Kafka knowledge ingestion cleanly.
